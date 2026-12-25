/**
 * DeepSeek 原生语音/文本接口客户端（零第三方依赖，用全局 fetch / FormData / Blob）
 *
 * - ASR : POST {base}/v1/tools/asr    （multipart，整段音频；≤120s、≤8MiB；返回 text + duration_ms，无置信度）
 * - TTS : POST {base}/v1/tools/tts    （JSON，流式返回音频；汉字按 2 字符计费，单次 ≤10000 计费字符）
 * - 体检: POST {base}/chat/completions （model=deepseek-flash，response_format=json_object）
 *
 * 注：DeepSeek 目前没有 OpenAI /v1/audio/* 形状的接口，所以别的插件的「OpenAI 兼容端点」配置项在这里不适用。
 */
import type { ChatMessage } from './correction.ts'

export class DeepSeekError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'DeepSeekError'
  }
}

export interface DeepSeekOptions {
  baseUrl?: string
  fetchImpl?: typeof fetch
}

export interface AsrResult {
  text: string
  durationMs: number
  requestId?: string
}

export interface TtsOptions {
  voice?: 'stella' | 'tide'
  format?: 'wav' | 'pcm'
}

/** TTS 计费口径：汉字 2 字符，其余 1 字符；单次上限 10000 */
export function billingChars(text: string): number {
  let count = 0
  for (const ch of text) {
    count += /[\u3400-\u9fff\uf900-\ufaff]/.test(ch) ? 2 : 1
  }
  return count
}

/** 按计费字符把长文本切成不超过 maxChars 的片段（在句号处断） */
export function splitForTts(text: string, maxChars = 9000): string[] {
  if (billingChars(text) <= maxChars) return [text]
  const sentences = text.split(/(?<=[。！？!?\n])/)
  const parts: string[] = []
  let current = ''
  for (const sentence of sentences) {
    if (current !== '' && billingChars(current + sentence) > maxChars) {
      parts.push(current)
      current = sentence
    } else {
      current += sentence
    }
  }
  if (current !== '') parts.push(current)
  return parts
}

export class DeepSeekClient {
  private readonly baseUrl: string
  private readonly fetchImpl: typeof fetch

  constructor(private readonly apiKey: string, options: DeepSeekOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'https://api.deepseek.com').replace(/\/+$/, '')
    this.fetchImpl = options.fetchImpl ?? fetch
  }

  private headers(json: boolean): Record<string, string> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.apiKey}` }
    if (json) headers['Content-Type'] = 'application/json'
    return headers
  }

  private async fail(response: Response): Promise<never> {
    let detail = ''
    try {
      detail = (await response.text()).slice(0, 300)
    } catch {
      detail = ''
    }
    throw new DeepSeekError(response.status, `DeepSeek ${response.status}${detail !== '' ? `：${detail}` : ''}`)
  }

  /** 整段音频转写（WAV 16-bit PCM 或 Ogg Opus） */
  async asr(audio: Uint8Array, filename = 'utterance.wav'): Promise<AsrResult> {
    const form = new FormData()
    const mime = filename.endsWith('.ogg') || filename.endsWith('.opus') ? 'audio/ogg' : 'audio/wav'
    form.append('file', new Blob([audio as unknown as BlobPart], { type: mime }), filename)
    const response = await this.fetchImpl(`${this.baseUrl}/v1/tools/asr`, {
      method: 'POST',
      headers: this.headers(false),
      body: form,
    })
    if (!response.ok) await this.fail(response)
    const data = (await response.json()) as Record<string, unknown>
    return {
      text: typeof data.text === 'string' ? data.text : '',
      durationMs: typeof data.duration_ms === 'number' ? data.duration_ms : 0,
      requestId: typeof data.request_id === 'string' ? data.request_id : undefined,
    }
  }

  /** 文本 → 语音（返回 wav 字节） */
  async tts(text: string, options: TtsOptions = {}): Promise<Uint8Array> {
    const body = {
      text,
      voice_id: options.voice ?? 'stella',
      format: options.format ?? 'wav',
      filter_markdown: true,
    }
    const response = await this.fetchImpl(`${this.baseUrl}/v1/tools/tts`, {
      method: 'POST',
      headers: this.headers(true),
      body: JSON.stringify(body),
    })
    if (!response.ok) await this.fail(response)
    return new Uint8Array(await response.arrayBuffer())
  }

  /** 误识体检用的轻量推理（deepseek-flash 非思考模式，JSON 输出） */
  async check(messages: ChatMessage[], model = 'deepseek-flash'): Promise<string> {
    const body = {
      model,
      messages,
      temperature: 0,
      stream: false,
      response_format: { type: 'json_object' },
    }
    const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: this.headers(true),
      body: JSON.stringify(body),
    })
    if (!response.ok) await this.fail(response)
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> }
    return data.choices?.[0]?.message?.content ?? ''
  }
}
