/**
 * 阿砚语音 · Host 侧服务层
 * 把 DeepSeekClient 与纠错/决策逻辑拼在一起，供 HTTP 路由和测试调用。
 */
import { buildCorrectionMessages, decideSubmission, parseCorrectionOutput, } from "../core/correction.js";
import { DeepSeekClient } from "../core/deepseek.js";
import { mergeGlossary } from "../core/glossary.js";
const EMPTY_CORRECTION = { action: 'accept', text: '', fixes: [], uncertain: [] };
export class VoiceYanService {
    deps;
    cachedClient = null;
    cachedKey = '';
    constructor(deps) {
        this.deps = deps;
    }
    async client() {
        const apiKey = await this.deps.getApiKey();
        if (apiKey === undefined || apiKey.trim() === '') {
            throw new Error('DEEPSEEK_API_KEY 未配置');
        }
        if (this.cachedClient === null || this.cachedKey !== apiKey) {
            this.cachedClient = this.deps.clientFor !== undefined ? this.deps.clientFor(apiKey) : new DeepSeekClient(apiKey);
            this.cachedKey = apiKey;
        }
        return this.cachedClient;
    }
    async hasKey() {
        try {
            const key = await this.deps.getApiKey();
            return key !== undefined && key.trim() !== '';
        }
        catch {
            return false;
        }
    }
    async asr(audio) {
        return await (await this.client()).asr(audio);
    }
    async tts(text) {
        const prefs = this.deps.getPrefs();
        const trimmed = text.trim();
        if (trimmed === '')
            throw new Error('tts text is empty');
        return await (await this.client()).tts(trimmed, { voice: prefs.ttsVoice, format: 'wav' });
    }
    /**
     * 误识体检 + 提交决策。
     * 体检失败（网络/超时/解析失败）一律降级：不改原文，走正常决策，不阻塞语音链路。
     */
    async check(text, context = [], signal) {
        const prefs = this.deps.getPrefs();
        if (!prefs.correctionEnabled) {
            return {
                ...EMPTY_CORRECTION,
                text,
                decision: decideSubmission({ rawText: text, prefs }),
            };
        }
        try {
            const messages = buildCorrectionMessages(text, {
                glossary: mergeGlossary(prefs.glossary),
                context: context.slice(-Math.max(0, prefs.contextTurns)),
            });
            const raw = await (await this.client()).check(messages);
            if (signal?.aborted === true)
                throw new Error('aborted');
            const correction = parseCorrectionOutput(raw, text);
            const decision = decideSubmission({ rawText: text, correction, prefs });
            return { ...correction, decision };
        }
        catch {
            return {
                ...EMPTY_CORRECTION,
                text,
                decision: decideSubmission({ rawText: text, prefs }),
            };
        }
    }
}
