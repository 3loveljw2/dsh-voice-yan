/**
 * 极简 DSH 会话桥：把语音转出来的文字作为一条用户消息提交给当前会话，
 * 并旁听 assistant 的 text-delta 与 turn/end（用于边生成边播报 + 知道什么时候播完）。
 */
import type { MuxFrame, RpcApi } from './context-types.ts';
export interface TurnHandlers {
    onTextDelta?: (delta: string) => void;
    onTurnEnd: (result: {
        ok: boolean;
        cancelled?: boolean;
        error?: string;
    }) => void;
}
export declare class HarnessVoiceBridge {
    private readonly api;
    private readonly abort;
    private streamStarted;
    private active;
    constructor(api: RpcApi);
    /** 提交一条语音文本到会话（mode=queue：如果 AI 正忙就排队，不抢断） */
    submit(sessionId: string, text: string, handlers: TurnHandlers): Promise<void>;
    /** 取消当前回合（先 remove 排队项 → 不行再 cancel） */
    cancel(): Promise<void>;
    dispose(): void;
    /** 测试用：直接喂帧 */
    handleFrame(frame: MuxFrame): void;
    private handleEvent;
    private startStream;
}
