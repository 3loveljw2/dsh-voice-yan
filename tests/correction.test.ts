import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCorrectionMessages,
  decideSubmission,
  extractJsonObject,
  parseCorrectionOutput,
  type CorrectionResult,
} from '../src/core/correction.ts'
import { findCriticalTokens, isAffirmPhrase, isCancelPhrase, sensitiveHits } from '../src/core/commands.ts'

const PREFS = { sensitiveDeny: true, readbackNumbers: true, autoSend: true }

test('口令：只有整句是取消词才算', () => {
  assert.equal(isCancelPhrase('取消'), true)
  assert.equal(isCancelPhrase('算了。'), true)
  assert.equal(isCancelPhrase('停一下'), true)
  assert.equal(isCancelPhrase('取消明天的闹钟'), false)
  assert.equal(isCancelPhrase('帮我买杯茶'), false)
})

test('认同词', () => {
  assert.equal(isAffirmPhrase('对'), true)
  assert.equal(isAffirmPhrase('确认'), true)
  assert.equal(isAffirmPhrase('对的呀'), true)
  assert.equal(isAffirmPhrase('对了一半'), false)
})

test('敏感词命中', () => {
  assert.deepEqual(sensitiveHits('帮我转账五百块'), ['转账'])
  assert.ok(sensitiveHits('帮我发邮件给老师').includes('发送'))
  assert.deepEqual(sensitiveHits('今天天气怎么样'), [])
})

test('关键信息提取', () => {
  const tokens = findCriticalTokens('12月22日复查，异维A酸0.5mg，挂号费500元，单号123456789')
  assert.ok(tokens.includes('12月22日'))
  assert.ok(tokens.includes('0.5mg'))
  assert.ok(tokens.includes('500元'))
  assert.ok(tokens.includes('123456789'))
  assert.deepEqual(findCriticalTokens('今天天气怎么样'), [])
})

test('体检 JSON 解析：正常 fix', () => {
  const raw = '我用的阿言语音'
  const out = JSON.stringify({
    action: 'fix',
    text: '我用的阿砚语音',
    fixes: [{ from: '阿言', to: '阿砚', reason: '热词表' }],
    uncertain: [],
  })
  const parsed = parseCorrectionOutput(out, raw)
  assert.equal(parsed.action, 'fix')
  assert.equal(parsed.text, '我用的阿砚语音')
  assert.equal(parsed.fixes.length, 1)
})

test('体检 JSON 解析：代码块包裹也能抠出来', () => {
  const body = '```json\n{"action":"accept","text":"今天天气怎么样","fixes":[],"uncertain":[]}\n```'
  const parsed = parseCorrectionOutput(body, '今天天气怎么样')
  assert.equal(parsed.action, 'accept')
})

test('体检 JSON 解析：模型乱改数字 → 强制改成 ask（退回原文）', () => {
  const raw = '我10点吃药'
  const out = JSON.stringify({ action: 'fix', text: '我11点吃药', fixes: [{ from: '10', to: '11' }], uncertain: [] })
  const parsed = parseCorrectionOutput(out, raw)
  assert.equal(parsed.action, 'ask')
  assert.equal(parsed.text, raw)
  assert.ok(parsed.uncertain.length > 0)
})

test('体检 JSON 解析：非 JSON 输出 → accept 原文', () => {
  const parsed = parseCorrectionOutput('好的，我帮你查一下天气', '帮我查一下天气')
  assert.equal(parsed.action, 'accept')
  assert.equal(parsed.text, '帮我查一下天气')
})

test('体检提示词带热词表与上下文', () => {
  const messages = buildCorrectionMessages('阿言', { glossary: ['阿砚', 'DSH'], context: ['用户：在吗'] })
  assert.equal(messages.length, 2)
  assert.ok(messages[1]!.content.includes('阿砚、DSH'))
  assert.ok(messages[1]!.content.includes('用户：在吗'))
})

test('决策：敏感词 → confirm', () => {
  const decision = decideSubmission({ rawText: '帮我转账五百', prefs: PREFS })
  assert.equal(decision.mode, 'confirm')
  assert.equal(decision.reason, 'sensitive')
})

test('决策：含数字 → 复述确认', () => {
  const decision = decideSubmission({ rawText: '明天12点提醒我吃药', prefs: PREFS })
  assert.equal(decision.mode, 'confirm')
  assert.equal(decision.reason, 'readback')
  assert.ok(decision.prompt?.includes('12点'))
})

test('决策：体检 ask → confirm 并带上问题', () => {
  const correction: CorrectionResult = {
    action: 'ask',
    text: '我在说林什么',
    fixes: [],
    uncertain: [{ original: '林什么', options: ['林嘉雯', '林俊涛'], question: '你说的是林什么？' }],
  }
  const decision = decideSubmission({ rawText: '我在说林什么', correction, prefs: PREFS })
  assert.equal(decision.mode, 'confirm')
  assert.equal(decision.reason, 'ask')
  assert.ok(decision.prompt?.includes('林嘉雯'))
})

test('决策：体检 fix 后直接提交并带 fixes', () => {
  const correction: CorrectionResult = {
    action: 'fix',
    text: '打开DSH',
    fixes: [{ from: '低斯爱曲', to: 'DSH', reason: '热词表' }],
    uncertain: [],
  }
  const decision = decideSubmission({ rawText: '打开低斯爱曲', correction, prefs: PREFS })
  assert.equal(decision.mode, 'submit')
  assert.equal(decision.reason, 'fixed')
  assert.equal(decision.text, '打开DSH')
  assert.equal(decision.fixes?.length, 1)
})

test('决策：关闭自动发送 → confirm manual', () => {
  const decision = decideSubmission({ rawText: '讲个笑话', prefs: { ...PREFS, autoSend: false } })
  assert.equal(decision.mode, 'confirm')
  assert.equal(decision.reason, 'manual')
})

test('extractJsonObject 能处理嵌套对象', () => {
  const s = 'xx {"a":{"b":1},"c":"}"} yy'
  assert.equal(extractJsonObject(s), '{"a":{"b":1},"c":"}"}')
})
