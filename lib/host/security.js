export class HttpError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = 'HttpError';
    }
}
export function isLoopbackRequest(req) {
    const addr = req.socket.remoteAddress ?? '';
    const isLocal = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
    if (!isLocal)
        return false;
    const host = (req.headers.host ?? '').toLowerCase();
    if (host !== '' && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
        return false;
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin !== '' && origin !== 'null') {
        try {
            const url = new URL(origin);
            if (url.host.toLowerCase() !== host)
                return false;
        }
        catch {
            return false;
        }
    }
    return true;
}
export async function readBody(req, limitBytes) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += buf.length;
        if (total > limitBytes)
            throw new HttpError(413, 'request body too large');
        chunks.push(buf);
    }
    return Buffer.concat(chunks);
}
export async function readJsonBody(req, limitBytes = 64 * 1024) {
    const raw = (await readBody(req, limitBytes)).toString('utf8');
    if (raw.trim() === '')
        return {};
    try {
        return JSON.parse(raw);
    }
    catch {
        throw new HttpError(400, 'invalid JSON body');
    }
}
export function sendJson(res, status, value) {
    const body = JSON.stringify(value);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
}
export function sendBytes(res, status, data, contentType) {
    res.writeHead(status, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Length': String(data.byteLength),
    });
    res.end(data);
}
