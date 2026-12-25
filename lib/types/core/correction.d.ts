import type { VoiceYanPrefs } from './settings.ts';
export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export interface CorrectionFix {
    from: string;
    to: string;
    reason?: string;
}
export interface CorrectionUncertain {
    original: string;
    options: string[];
    question: string;
}
export interface CorrectionResult {
    action: 'accept' | 'fix' | 'ask';
    text: string;
    fixes: CorrectionFix[];
    uncertain: CorrectionUncertain[];
}
export interface CorrectionOptions {
    glossary: string[];
    /** 最近几轮对话（纯文本，按时间正序） */
    context?: string[];
}
export declare const CORRECTION_SYSTEM_PROMPT: string;
export declare function buildCorrectionMessages(raw: string, options: CorrectionOptions): ChatMessage[];
/** 从模型输出里抠出第一个平衡的 JSON 对象 */
export declare function extractJsonObject(output: string): string | null;
export declare function parseCorrectionOutput(output: string, rawText: string): CorrectionResult;
export type DecisionReason = 'accept' | 'fixed' | 'ask' | 'sensitive' | 'readback' | 'manual';
export interface SubmissionDecision {
    /** submit=直接交给 Harness；confirm=留在屏上等用户确认/修改 */
    mode: 'submit' | 'confirm';
    reason: DecisionReason;
    /** 最终要提交（或放进输入框）的文本 */
    text: string;
    /** 给用户看的确认提示（confirm 时非空） */
    prompt?: string;
    /** 本次纠错改了什么（submit 时附在消息后面供用户知道） */
    fixes?: CorrectionFix[];
}
export interface DecideArgs {
    rawText: string;
    correction?: CorrectionResult;
    prefs: Pick<VoiceYanPrefs, 'sensitiveDeny' | 'readbackNumbers' | 'autoSend'>;
}
export declare function decideSubmission(args: DecideArgs): SubmissionDecision;
