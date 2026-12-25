import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PREFS } from '../src/core/settings.ts'
import type { DeepSeekClient } from '../src/core/deepseek.ts'
import { VoiceYanService } from '../src/host/service.ts'

function fakeClient(overrides: Partial<Record<'check' | 'asr' | 'tts', unknown>>): DeepSeekClient {
  return {
    check: async () => '',
    asr: async () => ({ text: '', durationMs: 0 }),
    tts: async () => new Uint8Array(),
    ...overrides,
  } as unknown as DeepSeekClient
}

test('check 正常路径：体检 fix → decision submit', async () => {
  const client = fakeClient({
    check: async () => JSON.stringify({
      action: 'fix',
      text: '打开DSH',
      fixes: [{ from: '低斯爱曲', to: 'DSH', reason: '热词表' }],
      uncertain: [],
    }),
  })
  const service = new VoiceYanService({
    getApiKey: async () => 'sk-test',
    getPrefs: () => ({ ...DEFAULT_PREFS, glossary: ['DSH'] }),
    clientFor: () => client,
  })
  const result = await service.check('打开低斯爱曲')
  assert.equal(result.action, 'fix')
  assert.equal(result.decision.mode, 'submit')
  assert.equal(result.decision.text, '打开DSH')
})

test('check 体检客户端抛错 → 降级：不改原文，正常决策', async () => {
  const client = fakeClient({ check: async () => { throw new Error('network down') } })
  const service = new VoiceYanService({
    getApiKey: async () => 'sk-test',
    getPrefs: () => ({ ...DEFAULT_PREFS }),
    clientFor: () => client,
  })
  const result = await service.check('今天天气怎么样')
  assert.equal(result.action, 'accept')
  assert.equal(result.decision.mode, 'submit')
  assert.equal(result.decision.text, '今天天气怎么样')
})

test('check 关闭体检 → 不调用模型', async () => {
  let called = false
  const client = fakeClient({ check: async () => { called = true; return '' } })
  const service = new VoiceYanService({
    getApiKey: async () => 'sk-test',
    getPrefs: () => ({ ...DEFAULT_PREFS, correctionEnabled: false }),
    clientFor: () => client,
  })
  const result = await service.check('帮我转账')
  assert.equal(called, false)
  assert.equal(result.decision.mode, 'confirm')
  assert.equal(result.decision.reason, 'sensitive')
})

test('check 命中数字 → 复述确认', async () => {
  const client = fakeClient({ check: async () => '{"action":"accept","text":"明天12点提醒我","fixes":[],"uncertain":[]}' })
  const service = new VoiceYanService({
    getApiKey: async () => 'sk-test',
    getPrefs: () => ({ ...DEFAULT_PREFS }),
    clientFor: () => client,
  })
  const result = await service.check('明天12点提醒我')
  assert.equal(result.decision.mode, 'confirm')
  assert.equal(result.decision.reason, 'readback')
})

test('无 key：asr 抛错、hasKey=false', async () => {
  const service = new VoiceYanService({
    getApiKey: async () => undefined,
    getPrefs: () => ({ ...DEFAULT_PREFS }),
  })
  assert.equal(await service.hasKey(), false)
  await assert.rejects(() => service.asr(new Uint8Array([1])))
})

test('tts 把 prefs.ttsVoice 传下去', async () => {
  let voice = ''
  const client = fakeClient({
    tts: async (_text: string, options?: { voice?: string }) => {
      voice = options?.voice ?? ''
      return new Uint8Array([1, 2])
    },
  })
  const service = new VoiceYanService({
    getApiKey: async () => 'sk-test',
    getPrefs: () => ({ ...DEFAULT_PREFS, ttsVoice: 'tide' }),
    clientFor: () => client,
  })
  const audio = await service.tts('你好')
  assert.equal(voice, 'tide')
  assert.equal(audio.byteLength, 2)
})
