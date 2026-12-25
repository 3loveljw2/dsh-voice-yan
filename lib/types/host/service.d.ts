/**
 * 阿砚语音 · Host 侧服务层
 * 把 DeepSeekClient 与纠错/决策逻辑拼在一起，供 HTTP 路由和测试调用。
 */
import { type CorrectionResult, type SubmissionDecision } from '../core/correction.ts';
import { DeepSeekClient, type AsrResult } from '../core/deepseek.ts';
import type { VoiceYanPrefs } from '../core/settings.ts';
export interface VoiceYanServiceDeps {
    getApiKey: () => Promise<string | undefined>;
    getPrefs: () => VoiceYanPrefs;
    clientFor?: (apiKey: string) => DeepSeekClient;
}
export interface CheckResponse extends CorrectionResult {
    decision: SubmissionDecision;
}
export declare class VoiceYanService {
    private readonly deps;
    private cachedClient;
    private cachedKey;
    constructor(deps: VoiceYanServiceDeps);
    private client;
    hasKey(): Promise<boolean>;
    asr(audio: Uint8Array): Promise<AsrResult>;
    tts(text: string): Promise<Uint8Array>;
    /**
     * 误识体检 + 提交决策。
     * 体检失败（网络/超时/解析失败）一律降级：不改原文，走正常决策，不阻塞语音链路。
     */
    check(text: string, context?: string[], signal?: AbortSignal): Promise<CheckResponse>;
}
