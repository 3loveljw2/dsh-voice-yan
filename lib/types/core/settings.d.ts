/**
 * 阿砚语音 · 设置与默认参数
 *
 * 所有时间参数单位均为毫秒。默认值来自「Codex dot 迁移 DeepSeek」方案定稿：
 * - vadSilenceMs 700：静音多久算「这句说完了」（本地 VAD 判定）
 * - mergeWindowMs 1200：说完后再等多久看会不会续说（续说窗口，续说并入同一轮）
 * - draftDwellMs 1800：AI 播报结束后，草稿再停多久没新话才提交
 * - echoGateMs 400：播报结束后的防回声静默窗（麦克风不收音）
 */
export interface VoiceYanPrefs {
    /** TTS 音色：stella 海星（女）/ tide 暗潮（男） */
    ttsVoice: 'stella' | 'tide';
    /** 本地 VAD 的 RMS 阈值（0–1，float 采样幅值归一化后） */
    vadThreshold: number;
    /** 静音多久判定一句结束 */
    vadSilenceMs: number;
    /** 续说窗口：说完后继续说话并入同一轮 */
    mergeWindowMs: number;
    /** 草稿停留窗口：AI 播完后等多久再提交 */
    draftDwellMs: number;
    /** 播报结束后的防回声静默 */
    echoGateMs: number;
    /** 播报时如何打断：manual=按住按钮才打断（外放安全）；auto=开口即打断（需回声消除） */
    bargeMode: 'manual' | 'auto';
    /** 是否启用误识体检（ASR 原文先过一遍 deepseek-flash） */
    correctionEnabled: boolean;
    /** 含数字/日期/剂量等关键信息时是否先复述确认 */
    readbackNumbers: boolean;
    /** 命中高风险词（转账/删除/发布/发邮件…）时不自动提交，留屏上确认 */
    sensitiveDeny: boolean;
    /** 空闲时是否自动提交（关闭后只把文字写进草稿/输入框） */
    autoSend: boolean;
    /** 自定义热词（纠错词表里的专名） */
    glossary: string[];
    /** 误识体检时附带最近几轮对话作上下文 */
    contextTurns: number;
    /** 单段录音上限（毫秒），超过强制截断提交；DeepSeek ASR 上限 120 秒 */
    maxUtteranceMs: number;
    /** 语音回合的系统提示词里是否要求「首段先说 1-2 句口语结论」 */
    voiceOutputContract: boolean;
}
export declare const DEFAULT_PREFS: VoiceYanPrefs;
export declare function normalizePrefs(input: Partial<VoiceYanPrefs> | undefined): VoiceYanPrefs;
