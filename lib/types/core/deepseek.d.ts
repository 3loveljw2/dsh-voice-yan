/**
 * DeepSeek 原生语音/文本接口客户端（零第三方依赖，用全局 fetch / FormData / Blob）
 *
 * - ASR : POST {base}/v1/tools/asr    （multipart，整段音频；≤120s、≤8MiB；返回 text + duration_ms，无置信度）
 * - TTS : POST {base}/v1/tools/tts    （JSON，流式返回音频；汉字按 2 字符计费，单次 ≤10000 计费字符）
 * - 体检: POST {base}/chat/completions （model=deepseek-flash，response_format=json_object）
 *
 * 注：DeepSeek 目前没有 OpenAI /v1/audio/* 形状的接口，所以别的插件的「OpenAI 兼容端点」配置项在这里不适用。
 */
import type { ChatMessage } from './correction.ts';
export declare class DeepSeekError extends Error {
    readonly status: number;
    constructor(status: number, message: string);
}
export interface DeepSeekOptions {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
}
export interface AsrResult {
    text: string;
    durationMs: number;
    requestId?: string;
}
export interface TtsOptions {
    voice?: 'stella' | 'tide';
    format?: 'wav' | 'pcm';
}
/** TTS 计费口径：汉字 2 字符，其余 1 字符；单次上限 10000 */
export declare function billingChars(text: string): number;
/** 按计费字符把长文本切成不超过 maxChars 的片段（在句号处断） */
export declare function splitForTts(text: string, maxChars?: number): string[];
export declare class DeepSeekClient {
    private readonly apiKey;
    private readonly baseUrl;
    private readonly fetchImpl;
    constructor(apiKey: string, options?: DeepSeekOptions);
    private headers;
    private fail;
    /** 整段音频转写（WAV 16-bit PCM 或 Ogg Opus） */
    asr(audio: Uint8Array, filename?: string): Promise<AsrResult>;
    /** 文本 → 语音（返回 wav 字节） */
    tts(text: string, options?: TtsOptions): Promise<Uint8Array>;
    /** 误识体检用的轻量推理（deepseek-flash 非思考模式，JSON 输出） */
    check(messages: ChatMessage[], model?: string): Promise<string>;
}
