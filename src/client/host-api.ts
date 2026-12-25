/**
 * 浏览器 → DSH Host 的 HTTP 封装（同源相对路径，Key 不出 Host）
 */
import type { CorrectionResult, SubmissionDecision } from '../core/correction.ts'
import type { VoiceYanPrefs } from '../core/settings.ts'

export interface CheckApiResult extends CorrectionResult {
  decision: SubmissionDecision
}

async function ensureOk(response: Response): Promise<Response> {
  if (!response.ok) {
    let detail = ''
    try {
      detail = (await response.text()).slice(0, 200)
    } catch {
      detail = ''
    }
    throw new Error(`语音服务 ${response.status}${detail !== '' ? `：${detail}` : ''}`)
  }
  return response
}

export class VoiceYanHostApi {
  async status(): Promise<{ ok: boolean; hasKey: boolean; prefs: VoiceYanPrefs }> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/status'))
    return await response.json() as { ok: boolean; hasKey: boolean; prefs: VoiceYanPrefs }
  }

  async getPrefs(): Promise<VoiceYanPrefs> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/prefs'))
    return await response.json() as VoiceYanPrefs
  }

  async savePrefs(patch: Partial<VoiceYanPrefs>): Promise<VoiceYanPrefs> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/prefs', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    }))
    return await response.json() as VoiceYanPrefs
  }

  /** 传 16k 16bit 单声道 WAV 原始字节 */
  async asr(wav: Uint8Array): Promise<{ text: string; durationMs: number }> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/asr', {
      method: 'POST',
      headers: { 'content-type': 'audio/wav' },
      body: wav as unknown as BodyInit,
    }))
    return await response.json() as { text: string; durationMs: number }
  }

  async check(text: string, context: string[]): Promise<CheckApiResult> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, context }),
    }))
    return await response.json() as CheckApiResult
  }

  async tts(text: string): Promise<Uint8Array> {
    const response = await ensureOk(await fetch('/dsh-voice-yan/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
    }))
    return new Uint8Array(await response.arrayBuffer())
  }

  async setVoiceContext(sessionId: string, active: boolean): Promise<void> {
    await ensureOk(await fetch('/dsh-voice-yan/context', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, active }),
    }))
  }
}
