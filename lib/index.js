import { credentialRef } from '@deepseek-ai/dsh-credentials';
import z from '@deepseek-ai/schemastery';
import { HttpError, isLoopbackRequest, readBody, readJsonBody, sendBytes, sendJson } from "./host/security.js";
import { VoiceYanService } from "./host/service.js";
import { DeepSeekClient } from "./core/deepseek.js";
import { normalizePrefs, DEFAULT_PREFS } from "./core/settings.js";
export const name = 'dsh-voice-yan';
export const inject = ['webServer', 'credentials', 'settings', 'systemPrompt'];
const PREFS_NS = 'dsh-voice-yan';
const ASR_BODY_LIMIT = 8 * 1024 * 1024;
const VOICE_CONTEXT_TTL_MS = 15 * 60_000;
export const VOICE_OUTPUT_CONTEXT = [
    '【语音输出契约】用户此刻在语音对话中，你的回复会被直接朗读（用户看不到屏幕）：',
    '1. 第一段先用 1–2 句自然口语给结论或答案，空一行之后再写详细展开与依据；',
    '2. 第一段不要出现列表、表格、代码、链接或 Markdown 标记，它们朗读出来很难听；',
    '3. 需要用户确认或点击的操作不要自己动手，用一句话让用户到屏幕上确认；',
    '4. 不要复述用户的提问，直接回答。',
].join('\n');
const prefsSchema = z.object({
    ttsVoice: z.string().default(DEFAULT_PREFS.ttsVoice),
    vadThreshold: z.number().default(DEFAULT_PREFS.vadThreshold),
    vadSilenceMs: z.number().default(DEFAULT_PREFS.vadSilenceMs),
    mergeWindowMs: z.number().default(DEFAULT_PREFS.mergeWindowMs),
    draftDwellMs: z.number().default(DEFAULT_PREFS.draftDwellMs),
    echoGateMs: z.number().default(DEFAULT_PREFS.echoGateMs),
    bargeMode: z.string().default(DEFAULT_PREFS.bargeMode),
    correctionEnabled: z.boolean().default(DEFAULT_PREFS.correctionEnabled),
    readbackNumbers: z.boolean().default(DEFAULT_PREFS.readbackNumbers),
    sensitiveDeny: z.boolean().default(DEFAULT_PREFS.sensitiveDeny),
    autoSend: z.boolean().default(DEFAULT_PREFS.autoSend),
    glossary: z.array(z.string()).default([]),
    contextTurns: z.number().default(DEFAULT_PREFS.contextTurns),
    maxUtteranceMs: z.number().default(DEFAULT_PREFS.maxUtteranceMs),
    voiceOutputContract: z.boolean().default(DEFAULT_PREFS.voiceOutputContract),
});
export function apply(ctx, config) {
    const deps = isHostDependencies(config) ? config : {};
    const activeVoiceSessions = new Map();
    let prefsScope;
    const settings = ctx.get('settings');
    if (settings !== undefined) {
        ctx.effect(() => {
            try {
                prefsScope = settings.register(PREFS_NS, prefsSchema, {});
            }
            catch (error) {
                ctx.logger.warn(`dsh-voice-yan: settings register failed: ${error instanceof Error ? error.message : String(error)}`);
                prefsScope = undefined;
            }
        }, 'dsh-voice-yan: settings namespace');
    }
    let memoryPrefs = { ...DEFAULT_PREFS };
    const readPrefs = async () => {
        if (prefsScope !== undefined) {
            try {
                const stored = prefsScope.get();
                if (stored !== undefined && stored !== null)
                    return normalizePrefs(stored);
            }
            catch {
                /* 读不到就用内存兜底 */
            }
        }
        return memoryPrefs;
    };
    const writePrefs = async (patch) => {
        const current = await readPrefs();
        const next = normalizePrefs({ ...current, ...patch });
        if (prefsScope !== undefined)
            await prefsScope.update(next);
        else
            memoryPrefs = next;
        return next;
    };
    const apiKey = async () => {
        if (deps.getApiKey !== undefined)
            return await deps.getApiKey();
        const credential = await ctx.credentials.resolve(credentialRef('DEEPSEEK_API_KEY'));
        return credential?.value;
    };
    // VoiceYanService 取 prefs 是同步的：用最近一次读到的缓存值（每个请求前会读一次 settings 刷新）
    let prefsCache = { ...DEFAULT_PREFS };
    const liveService = new VoiceYanService({
        getApiKey: apiKey,
        getPrefs: () => prefsCache,
        ...(deps.fetchImpl !== undefined
            ? { clientFor: (key) => new DeepSeekClient(key, { fetchImpl: deps.fetchImpl }) }
            : {}),
    });
    ctx.effect(() => ctx.systemPrompt.context({
        name: 'dsh-voice-yan:output-contract',
        order: 900,
        text: context => {
            const sessionId = context.agent?.id;
            if (sessionId === undefined)
                return '';
            const expiresAt = activeVoiceSessions.get(sessionId);
            if (expiresAt === undefined)
                return '';
            if (expiresAt <= Date.now()) {
                activeVoiceSessions.delete(sessionId);
                return '';
            }
            const prefs = prefsCache;
            return prefs.voiceOutputContract ? VOICE_OUTPUT_CONTEXT : '';
        },
    }), 'dsh-voice-yan: output contract');
    const guard = (req, method) => {
        if (req.method !== method)
            throw new HttpError(405, 'method not allowed');
        if (!isLoopbackRequest(req))
            throw new HttpError(403, 'loopback same-origin request required');
    };
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/status',
        handler: async (req, res) => {
            try {
                guard(req, 'GET');
                prefsCache = await readPrefs();
                const hasKey = await liveService.hasKey();
                sendJson(res, 200, { ok: true, hasKey, prefs: prefsCache });
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: status');
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/prefs',
        handler: async (req, res) => {
            try {
                if (req.method !== 'GET' && req.method !== 'PUT')
                    throw new HttpError(405, 'method not allowed');
                if (!isLoopbackRequest(req))
                    throw new HttpError(403, 'loopback same-origin request required');
                if (req.method === 'GET') {
                    prefsCache = await readPrefs();
                    sendJson(res, 200, prefsCache);
                    return;
                }
                const body = await readJsonBody(req);
                if (typeof body !== 'object' || body === null || Array.isArray(body))
                    throw new HttpError(400, 'prefs patch must be an object');
                prefsCache = await writePrefs(body);
                sendJson(res, 200, prefsCache);
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: prefs');
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/asr',
        handler: async (req, res) => {
            try {
                guard(req, 'POST');
                prefsCache = await readPrefs();
                const audio = await readBody(req, ASR_BODY_LIMIT);
                if (audio.byteLength === 0)
                    throw new HttpError(400, 'empty audio body');
                const result = await liveService.asr(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength));
                sendJson(res, 200, result);
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: asr');
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/check',
        handler: async (req, res) => {
            try {
                guard(req, 'POST');
                prefsCache = await readPrefs();
                const body = await readJsonBody(req);
                if (typeof body.text !== 'string' || body.text.trim() === '')
                    throw new HttpError(400, 'text is required');
                if (body.text.length > 4000)
                    throw new HttpError(400, 'text too long');
                const context = Array.isArray(body.context)
                    ? body.context.filter((v) => typeof v === 'string').map(v => v.slice(0, 300))
                    : [];
                const result = await liveService.check(body.text, context);
                sendJson(res, 200, result);
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: check');
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/tts',
        handler: async (req, res) => {
            try {
                guard(req, 'POST');
                prefsCache = await readPrefs();
                const body = await readJsonBody(req);
                if (typeof body.text !== 'string' || body.text.trim() === '')
                    throw new HttpError(400, 'text is required');
                const audio = await liveService.tts(body.text.slice(0, 6000));
                sendBytes(res, 200, audio, 'audio/wav');
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: tts');
    ctx.effect(() => ctx.webServer.register({
        kind: 'exact',
        path: '/dsh-voice-yan/context',
        handler: async (req, res) => {
            try {
                guard(req, 'PUT');
                const body = await readJsonBody(req);
                if (typeof body !== 'object' || body === null || Array.isArray(body))
                    throw new HttpError(400, 'context body must be an object');
                const { sessionId, active } = body;
                if (typeof sessionId !== 'string' || sessionId.trim() === '' || sessionId.length > 256)
                    throw new HttpError(400, 'invalid sessionId');
                if (typeof active !== 'boolean')
                    throw new HttpError(400, 'active must be boolean');
                if (active)
                    activeVoiceSessions.set(sessionId, Date.now() + VOICE_CONTEXT_TTL_MS);
                else
                    activeVoiceSessions.delete(sessionId);
                sendJson(res, 200, { ok: true });
            }
            catch (error) {
                sendError(res, error);
            }
        },
    }), 'dsh-voice-yan: context');
    ctx.logger.info('dsh-voice-yan host bridge ready');
}
function sendError(res, error) {
    const status = error instanceof HttpError ? error.status : 502;
    const message = error instanceof Error ? error.message : 'dsh-voice-yan request failed';
    sendJson(res, status, { error: message });
}
function isHostDependencies(value) {
    return typeof value === 'object' && value !== null && ('getApiKey' in value || 'fetchImpl' in value);
}
export { isLoopbackRequest } from "./host/security.js";
export { normalizePrefs, DEFAULT_PREFS } from "./core/settings.js";
export { initialState, reduceVoice } from "./core/state.js";
export { decideSubmission, parseCorrectionOutput, buildCorrectionMessages } from "./core/correction.js";
