/**
 * 浏览器 → DSH Host 的 HTTP 封装（同源相对路径，Key 不出 Host）
 */
import type { CorrectionResult, SubmissionDecision } from '../core/correction.ts';
import type { VoiceYanPrefs } from '../core/settings.ts';
export interface CheckApiResult extends CorrectionResult {
    decision: SubmissionDecision;
}
export declare class VoiceYanHostApi {
    status(): Promise<{
        ok: boolean;
        hasKey: boolean;
        prefs: VoiceYanPrefs;
    }>;
    getPrefs(): Promise<VoiceYanPrefs>;
    savePrefs(patch: Partial<VoiceYanPrefs>): Promise<VoiceYanPrefs>;
    /** 传 16k 16bit 单声道 WAV 原始字节 */
    asr(wav: Uint8Array): Promise<{
        text: string;
        durationMs: number;
    }>;
    check(text: string, context: string[]): Promise<CheckApiResult>;
    tts(text: string): Promise<Uint8Array>;
    setVoiceContext(sessionId: string, active: boolean): Promise<void>;
}
