/**
 * Host 端安全栅栏：
 * - 只接受 loopback + 同源请求（DSH Web GUI 跑在本机）
 * - 请求体有大小上限
 */
import type { IncomingMessage } from 'node:http';
export declare class HttpError extends Error {
    readonly status: number;
    constructor(status: number, message: string);
}
export declare function isLoopbackRequest(req: IncomingMessage): boolean;
export declare function readBody(req: IncomingMessage, limitBytes: number): Promise<Buffer>;
export declare function readJsonBody(req: IncomingMessage, limitBytes?: number): Promise<unknown>;
export declare function sendJson(res: {
    writeHead(status: number, headers: Record<string, string>): void;
    end(body?: string | Uint8Array): void;
}, status: number, value: unknown): void;
export declare function sendBytes(res: {
    writeHead(status: number, headers: Record<string, string>): void;
    end(body?: string | Uint8Array): void;
}, status: number, data: Uint8Array, contentType: string): void;
