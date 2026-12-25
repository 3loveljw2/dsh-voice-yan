/**
 * 语音控制器：把 状态机 / 麦克风 / 误识体检 / Harness 会话 / TTS 播放 串起来。
 * 一个会话（sessionId）一个控制器。
 */
import { isCancelPhrase } from '../core/commands.ts'
import { decideSubmission, type SubmissionDecision } from '../core/correction.ts'
import { initialState, reduceVoice, type MachineAction, type MachineEvent, type MachineState, type TimingPrefs } from '../core/state.ts'
import { normalizePrefs, type VoiceYanPrefs } from '../core/settings.ts'
import { encodeWav16k } from '../core/wav.ts'
import type { RpcApi, VoiceYanControllerLike, VoiceYanSnapshot } from './context-types.ts'
import { HarnessVoiceBridge } from './harness.ts'
import { VoiceYanHostApi } from './host-api.ts'
import { TtsPlayer } from './player.ts'
import { MicRecorder } from './recorder.ts'

function now(): number {
  return Date.now()
}

export class VoiceYanController implements VoiceYanControllerLike {
  private state: MachineState = initialState()
  private prefs: VoiceYanPrefs = normalizePrefs(undefined)
  private readonly api = new VoiceYanHostApi()
  private readonly bridge: HarnessVoiceBridge
  private recorder: MicRecorder | null = null
  private readonly player: TtsPlayer
  private readonly listeners = new Set<() => void>()
  private readonly history: string[] = []
  private lastHeard = ''
  private errorText: string | null = null
  private busyProcessing = false
  private tick: ReturnType<typeof setInterval> | null = null
  private snapshot: VoiceYanSnapshot = {
    micOn: false,
    phase: 'idle',
    statusText: '语音已关',
    lastHeard: '',
    pendingConfirm: null,
    error: null,
  }

  constructor(private readonly sessionId: string, api: RpcApi) {
    this.bridge = new HarnessVoiceBridge(api)
    this.player = new TtsPlayer(this.api, {
      onSpeakingStart: () => this.dispatch({ type: 'ai_speaking', at: now() }),
      onIdle: () => this.dispatch({ type: 'ai_speech_end', at: now() }),
      onError: message => this.setError(message),
    })
    void this.loadPrefs()
  }

  // ---------------------------------------------------------------- 对外 API

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot(): VoiceYanSnapshot {
    return this.snapshot
  }

  async toggle(): Promise<void> {
    if (this.state.mic) await this.stopMic()
    else await this.startMic()
  }

  manualInterrupt(): void {
    this.dispatch({ type: 'manual_interrupt', at: now() })
  }

  confirmSend(): void {
    this.dispatch({ type: 'confirm_sent', at: now() })
  }

  dismissConfirm(): void {
    this.dispatch({ type: 'confirm_dismissed', at: now() })
  }

  dispose(): void {
    if (this.tick !== null) clearInterval(this.tick)
    this.tick = null
    this.recorder?.stop()
    this.recorder = null
    this.player.dispose()
    this.bridge.dispose()
    void this.api.setVoiceContext(this.sessionId, false).catch(() => {})
  }

  // ---------------------------------------------------------------- 麦克风

  private async startMic(): Promise<void> {
    this.setError(null)
    try {
      const status = await this.api.status().catch(() => null)
      if (status !== null) {
        this.prefs = normalizePrefs(status.prefs)
        if (!status.hasKey) this.setError('DEEPSEEK_API_KEY 还没在 DSH 凭据里配好')
      }
      const recorder = new MicRecorder({
        onVadStart: () => this.dispatch({ type: 'vad_start', at: now() }),
        onVadEnd: () => this.dispatch({ type: 'vad_end', at: now() }),
        onError: message => this.setError(message),
      }, { threshold: this.prefs.vadThreshold, silenceMs: this.prefs.vadSilenceMs })
      await recorder.start()
      this.recorder = recorder
      this.dispatch({ type: 'mic_on', at: now() })
      this.tick = setInterval(() => this.dispatch({ type: 'tick', at: now() }), 100)
      void this.api.setVoiceContext(this.sessionId, true).catch(() => {})
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error))
    }
  }

  private async stopMic(): Promise<void> {
    this.dispatch({ type: 'mic_off', at: now() })
    if (this.tick !== null) clearInterval(this.tick)
    this.tick = null
    this.recorder?.stop()
    this.recorder = null
    this.player.stop()
    void this.api.setVoiceContext(this.sessionId, false).catch(() => {})
  }

  private async loadPrefs(): Promise<void> {
    try {
      const status = await this.api.status()
      this.prefs = normalizePrefs(status.prefs)
      this.publish()
    } catch {
      /* Host 未就绪时保持默认值 */
    }
  }

  // ---------------------------------------------------------------- 状态机

  private timing(): TimingPrefs {
    return {
      mergeWindowMs: this.prefs.mergeWindowMs,
      draftDwellMs: this.prefs.draftDwellMs,
      echoGateMs: this.prefs.echoGateMs,
    }
  }

  private dispatch(event: MachineEvent): void {
    const before = this.state
    const { state, actions } = reduceVoice(before, event, this.timing())
    this.state = state
    if (actions.length > 0) {
      void this.runActions(actions)
    }
    this.syncMute(state, before)
    this.publish()
  }

  /** 外放时（manual 模式）播报期间不收音，防止录到自己的声音 */
  private syncMute(state: MachineState, before: MachineState): void {
    const recorder = this.recorder
    if (recorder === null) return
    const shouldMute = state.ai === 'speaking' && this.prefs.bargeMode === 'manual'
    const wasMuted = before.ai === 'speaking' && this.prefs.bargeMode === 'manual'
    if (shouldMute && !wasMuted) recorder.mute()
    else if (!shouldMute && wasMuted) recorder.unmute()
  }

  private async runActions(actions: MachineAction[]): Promise<void> {
    for (const action of actions) await this.runAction(action)
  }

  private async runAction(action: MachineAction): Promise<void> {
    switch (action.type) {
      case 'cut_audio': {
        if (this.busyProcessing) return
        this.busyProcessing = true
        try {
          await this.processUtterance()
        } finally {
          this.busyProcessing = false
        }
        break
      }
      case 'submit': {
        await this.submitText(action.text)
        break
      }
      case 'confirm': {
        this.publish()
        break
      }
      case 'cancel_ai': {
        await this.bridge.cancel()
        break
      }
      case 'stop_audio': {
        this.player.stop()
        break
      }
      case 'notify': {
        this.lastHeard = action.message
        break
      }
    }
  }

  /** 录音 → 编码 WAV → ASR → （误识体检）→ 交给状态机 */
  private async processUtterance(): Promise<void> {
    const recorder = this.recorder
    if (recorder === null) return
    const samples = recorder.cut()
    if (samples.length === 0) {
      this.dispatch({ type: 'utterance', at: now(), decision: this.emptyDecision() })
      return
    }
    const wav = encodeWav16k(samples, recorder.sampleRate)
    let text = ''
    try {
      const asr = await this.api.asr(wav)
      text = asr.text.trim()
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error))
      this.dispatch({ type: 'utterance', at: now(), decision: this.emptyDecision() })
      return
    }
    if (text === '') {
      this.dispatch({ type: 'utterance', at: now(), decision: this.emptyDecision() })
      return
    }
    this.lastHeard = text
    this.publish()

    // 取消口令不必进 LLM 体检
    let decision: SubmissionDecision
    if (isCancelPhrase(text)) {
      decision = { mode: 'submit', reason: 'accept', text }
    } else if (this.prefs.correctionEnabled) {
      try {
        const checked = await this.api.check(text, this.history.slice(-this.prefs.contextTurns))
        decision = checked.decision
      } catch {
        decision = decideSubmission({ rawText: text, prefs: this.prefs })
      }
    } else {
      decision = decideSubmission({ rawText: text, prefs: this.prefs })
    }
    this.dispatch({ type: 'utterance', at: now(), decision })
  }

  private emptyDecision(): SubmissionDecision {
    return { mode: 'confirm', reason: 'manual', text: '', prompt: '没听清，能再说一遍吗？' }
  }

  /** 提交文本给当前 DSH 会话，并把 assistant 的 text-delta 交给 TTS */
  private async submitText(text: string): Promise<void> {
    if (text.trim() === '') {
      this.dispatch({ type: 'ai_turn_end', at: now() })
      return
    }
    this.history.push(`用户：${text}`)
    if (this.history.length > 20) this.history.splice(0, this.history.length - 20)
    try {
      await this.bridge.submit(this.sessionId, text, {
        onTextDelta: (delta) => {
          this.history.push(`助手：${delta}`) // 粗略累积，仅作上下文参考
          this.player.feedDelta(delta)
        },
        onTurnEnd: (result) => {
          if (!result.ok && result.cancelled !== true) this.setError(result.error ?? '回合失败')
          this.player.flush()
          this.dispatch({ type: 'ai_turn_end', at: now() })
        },
      })
    } catch (error) {
      this.setError(error instanceof Error ? error.message : String(error))
      this.dispatch({ type: 'ai_turn_end', at: now() })
    }
  }

  // ---------------------------------------------------------------- 快照

  private setError(message: string | null): void {
    this.errorText = message
    this.publish()
  }

  private publish(): void {
    const state = this.state
    let status = '在听…'
    if (!state.mic) status = '语音已关'
    else if (state.ai === 'speaking') status = this.prefs.bargeMode === 'manual' ? '我在说话…（按住话筒可打断）' : '我在说话…'
    else if (state.ai === 'thinking') status = '在做了…（你继续说会排队）'
    else if (state.capture === 'hearing') status = '在听你说…'
    else if (state.capture === 'candidate') status = '等你续说…'
    else if (state.capture === 'processing') status = '转写中…'
    else if (state.draftDeadline !== null) status = `草稿待发：${state.draft}`
    else if (state.pendingConfirm !== null) status = '等你确认'

    this.snapshot = {
      micOn: state.mic,
      phase: `${state.ai}/${state.capture}`,
      statusText: status,
      lastHeard: this.lastHeard,
      pendingConfirm: state.pendingConfirm === null ? null : { text: state.pendingConfirm.text, prompt: state.pendingConfirm.prompt },
      error: this.errorText,
    }
    for (const listener of this.listeners) {
      try { listener() } catch { /* UI 不影响控制流 */ }
    }
  }
}
