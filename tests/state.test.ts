import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState, reduceVoice, type MachineAction, type MachineEvent, type MachineState } from '../src/core/state.ts'
import type { SubmissionDecision } from '../src/core/correction.ts'

const PREFS = { mergeWindowMs: 1200, draftDwellMs: 1800, echoGateMs: 400 }

function apply(state: MachineState, events: MachineEvent[]): { state: MachineState; actions: MachineAction[] } {
  let current = state
  const actions: MachineAction[] = []
  for (const event of events) {
    const result = reduceVoice(current, event, PREFS)
    current = result.state
    actions.push(...result.actions)
  }
  return { state: current, actions }
}

const submit = (text: string): SubmissionDecision => ({ mode: 'submit', reason: 'accept', text })

test('单句：说完等续说窗口 → 切音频 → 提交', () => {
  let { state } = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
  ])
  assert.equal(state.capture, 'candidate')
  assert.equal(state.deadline, 2200)

  // 窗口没到：不切
  let result = apply(state, [{ type: 'tick', at: 2100 }])
  assert.equal(result.actions.length, 0)

  // 窗口到：切音频
  result = apply(state, [{ type: 'tick', at: 2200 }])
  assert.deepEqual(result.actions, [{ type: 'cut_audio', turnId: 1 }])
  assert.equal(result.state.capture, 'processing')

  // 转写回来 → 提交
  result = apply(result.state, [{ type: 'utterance', at: 3000, decision: submit('今天天气怎么样') }])
  assert.equal(result.actions.length, 1)
  assert.equal(result.actions[0]!.type, 'submit')
  assert.equal((result.actions[0] as { text: string }).text, '今天天气怎么样')
  assert.equal(result.state.ai, 'thinking')
})

test('续说：窗口内再开口 → 同一轮，只切一次音频', () => {
  let { state, actions } = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'vad_start', at: 1500 }, // 续说
    { type: 'vad_end', at: 2500 },
  ])
  assert.equal(state.capture, 'candidate')
  assert.equal(state.deadline, 3700)
  assert.equal(actions.length, 0)

  const result = apply(state, [{ type: 'tick', at: 3700 }])
  assert.equal(result.actions.length, 1)
  assert.equal(result.actions[0]!.type, 'cut_audio')
  assert.equal((result.actions[0] as { turnId: number }).turnId, 1) // 仍然是第一轮
})

test('忙时排队：播报中说的话攒草稿，播完 + 停留窗口再提交', () => {
  let { state } = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: submit('帮我查天气') },
    { type: 'submit_ok', at: 3000 },
    { type: 'ai_speaking', at: 5000 },
    { type: 'vad_start', at: 6000 },
    { type: 'vad_end', at: 6800 },
    { type: 'tick', at: 8000 },
  ])
  // 这句话被转写时 AI 正在播报 → 不提交，进草稿
  let result = apply(state, [{ type: 'utterance', at: 9000, decision: submit('还有顺便下单') }])
  assert.equal(result.actions.length, 0)
  assert.equal(result.state.draft, '还有顺便下单')
  assert.equal(result.state.ai, 'speaking')

  // 播报结束 → 起停留倒计时（+1800）并进入防回声
  result = apply(result.state, [{ type: 'ai_speech_end', at: 9000 }])
  assert.equal(result.state.ai, 'idle')
  assert.equal(result.state.draftDeadline, 10800)
  assert.equal(result.state.echoUntil, 9400)

  // 停留窗口没到：不动
  let tick = apply(result.state, [{ type: 'tick', at: 10700 }])
  assert.equal(tick.actions.length, 0)

  // 到点：提交草稿
  tick = apply(tick.state, [{ type: 'tick', at: 10800 }])
  assert.equal(tick.actions.length, 1)
  assert.equal(tick.actions[0]!.type, 'submit')
  assert.equal((tick.actions[0] as { text: string }).text, '还有顺便下单')
})

test('草稿停留期又开口：倒计时作废，新话与草稿拼一句提交', () => {
  let { state } = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: submit('查天气') },
    { type: 'ai_speaking', at: 5000 },
    { type: 'vad_start', at: 6000 },
    { type: 'vad_end', at: 6800 },
    { type: 'tick', at: 8000 },
    { type: 'utterance', at: 9000, decision: submit('顺便下单') },
    { type: 'ai_speech_end', at: 9000 },
  ])
  assert.equal(state.draftDeadline, 10800)

  // 用户又在停留期说话
  let result = apply(state, [
    { type: 'vad_start', at: 10000 },
    { type: 'vad_end', at: 10500 },
    { type: 'tick', at: 11700 },
  ])
  assert.equal(result.state.draftDeadline, null)
  result = apply(result.state, [{ type: 'utterance', at: 12000, decision: submit('买杯奶茶') }])
  assert.equal(result.actions.length, 1)
  assert.equal((result.actions[0] as { text: string }).text, '顺便下单，买杯奶茶')
})

test('取消口令：AI 在干活时说「取消」→ 取消回合并停播', () => {
  const busy = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: submit('帮我查资料') },
    { type: 'submit_ok', at: 3000 },
  ]).state
  assert.equal(busy.ai, 'thinking')

  const result = apply(busy, [
    { type: 'vad_start', at: 4000 },
    { type: 'vad_end', at: 4500 },
    { type: 'tick', at: 5700 },
    { type: 'utterance', at: 6000, decision: submit('取消') },
  ])
  assert.deepEqual(result.actions.map(a => a.type), ['cut_audio', 'cancel_ai', 'stop_audio'])
  assert.equal(result.state.ai, 'idle')
})

test('敏感词：要屏上确认，说「对」才发', () => {
  const confirm: SubmissionDecision = {
    mode: 'confirm',
    reason: 'sensitive',
    text: '帮我删掉那个文件',
    prompt: '这一步属于「删除」，不自动执行',
  }
  let result = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: confirm },
  ])
  assert.equal(result.state.pendingConfirm?.text, '帮我删掉那个文件')
  assert.ok(result.actions.some(a => a.type === 'confirm'))
  assert.equal(result.state.ai, 'idle') // 没有提交

  // 用户口头确认
  result = apply(result.state, [{ type: 'utterance', at: 3500, decision: submit('对') }])
  assert.equal(result.actions.length, 1)
  assert.equal(result.actions[0]!.type, 'submit')
  assert.equal((result.actions[0] as { text: string }).text, '帮我删掉那个文件')
  assert.equal(result.state.pendingConfirm, null)

  // 屏幕点发送路径
  let viaButton = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: confirm },
    { type: 'confirm_sent', at: 4000 },
  ])
  assert.ok(viaButton.actions.some(a => a.type === 'submit'))
})

test('防回声：播报刚结束 400ms 内开口不算新话', () => {
  let { state } = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'ai_speaking', at: 100 }, // 处于 thinking 时才会进 speaking；先造一个正常回合
  ])
  // 构造：提交后进入 speaking
  const seq = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: submit('讲个故事') },
    { type: 'ai_speaking', at: 4000 },
    { type: 'ai_speech_end', at: 5000 },
  ])
  assert.equal(seq.state.echoUntil, 5400)
  state = seq.state
  const inGate = apply(state, [{ type: 'vad_start', at: 5200 }])
  assert.equal(inGate.state.capture, 'idle') // 被防回声挡住
  const afterGate = apply(inGate.state, [{ type: 'vad_start', at: 5500 }])
  assert.equal(afterGate.state.capture, 'hearing')
})

test('手动打断：播报中按按钮 → 取消 + 停播 + 清草稿', () => {
  const speaking = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'vad_end', at: 1000 },
    { type: 'tick', at: 2200 },
    { type: 'utterance', at: 3000, decision: submit('讲个故事') },
    { type: 'ai_speaking', at: 4000 },
  ]).state
  const result = apply(speaking, [{ type: 'manual_interrupt', at: 5000 }])
  assert.deepEqual(result.actions.map(a => a.type), ['cancel_ai', 'stop_audio'])
  assert.equal(result.state.ai, 'idle')
  assert.equal(result.state.echoUntil, 5400)
})

test('mic_off 清空收音状态', () => {
  const result = apply(initialState(), [
    { type: 'mic_on', at: 0 },
    { type: 'vad_start', at: 100 },
    { type: 'mic_off', at: 500 },
  ])
  assert.equal(result.state.mic, false)
  assert.equal(result.state.capture, 'idle')
})
