import test from 'node:test'
import assert from 'node:assert/strict'
import { HarnessVoiceBridge } from '../src/client/harness.ts'
import type { MuxFrame, RpcApi } from '../src/client/context-types.ts'

function mockApi(log: string[]): RpcApi {
  return {
    sessions: {
      prompt: async () => {
        log.push('prompt')
        return { rpcId: 'r1', result: { ok: true as const, value: { accepted: true as const } } }
      },
      cancel: async () => {
        log.push('cancel')
        return { rpcId: 'r2', result: { ok: true as const, value: { accepted: true as const } } }
      },
    },
    events: {
      // 返回一个永不结束的异步流（流本身不在测试里驱动，测试直接调 handleFrame）
      mux: (_payload: unknown, signal: AbortSignal) => ({
        async *[Symbol.asyncIterator]() {
          await new Promise<void>(resolve => {
            if (signal.aborted) resolve()
            else signal.addEventListener('abort', () => resolve(), { once: true })
          })
        },
      }),
    },
  }
}

test('submit：把文本以 queue 模式交给会话', async () => {
  const log: string[] = []
  let payload: unknown = null
  const api = mockApi(log)
  const originalPrompt = api.sessions.prompt
  api.sessions.prompt = async (arg) => {
    payload = arg
    return originalPrompt(arg)
  }
  const bridge = new HarnessVoiceBridge(api)
  await bridge.submit('s1', '今天天气怎么样', { onTurnEnd: () => {} })
  assert.equal(log[0], 'prompt')
  assert.equal((payload as { mode: string }).mode, 'queue')
  assert.equal((payload as { content: Array<{ text: string }> }).content[0]!.text, '今天天气怎么样')
  bridge.dispose()
})

test('旁听 text-delta 与 turn/end', async () => {
  const log: string[] = []
  const bridge = new HarnessVoiceBridge(mockApi(log))
  const deltas: string[] = []
  let ended: { ok: boolean; cancelled?: boolean; error?: string } | null = null
  await bridge.submit('s1', 'hi', {
    onTextDelta: d => deltas.push(d),
    onTurnEnd: r => { ended = r },
  })
  const frames: MuxFrame[] = [
    { type: 'session/event', sessionId: 's1', event: { type: 'turn/start', data: { turn: 't1' } } },
    { type: 'session/event', sessionId: 's1', event: { type: 'assistant/chunk', data: { turn: 't1', chunk: { type: 'text-delta', text: '你好' } } } },
    { type: 'session/event', sessionId: 's1', event: { type: 'assistant/chunk', data: { turn: 't1', chunk: { type: 'text-delta', text: '呀' } } } },
    { type: 'session/event', sessionId: 's1', event: { type: 'turn/end', data: { turn: 't1', reason: { kind: 'completed' } } } },
  ]
  for (const frame of frames) bridge.handleFrame(frame)
  assert.deepEqual(deltas, ['你好', '呀'])
  assert.deepEqual(ended, { ok: true })
  bridge.dispose()
})

test('cancel：调用 sessions.cancel 并回调 cancelled', async () => {
  const log: string[] = []
  const bridge = new HarnessVoiceBridge(mockApi(log))
  let ended: { ok: boolean; cancelled?: boolean } | null = null
  await bridge.submit('s1', 'hi', { onTurnEnd: r => { ended = r } })
  await bridge.cancel()
  assert.ok(log.includes('cancel'))
  assert.equal(ended!.cancelled, true)
  bridge.dispose()
})

test('turn/end reason=aborted 按取消处理', async () => {
  const bridge = new HarnessVoiceBridge(mockApi([]))
  let ended: { ok: boolean; cancelled?: boolean } | null = null
  await bridge.submit('s1', 'hi', { onTurnEnd: r => { ended = r } })
  bridge.handleFrame({ type: 'session/event', sessionId: 's1', event: { type: 'turn/start', data: { turn: 't9' } } })
  bridge.handleFrame({ type: 'session/event', sessionId: 's1', event: { type: 'turn/end', data: { turn: 't9', reason: { kind: 'aborted' } } } })
  assert.equal(ended!.ok, false)
  assert.equal(ended!.cancelled, true)
  bridge.dispose()
})
