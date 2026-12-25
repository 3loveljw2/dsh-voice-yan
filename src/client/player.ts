/**
 * TTS 播放队列：按句切、顺序播、可整队停掉
 *  - 每句单独请求 Host /dsh-voice-yan/tts（DeepSeek TTS 返回 wav）
 *  - decodeAudioData → AudioBufferSourceNode.start()
 *  - stop() 清空队列 + 打断当前句（epoch 递增，迟到的响应直接丢弃）
 */
import type { VoiceYanHostApi } from './host-api.ts'

export interface PlayerCallbacks {
  onSpeakingStart(): void
  /** 队列彻底播完（onIdle） */
  onIdle(): void
  onError(message: string): void
}

const SENTENCE_END = /[。！？!?；;\n]/

export class TtsPlayer {
  private context: AudioContext | null = null
  private textQueue: string[] = []
  private source: AudioBufferSourceNode | null = null
  private epoch = 0
  private busy = false
  private currentText = ''

  constructor(private readonly api: VoiceYanHostApi, private readonly callbacks: PlayerCallbacks) {}

  /** 喂一段模型输出（可能不是完整句子）：到句子边界才入队 */
  feedDelta(delta: string): void {
    this.currentText += delta
    let match = SENTENCE_END.exec(this.currentText)
    while (match !== null) {
      const cut = match.index + 1
      const sentence = this.currentText.slice(0, cut).trim()
      this.currentText = this.currentText.slice(cut)
      if (sentence.replace(/[\s，。！？、]/g, '') !== '') this.enqueue(sentence)
      match = SENTENCE_END.exec(this.currentText)
    }
  }

  /** 回合结束时把剩下的半句也播掉 */
  flush(): void {
    const rest = this.currentText.trim()
    this.currentText = ''
    if (rest.replace(/[\s，。！？、]/g, '') !== '') this.enqueue(rest)
  }

  enqueue(text: string): void {
    const clean = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`>|]/g, '').trim()
    if (clean === '') return
    this.textQueue.push(clean.slice(0, 1200))
    void this.pump()
  }

  stop(): void {
    this.epoch += 1
    this.textQueue = []
    this.currentText = ''
    this.busy = false
    try { this.source?.stop() } catch { /* already stopped */ }
    this.source = null
  }

  dispose(): void {
    this.stop()
    void this.context?.close().catch(() => {})
    this.context = null
  }

  private ctx(): AudioContext {
    if (this.context === null) {
      const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (Ctor === undefined) throw new Error('当前浏览器不支持 Web Audio')
      this.context = new Ctor()
    }
    return this.context
  }

  private async pump(): Promise<void> {
    if (this.busy) return
    const next = this.textQueue.shift()
    if (next === undefined) {
      this.callbacks.onIdle()
      return
    }
    const epoch = this.epoch
    this.busy = true
    try {
      this.callbacks.onSpeakingStart()
      const wav = await this.api.tts(next)
      if (epoch !== this.epoch) return
      const context = this.ctx()
      if (context.state === 'suspended') await context.resume()
      const buffer = await context.decodeAudioData(wav.slice().buffer)
      if (epoch !== this.epoch) return
      await new Promise<void>((resolve) => {
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.onended = () => resolve()
        this.source = source
        source.start()
      })
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : String(error))
    } finally {
      if (epoch === this.epoch) {
        this.busy = false
        this.source = null
        void this.pump()
      }
    }
  }
}
