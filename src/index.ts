/**
 * 阿砚语音 · DSH Host 插件入口
 *
 * 注册的东西：
 *  - HTTP 路由（loopback + 同源栅栏）：
 *      GET  /dsh-voice-yan/status     状态（key 是否配好、当前偏好）
 *      GET  /dsh-voice-yan/prefs      读偏好
 *      PUT  /dsh-voice-yan/prefs      改偏好
 *      POST /dsh-voice-yan/asr        音频二进制 → { text, durationMs }（DeepSeek ASR）
 *      POST /dsh-voice-yan/check      { text, context? } → 误识体检 + 提交决策
 *      POST /dsh-voice-yan/tts        { text } → audio/wav（DeepSeek TTS）
 *      PUT  /dsh-voice-yan/context    { sessionId, active } 语音中标记（让模型遵守语音输出契约）
 *  - settings 命名空间 `dsh-voice-yan`
 *  - systemPrompt 上下文：语音回合的「先 1–2 句口语结论」输出契约
 *
 * 凭据：从 DSH credentials 读 DEEPSEEK_API_KEY（浏览器永远拿不到 Key）
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import z from '@deepseek-ai/schemastery'
import { HttpError, isLoopbackRequest, readBody, readJsonBody, sendBytes, sendJson } from './host/security.ts'
import { VoiceYanService } from './host/service.ts'
import { DeepSeekClient } from './core/deepseek.ts'
import { normalizePrefs, DEFAULT_PREFS, type VoiceYanPrefs } from './core/settings.ts'

export const name = 'dsh-voice-yan'
export const inject = ['webServer', 'credentials', 'settings', 'systemPrompt']

const PREFS_NS = 'dsh-voice-yan'
const ASR_BODY_LIMIT = 8 * 1024 * 1024
const VOICE_CONTEXT_TTL_MS = 15 * 60_000

export const VOICE_OUTPUT_CONTEXT = [
  '【语音输出契约】用户此刻在语音对话中，你的回复会被直接朗读（用户看不到屏幕）：',
  '1. 第一段先用 1–2 句自然口语给结论或答案，空一行之后再写详细展开与依据；',
  '2. 第一段不要出现列表、表格、代码、链接或 Markdown 标记，它们朗读出来很难听；',
  '3. 需要用户确认或点击的操作不要自己动手，用一句话让用户到屏幕上确认；',
  '4. 不要复述用户的提问，直接回答。',
].join('\n')

interface CredentialService {
  resolve(ref: unknown): Promise<{ value: string; source: string } | undefined>
}

interface WebServerService {
  register(route: {
    kind: 'exact'
    path: string
    handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
  }): () => void
}

interface SettingsScope<T> {
  get(): T
  update(patch: object): Promise<void>
}

interface SettingsService {
  register<T>(ns: string, schema: unknown, options?: object): SettingsScope<T>
}

interface SystemPromptService {
  context(input: {
    name: string
    order: number
    text: string | ((context: { agent?: { id: string } }) => string)
  }): () => void
}

interface HostContext {
  credentials: CredentialService
  webServer: WebServerService
  systemPrompt: SystemPromptService
  get(name: 'settings'): SettingsService | undefined
  effect(callback: () => void | (() => void), label?: string): void
  logger: { info(message: string, ...args: unknown[]): void; warn(message: string, ...args: unknown[]): void }
}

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
})

export interface HostDependencies {
  /** 测试注入：绕过 DSH credentials */
  getApiKey?: () => Promise<string | undefined>
  fetchImpl?: typeof fetch
}

export function apply(ctx: HostContext, config?: HostDependencies): void {
  const deps = isHostDependencies(config) ? config : {}
  const activeVoiceSessions = new Map<string, number>()

  let prefsScope: SettingsScope<unknown> | undefined
  const settings = ctx.get('settings')
  if (settings !== undefined) {
    ctx.effect(() => {
      try {
        prefsScope = settings.register(PREFS_NS, prefsSchema, {})
      } catch (error) {
        ctx.logger.warn(`dsh-voice-yan: settings register failed: ${error instanceof Error ? error.message : String(error)}`)
        prefsScope = undefined
      }
    }, 'dsh-voice-yan: settings namespace')
  }

  let memoryPrefs: VoiceYanPrefs = { ...DEFAULT_PREFS }
  const readPrefs = async (): Promise<VoiceYanPrefs> => {
    if (prefsScope !== undefined) {
      try {
        const stored = prefsScope.get()
        if (stored !== undefined && stored !== null) return normalizePrefs(stored as Partial<VoiceYanPrefs>)
      } catch {
        /* 读不到就用内存兜底 */
      }
    }
    return memoryPrefs
  }
  const writePrefs = async (patch: Partial<VoiceYanPrefs>): Promise<VoiceYanPrefs> => {
    const current = await readPrefs()
    const next = normalizePrefs({ ...current, ...patch })
    if (prefsScope !== undefined) await prefsScope.update(next)
    else memoryPrefs = next
    return next
  }

  const apiKey = async (): Promise<string | undefined> => {
    if (deps.getApiKey !== undefined) return await deps.getApiKey()
    const credential = await ctx.credentials.resolve(credentialRef('DEEPSEEK_API_KEY'))
    return credential?.value
  }

  // VoiceYanService 取 prefs 是同步的：用最近一次读到的缓存值（每个请求前会读一次 settings 刷新）
  let prefsCache: VoiceYanPrefs = { ...DEFAULT_PREFS }
  const liveService = new VoiceYanService({
    getApiKey: apiKey,
    getPrefs: () => prefsCache,
    ...(deps.fetchImpl !== undefined
      ? { clientFor: (key: string) => new DeepSeekClient(key, { fetchImpl: deps.fetchImpl }) }
      : {}),
  })

  ctx.effect(() => ctx.systemPrompt.context({
    name: 'dsh-voice-yan:output-contract',
    order: 900,
    text: context => {
      const sessionId = context.agent?.id
      if (sessionId === undefined) return ''
      const expiresAt = activeVoiceSessions.get(sessionId)
      if (expiresAt === undefined) return ''
      if (expiresAt <= Date.now()) {
        activeVoiceSessions.delete(sessionId)
        return ''
      }
      const prefs = prefsCache
      return prefs.voiceOutputContract ? VOICE_OUTPUT_CONTEXT : ''
    },
  }), 'dsh-voice-yan: output contract')

  const guard = (req: IncomingMessage, method: string): void => {
    if (req.method !== method) throw new HttpError(405, 'method not allowed')
    if (!isLoopbackRequest(req)) throw new HttpError(403, 'loopback same-origin request required')
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/status',
    handler: async (req, res) => {
      try {
        guard(req, 'GET')
        prefsCache = await readPrefs()
        const hasKey = await liveService.hasKey()
        sendJson(res, 200, { ok: true, hasKey, prefs: prefsCache })
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: status')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/prefs',
    handler: async (req, res) => {
      try {
        if (req.method !== 'GET' && req.method !== 'PUT') throw new HttpError(405, 'method not allowed')
        if (!isLoopbackRequest(req)) throw new HttpError(403, 'loopback same-origin request required')
        if (req.method === 'GET') {
          prefsCache = await readPrefs()
          sendJson(res, 200, prefsCache)
          return
        }
        const body = await readJsonBody(req)
        if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new HttpError(400, 'prefs patch must be an object')
        prefsCache = await writePrefs(body as Partial<VoiceYanPrefs>)
        sendJson(res, 200, prefsCache)
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: prefs')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/asr',
    handler: async (req, res) => {
      try {
        guard(req, 'POST')
        prefsCache = await readPrefs()
        const audio = await readBody(req, ASR_BODY_LIMIT)
        if (audio.byteLength === 0) throw new HttpError(400, 'empty audio body')
        const result = await liveService.asr(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength))
        sendJson(res, 200, result)
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: asr')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/check',
    handler: async (req, res) => {
      try {
        guard(req, 'POST')
        prefsCache = await readPrefs()
        const body = await readJsonBody(req) as { text?: unknown; context?: unknown }
        if (typeof body.text !== 'string' || body.text.trim() === '') throw new HttpError(400, 'text is required')
        if (body.text.length > 4000) throw new HttpError(400, 'text too long')
        const context = Array.isArray(body.context)
          ? body.context.filter((v): v is string => typeof v === 'string').map(v => v.slice(0, 300))
          : []
        const result = await liveService.check(body.text, context)
        sendJson(res, 200, result)
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: check')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/tts',
    handler: async (req, res) => {
      try {
        guard(req, 'POST')
        prefsCache = await readPrefs()
        const body = await readJsonBody(req) as { text?: unknown }
        if (typeof body.text !== 'string' || body.text.trim() === '') throw new HttpError(400, 'text is required')
        const audio = await liveService.tts(body.text.slice(0, 6000))
        sendBytes(res, 200, audio, 'audio/wav')
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: tts')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/dsh-voice-yan/context',
    handler: async (req, res) => {
      try {
        guard(req, 'PUT')
        const body = await readJsonBody(req)
        if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new HttpError(400, 'context body must be an object')
        const { sessionId, active } = body as Record<string, unknown>
        if (typeof sessionId !== 'string' || sessionId.trim() === '' || sessionId.length > 256) throw new HttpError(400, 'invalid sessionId')
        if (typeof active !== 'boolean') throw new HttpError(400, 'active must be boolean')
        if (active) activeVoiceSessions.set(sessionId, Date.now() + VOICE_CONTEXT_TTL_MS)
        else activeVoiceSessions.delete(sessionId)
        sendJson(res, 200, { ok: true })
      } catch (error) {
        sendError(res, error)
      }
    },
  }), 'dsh-voice-yan: context')

  ctx.logger.info('dsh-voice-yan host bridge ready')
}

function sendError(res: ServerResponse, error: unknown): void {
  const status = error instanceof HttpError ? error.status : 502
  const message = error instanceof Error ? error.message : 'dsh-voice-yan request failed'
  sendJson(res, status, { error: message })
}

function isHostDependencies(value: unknown): value is HostDependencies {
  return typeof value === 'object' && value !== null && ('getApiKey' in value || 'fetchImpl' in value)
}

export { isLoopbackRequest } from './host/security.ts'
export { normalizePrefs, DEFAULT_PREFS } from './core/settings.ts'
export { initialState, reduceVoice } from './core/state.ts'
export { decideSubmission, parseCorrectionOutput, buildCorrectionMessages } from './core/correction.ts'
