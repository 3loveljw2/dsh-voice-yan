/**
 * 轮次状态机（纯函数 reducer，无副作用、可单测）
 *
 * 解决的核心问题：「我说多少，你再回应，不要抢断」
 *
 *  - capture 轴：idle → hearing → candidate（续说窗口）→ processing → idle
 *  - ai 轴：idle → thinking → speaking → idle
 *  - 忙时（thinking/speaking）听到的新话不打断，先攒成 draft；等播报结束 + 停留窗口过了才提交
 *  - 取消口令 / 手动打断 / 屏幕确认 走单独事件
 */
import { isAffirmPhrase, isCancelPhrase } from './commands.ts'
import type { SubmissionDecision } from './correction.ts'

export type Capture = 'idle' | 'hearing' | 'candidate' | 'processing'
export type Ai = 'idle' | 'thinking' | 'speaking'

export interface PendingConfirm {
  text: string
  reason: string
  prompt: string
}

export interface MachineState {
  mic: boolean
  capture: Capture
  ai: Ai
  /** AI 回合已结束但 TTS 还在播 */
  turnEnded: boolean
  /** candidate 阶段到点时间 */
  deadline: number | null
  /** 忙时攒的草稿 */
  draft: string
  /** 草稿提交到点时间 */
  draftDeadline: number | null
  echoUntil: number
  seq: number
  current: number | null
  pendingConfirm: PendingConfirm | null
}

export function initialState(): MachineState {
  return {
    mic: false,
    capture: 'idle',
    ai: 'idle',
    turnEnded: false,
    deadline: null,
    draft: '',
    draftDeadline: null,
    echoUntil: 0,
    seq: 0,
    current: null,
    pendingConfirm: null,
  }
}

export type MachineEvent =
  | { type: 'mic_on'; at: number }
  | { type: 'mic_off'; at: number }
  | { type: 'vad_start'; at: number }
  | { type: 'vad_end'; at: number }
  | { type: 'force_cut'; at: number }
  | { type: 'tick'; at: number }
  | { type: 'utterance'; at: number; decision: SubmissionDecision }
  | { type: 'submit_ok'; at: number }
  | { type: 'ai_speaking'; at: number }
  | { type: 'ai_speech_end'; at: number }
  | { type: 'ai_turn_end'; at: number }
  | { type: 'manual_interrupt'; at: number }
  | { type: 'confirm_sent'; at: number }
  | { type: 'confirm_dismissed'; at: number }

export type MachineAction =
  | { type: 'cut_audio'; turnId: number }
  | { type: 'submit'; turnId: number; text: string; reason: string; fixes?: unknown }
  | { type: 'confirm'; turnId: number; text: string; prompt: string; reason: string }
  | { type: 'cancel_ai' }
  | { type: 'stop_audio' }
  | { type: 'notify'; message: string }

export interface TimingPrefs {
  mergeWindowMs: number
  draftDwellMs: number
  echoGateMs: number
}

export interface ReduceResult {
  state: MachineState
  actions: MachineAction[]
}

const DRAFT_TURN = -1

function withPatch(state: MachineState, patch: Partial<MachineState>, actions: MachineAction[] = []): ReduceResult {
  return { state: { ...state, ...patch }, actions }
}

/** 忙或播完后正在等草稿时，都算「不空闲」 */
export function isBusy(state: MachineState): boolean {
  return state.ai !== 'idle'
}

export function reduceVoice(state: MachineState, event: MachineEvent, prefs: TimingPrefs): ReduceResult {
  switch (event.type) {
    case 'mic_on': {
      return withPatch(state, {
        mic: true,
        capture: 'idle',
        deadline: null,
        draftDeadline: null,
        current: null,
        pendingConfirm: null,
      })
    }

    case 'mic_off': {
      return withPatch(state, {
        mic: false,
        capture: 'idle',
        deadline: null,
        draftDeadline: null,
        draft: '',
        current: null,
        pendingConfirm: null,
      })
    }

    case 'vad_start': {
      if (!state.mic) return { state, actions: [] }
      if (event.at < state.echoUntil) return { state, actions: [] } // 防回声：播报刚结束不收音
      if (state.capture === 'hearing' || state.capture === 'processing') return { state, actions: [] }
      if (state.capture === 'candidate') {
        // 续说：同一轮，取消截止时间
        return withPatch(state, { capture: 'hearing', deadline: null })
      }
      // idle → hearing：新的一轮收音；如果正等草稿提交，说话即撤销草稿倒计时（继续并入）
      const seq = state.seq + 1
      return withPatch(state, {
        seq,
        capture: 'hearing',
        current: seq,
        deadline: null,
        draftDeadline: null,
      })
    }

    case 'vad_end': {
      if (state.capture !== 'hearing') return { state, actions: [] }
      return withPatch(state, { capture: 'candidate', deadline: event.at + prefs.mergeWindowMs })
    }

    case 'force_cut': {
      if (state.capture !== 'hearing' && state.capture !== 'candidate') return { state, actions: [] }
      const turnId = state.current ?? state.seq
      return withPatch(state, { capture: 'processing', deadline: null }, [{ type: 'cut_audio', turnId }])
    }

    case 'tick': {
      const actions: MachineAction[] = []
      let next = state

      if (next.capture === 'candidate' && next.deadline !== null && event.at >= next.deadline) {
        const turnId = next.current ?? next.seq
        next = { ...next, capture: 'processing', deadline: null }
        actions.push({ type: 'cut_audio', turnId })
      }

      if (
        next.capture === 'idle'
        && next.ai === 'idle'
        && next.draftDeadline !== null
        && event.at >= next.draftDeadline
        && next.draft.trim() !== ''
      ) {
        const text = next.draft.trim()
        next = { ...next, draft: '', draftDeadline: null, ai: 'thinking', turnEnded: false }
        actions.push({ type: 'submit', turnId: DRAFT_TURN, text, reason: 'draft' })
      }

      return { state: next, actions }
    }

    case 'utterance': {
      // ASR + 误识体检完成
      let next: MachineState = { ...state, capture: 'idle', current: null, deadline: null }
      const decision = event.decision
      const raw = decision.text.trim()

      // 1) 屏幕上有待确认项时：回答「对」= 确认发送；说取消 = 撤销
      if (next.pendingConfirm !== null) {
        if (isCancelPhrase(raw)) {
          const pending = next.pendingConfirm
          next = { ...next, pendingConfirm: null }
          return { state: next, actions: [{ type: 'notify', message: `已取消：${pending.text}` }] }
        }
        if (isAffirmPhrase(raw)) {
          const pending = next.pendingConfirm
          next = { ...next, pendingConfirm: null, draftDeadline: null, ai: 'thinking', turnEnded: false }
          return {
            state: next,
            actions: [{ type: 'submit', turnId: next.seq, text: pending.text, reason: 'confirmed' }],
          }
        }
        // 用户在确认框上继续说别的 → 丢掉旧的确认项，按新话走
        next = { ...next, pendingConfirm: null }
      }

      // 2) 取消口令
      if (isCancelPhrase(raw)) {
        if (next.ai !== 'idle') {
          return {
            state: { ...next, ai: 'idle', turnEnded: false, echoUntil: event.at + prefs.echoGateMs, draft: '', draftDeadline: null },
            actions: [{ type: 'cancel_ai' }, { type: 'stop_audio' }],
          }
        }
        return { state: next, actions: [{ type: 'notify', message: '现在没有在跑的回合。' }] }
      }

      // 3) 需要屏幕确认（敏感词 / 关键数字 / 体检拿不准 / 关闭了自动发送）
      if (decision.mode === 'confirm') {
        const pending: PendingConfirm = { text: raw, reason: decision.reason, prompt: decision.prompt ?? '确认一下？' }
        return {
          state: { ...next, pendingConfirm: pending },
          actions: [{ type: 'confirm', turnId: next.seq, text: raw, prompt: pending.prompt, reason: decision.reason }],
        }
      }

      // 4) 忙时 → 攒草稿，不打断
      if (next.ai !== 'idle') {
        const draft = next.draft.trim() === '' ? raw : `${next.draft}，${raw}`
        return withPatch(next, { draft, draftDeadline: null })
      }

      // 5) 空闲 → 直接提交（若草稿里已有句子就拼上）
      const text = next.draft.trim() === '' ? raw : `${next.draft}，${raw}`
      const turnId = next.seq
      next = { ...next, draft: '', draftDeadline: null, ai: 'thinking', turnEnded: false }
      return {
        state: next,
        actions: [{ type: 'submit', turnId, text, reason: decision.reason, fixes: decision.fixes }],
      }
    }

    case 'submit_ok': {
      return withPatch(state, { ai: 'thinking', turnEnded: false })
    }

    case 'ai_speaking': {
      if (state.ai === 'idle') return { state, actions: [] }
      return withPatch(state, { ai: 'speaking' })
    }

    case 'ai_turn_end': {
      if (state.ai === 'idle') return { state, actions: [] }
      if (state.ai === 'speaking') {
        // 模型答完了但还在播 → 等播完
        return withPatch(state, { turnEnded: true })
      }
      // thinking 直接结束（无播报）→ 回 idle，有草稿就起倒计时
      const draftDeadline = state.draft.trim() === '' ? null : event.at + prefs.draftDwellMs
      return withPatch(state, { ai: 'idle', turnEnded: false, draftDeadline })
    }

    case 'ai_speech_end': {
      if (state.ai !== 'speaking') return { state, actions: [] }
      const draftDeadline = state.draft.trim() === '' ? null : event.at + prefs.draftDwellMs
      return withPatch(state, {
        ai: 'idle',
        turnEnded: false,
        echoUntil: event.at + prefs.echoGateMs,
        draftDeadline,
      })
    }

    case 'manual_interrupt': {
      if (state.ai === 'idle') return { state, actions: [] }
      return {
        state: {
          ...state,
          ai: 'idle',
          turnEnded: false,
          draft: '',
          draftDeadline: null,
          echoUntil: event.at + prefs.echoGateMs,
          pendingConfirm: null,
        },
        actions: [{ type: 'cancel_ai' }, { type: 'stop_audio' }],
      }
    }

    case 'confirm_sent': {
      if (state.pendingConfirm === null) return { state, actions: [] }
      const text = state.pendingConfirm.text
      return {
        state: { ...state, pendingConfirm: null, draftDeadline: null, ai: 'thinking', turnEnded: false },
        actions: [{ type: 'submit', turnId: state.seq, text, reason: 'confirmed' }],
      }
    }

    case 'confirm_dismissed': {
      return withPatch(state, { pendingConfirm: null })
    }

    default:
      return { state, actions: [] }
  }
}
