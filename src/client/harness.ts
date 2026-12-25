/**
 * 极简 DSH 会话桥：把语音转出来的文字作为一条用户消息提交给当前会话，
 * 并旁听 assistant 的 text-delta 与 turn/end（用于边生成边播报 + 知道什么时候播完）。
 */
import type { MuxFrame, RpcApi, SessionEvent } from './context-types.ts'

export interface TurnHandlers {
  onTextDelta?: (delta: string) => void
  onTurnEnd: (result: { ok: boolean; cancelled?: boolean; error?: string }) => void
}

interface ActiveTurn {
  sessionId: string
  turn: string | null
  handlers: TurnHandlers
  timer: ReturnType<typeof setTimeout>
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function str(value: unknown, key: string): string | undefined {
  const nested = obj(value)?.[key]
  return typeof nested === 'string' ? nested : typeof nested === 'number' ? String(nested) : undefined
}

export class HarnessVoiceBridge {
  private readonly abort = new AbortController()
  private streamStarted = false
  private active: ActiveTurn | null = null

  constructor(private readonly api: RpcApi) {}

  /** 提交一条语音文本到会话（mode=queue：如果 AI 正忙就排队，不抢断） */
  async submit(sessionId: string, text: string, handlers: TurnHandlers): Promise<void> {
    this.startStream()
    const response = await this.api.sessions.prompt({
      sessionId,
      mode: 'queue',
      content: [{ type: 'text', text }],
      clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
    if (!response.result.ok) {
      handlers.onTurnEnd({ ok: false, error: `${response.result.error.code}: ${response.result.error.message}` })
      return
    }
    if (this.active !== null && this.active.sessionId === sessionId) {
      clearTimeout(this.active.timer)
      this.active.handlers.onTurnEnd({ ok: false, cancelled: true, error: '被新一轮替换' })
    }
    const timer = setTimeout(() => {
      if (this.active !== null && this.active.timer === timer) {
        this.active = null
        handlers.onTurnEnd({ ok: false, error: '回合等待超时（10 分钟）' })
      }
    }, 10 * 60_000)
    this.active = { sessionId, turn: null, handlers, timer }
  }

  /** 取消当前回合（先 remove 排队项 → 不行再 cancel） */
  async cancel(): Promise<void> {
    const active = this.active
    if (active === null) return
    clearTimeout(active.timer)
    this.active = null
    try {
      await this.api.sessions.cancel({ sessionId: active.sessionId })
    } catch {
      /* 取消失败不影响本地状态 */
    }
    active.handlers.onTurnEnd({ ok: false, cancelled: true, error: '已取消' })
  }

  dispose(): void {
    this.abort.abort()
    if (this.active !== null) {
      clearTimeout(this.active.timer)
      this.active = null
    }
  }

  /** 测试用：直接喂帧 */
  handleFrame(frame: MuxFrame): void {
    if (frame.type !== 'session/event') return
    const active = this.active
    if (active === null || active.sessionId !== frame.sessionId) return
    this.handleEvent(frame.event, active)
  }

  private handleEvent(event: SessionEvent, active: ActiveTurn): void {
    const turn = str(event.data, 'turn')
    if (event.type === 'turn/start' && turn !== undefined) {
      active.turn = turn
      return
    }
    if (event.type === 'assistant/chunk') {
      const chunk = obj(event.data)?.['chunk']
      const rec = obj(chunk)
      if (rec?.['type'] === 'text-delta' && typeof rec['text'] === 'string' && rec['text'] !== '') {
        const matched = turn === undefined || active.turn === null || turn === active.turn
        if (matched) {
          try {
            active.handlers.onTextDelta?.(rec['text'])
          } catch {
            /* 播报消费方不能影响会话 */
          }
        }
      }
      return
    }
    if (event.type === 'turn/end') {
      const matchTurn = turn === undefined || active.turn === null || turn === active.turn
      if (!matchTurn) return
      const reason = obj(event.data)?.['reason']
      const kind = typeof reason === 'object' && reason !== null && typeof (reason as Record<string, unknown>)['kind'] === 'string'
        ? (reason as Record<string, unknown>)['kind'] as string
        : typeof event.data?.['reason'] === 'string' ? event.data['reason'] as string : 'completed'
      clearTimeout(active.timer)
      this.active = null
      if (kind === 'completed') active.handlers.onTurnEnd({ ok: true })
      else if (kind === 'aborted' || kind === 'interrupted') active.handlers.onTurnEnd({ ok: false, cancelled: true })
      else active.handlers.onTurnEnd({ ok: false, error: `回合结束：${kind}` })
    }
  }

  private startStream(): void {
    if (this.streamStarted) return
    this.streamStarted = true
    void (async () => {
      while (!this.abort.signal.aborted) {
        try {
          for await (const request of this.api.events.mux({}, this.abort.signal)) {
            this.handleFrame(request.payload)
          }
        } catch {
          if (this.abort.signal.aborted) return
        }
        await new Promise(resolve => setTimeout(resolve, 300))
      }
    })()
  }
}
