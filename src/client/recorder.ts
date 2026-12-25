/**
 * 浏览器麦克风采集 + 能量 VAD（零依赖）
 *
 * - 采集 float32 单声道 PCM，按帧（约 85ms）计算 RMS 做 VAD
 * - 语音开始 → onVadStart()；持续静音 silenceMs → onVadEnd()
 * - cut() 把自上次 cut 以来的全部采样拼成 Float32Array 交出去（含停顿，ASR 不在乎）
 * - mute() 用于回声门与「播报期间手动模式不收音」
 */

export interface RecorderCallbacks {
  onVadStart(): void
  onVadEnd(): void
  onLevel?(rms: number): void
  onError(message: string): void
}

export interface VadConfig {
  threshold: number
  silenceMs: number
}

export class MicRecorder {
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private processor: ScriptProcessorNode | null = null
  private chunks: Float32Array[] = []
  private totalSamples = 0
  private speaking = false
  private lastVoiceAt = 0
  private muted = false
  private running = false

  constructor(private readonly callbacks: RecorderCallbacks, private config: VadConfig) {}

  setConfig(config: VadConfig): void {
    this.config = config
  }

  get sampleRate(): number {
    return this.context?.sampleRate ?? 48000
  }

  get isRunning(): boolean {
    return this.running
  }

  async start(): Promise<void> {
    if (this.running) return
    const media = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    })
    const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (Ctor === undefined) throw new Error('当前浏览器不支持 Web Audio')
    const context = new Ctor()
    const source = context.createMediaStreamSource(media)
    const processor = context.createScriptProcessor(4096, 1, 1)
    processor.onaudioprocess = (event) => {
      const data = event.inputBuffer.getChannelData(0)
      this.pushFrame(data)
    }
    source.connect(processor)
    // 必须连到 destination 才会跑 onaudioprocess；用 0 增益避免回授
    const silent = context.createGain()
    silent.gain.value = 0
    processor.connect(silent)
    silent.connect(context.destination)
    this.stream = media
    this.context = context
    this.source = source
    this.processor = processor
    this.running = true
    this.chunks = []
    this.totalSamples = 0
    this.speaking = false
    if (context.state === 'suspended') {
      try { await context.resume() } catch { /* 用户手势后再恢复 */ }
    }
  }

  stop(): void {
    this.running = false
    this.processor?.disconnect()
    this.source?.disconnect()
    this.stream?.getTracks().forEach(track => track.stop())
    void this.context?.close().catch(() => {})
    this.processor = null
    this.source = null
    this.stream = null
    this.context = null
    this.speaking = false
    this.chunks = []
    this.totalSamples = 0
  }

  /** 回声门 / 播报期间：暂停收音（不采集、不跑 VAD） */
  mute(): void {
    this.muted = true
    this.speaking = false
  }

  unmute(): void {
    this.muted = false
    this.lastVoiceAt = Date.now()
  }

  /** 取走自上次 cut 以来的全部采样并清空缓冲 */
  cut(): Float32Array {
    const out = new Float32Array(this.totalSamples)
    let offset = 0
    for (const chunk of this.chunks) {
      out.set(chunk, offset)
      offset += chunk.length
    }
    this.chunks = []
    this.totalSamples = 0
    return out
  }

  get bufferedMs(): number {
    return this.sampleRate > 0 ? Math.round((this.totalSamples / this.sampleRate) * 1000) : 0
  }

  private pushFrame(frame: Float32Array): void {
    if (!this.running || this.muted) return
    this.chunks.push(new Float32Array(frame))
    this.totalSamples += frame.length

    let sum = 0
    for (let i = 0; i < frame.length; i += 1) sum += frame[i]! * frame[i]!
    const rms = Math.sqrt(sum / frame.length)
    this.callbacks.onLevel?.(rms)

    const now = Date.now()
    if (rms >= this.config.threshold) {
      this.lastVoiceAt = now
      if (!this.speaking) {
        this.speaking = true
        this.callbacks.onVadStart()
      }
    } else if (this.speaking && now - this.lastVoiceAt >= this.config.silenceMs) {
      this.speaking = false
      this.callbacks.onVadEnd()
    }
  }
}
