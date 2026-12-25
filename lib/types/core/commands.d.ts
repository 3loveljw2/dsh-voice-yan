/**
 * 口令与风险词：
 * - 取消口令：用户明确说「停 / 取消 / 算了」才中止正在跑的回合
 * - 敏感词：命中后不自动提交，只把文字留在屏幕输入框等人工确认
 * - 关键信息：含数字/日期/剂量/金额/单号时先复述确认再执行
 */
/** 归一化：去掉所有标点空白，转小写 */
export declare function normalizePhrase(text: string): string;
/** 只有整句就是取消口令时才算（避免「取消明天的闹钟」被误判） */
export declare function isCancelPhrase(text: string): boolean;
export declare function cancelPhraseList(): string[];
/** 屏幕有待确认项时，用户说的「对 / 确认 / 发吧」算同意 */
export declare function isAffirmPhrase(text: string): boolean;
/** 返回命中的高风险类别标签 */
export declare function sensitiveHits(text: string): string[];
/** 找出需要复述确认的关键信息片段（日期/时刻/金额/剂量/长编号/百分比） */
export declare function findCriticalTokens(text: string): string[];
