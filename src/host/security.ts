/**
 * Host 端安全栅栏：
 * - 只接受 loopback + 同源请求（DSH Web GUI 跑在本机）
 * - 请求体有大小上限
 */
import type { IncomingMessage } from 'node:http'

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'HttpError'
  }
}

export function isLoopbackRequest(req: IncomingMessage): boolean {
  const addr = req.socket.remoteAddress ?? ''
  const isLocal = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1'
  if (!isLocal) return false
  const host = (req.headers.host ?? '').toLowerCase()
  if (host !== '' && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin !== '' && origin !== 'null') {
    try {
      const url = new URL(origin)
      if (url.host.toLowerCase() !== host) return false
    } catch {
      return false
    }
  }
  return true
}

export async function readBody(req: IncomingMessage, limitBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)
    total += buf.length
    if (total > limitBytes) throw new HttpError(413, 'request body too large')
    chunks.push(buf)
  }
  return Buffer.concat(chunks)
}

export async function readJsonBody(req: IncomingMessage, limitBytes = 64 * 1024): Promise<unknown> {
  const raw = (await readBody(req, limitBytes)).toString('utf8')
  if (raw.trim() === '') return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'invalid JSON body')
  }
}

export function sendJson(res: { writeHead(status: number, headers: Record<string, string>): void; end(body?: string | Uint8Array): void }, status: number, value: unknown): void {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

export function sendBytes(res: { writeHead(status: number, headers: Record<string, string>): void; end(body?: string | Uint8Array): void }, status: number, data: Uint8Array, contentType: string): void {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(data.byteLength),
  })
  res.end(data)
}
