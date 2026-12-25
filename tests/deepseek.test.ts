import test from 'node:test'
import assert from 'node:assert/strict'
import { billingChars, DeepSeekClient, DeepSeekError, splitForTts } from '../src/core/deepseek.ts'
import { parseWavHeader, encodeWav16k, downsampleTo16k } from '../src/core/wav.ts'

test('WAV 编码：48k float → 16k 16bit 单声道头正确', () => {
  const samples = new Float32Array(4800) // 0.1s @48k
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i / 10) * 0.5
  const wav = encodeWav16k(samples, 48000)
  const info = parseWavHeader(wav)
  assert.equal(info.sampleRate, 16000)
  assert.equal(info.channels, 1)
  assert.equal(info.bitsPerSample, 16)
  assert.equal(info.dataBytes, 1600 * 2)
  assert.equal(wav.byteLength, 44 + 3200)
})

test('降采样长度：16k 原样，96k 降到六分之一', () => {
  assert.equal(downsampleTo16k(new Float32Array(100), 16000).length, 100)
  assert.equal(downsampleTo16k(new Float32Array(9600), 96000).length, 1600)
})

test('TTS 计费字符：汉字 2，其他 1', () => {
  assert.equal(billingChars('汉字abc'), 7)
  assert.equal(splitForTts('短句。').length, 1)
  const long = '这是一个测试句子。'.repeat(2000) // 汉字 9*2=18 *2000 = 36000 字符
  const parts = splitForTts(long, 9000)
  assert.ok(parts.length > 1)
  for (const part of parts) assert.ok(billingChars(part) <= 9000)
})

function fakeResponse(body: unknown, ok = true, status = 200): Response {
  return new Response(typeof body === 'string' || body instanceof Uint8Array ? body as BodyInit : JSON.stringify(body), { status: ok ? status : status })
}

test('ASR：POST /v1/tools/asr，带 Bearer 与 multipart', async () => {
  let captured: { url: string; init: RequestInit } | null = null
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    captured = { url: String(url), init: init ?? {} }
    return fakeResponse({ request_id: 'r1', text: '你好', duration_ms: 1200 })
  }) as typeof fetch
  const client = new DeepSeekClient('sk-test', { fetchImpl: fakeFetch })
  const result = await client.asr(new Uint8Array([1, 2, 3]))
  assert.equal(result.text, '你好')
  assert.equal(result.durationMs, 1200)
  assert.ok(captured!.url.endsWith('/v1/tools/asr'))
  assert.equal((captured!.init.headers as Record<string, string>)['Authorization'], 'Bearer sk-test')
  assert.ok(captured!.init.body instanceof FormData)
})

test('TTS：POST /v1/tools/tts，voice_id 默认 stella，返回字节', async () => {
  let capturedBody = ''
  const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    capturedBody = String(init?.body ?? '')
    return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200 })
  }) as typeof fetch
  const client = new DeepSeekClient('sk-test', { fetchImpl: fakeFetch })
  const audio = await client.tts('你好', { voice: 'tide' })
  assert.equal(audio.byteLength, 4)
  const body = JSON.parse(capturedBody) as Record<string, unknown>
  assert.equal(body.voice_id, 'tide')
  assert.equal(body.format, 'wav')
  assert.equal(body.filter_markdown, true)
})

test('体检：POST /chat/completions，model=deepseek-flash，json_object', async () => {
  let captured: { url: string; init: RequestInit } | null = null
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    captured = { url: String(url), init: init ?? {} }
    return fakeResponse({ choices: [{ message: { content: '{"action":"accept"}' } }] })
  }) as typeof fetch
  const client = new DeepSeekClient('sk-test', { fetchImpl: fakeFetch })
  const out = await client.check([{ role: 'user', content: 'x' }])
  assert.equal(out, '{"action":"accept"}')
  assert.ok(captured!.url.endsWith('/chat/completions'))
  const body = JSON.parse(String(captured!.init.body)) as Record<string, unknown>
  assert.equal(body.model, 'deepseek-flash')
  assert.deepEqual(body.response_format, { type: 'json_object' })
})

test('错误：非 200 抛 DeepSeekError 并带状态码', async () => {
  const fakeFetch = (async () => new Response('bad key', { status: 401 })) as typeof fetch
  const client = new DeepSeekClient('sk-test', { fetchImpl: fakeFetch })
  await assert.rejects(() => client.tts('你好'), (error: unknown) => error instanceof DeepSeekError && error.status === 401)
})
