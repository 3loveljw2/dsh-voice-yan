/**
 * TTS 播放队列：按句切、顺序播、可整队停掉
 *  - 每句单独请求 Host /dsh-voice-yan/tts（DeepSeek TTS 返回 wav）
 *  - decodeAudioData → AudioBufferSourceNode.start()
 *  - stop() 清空队列 + 打断当前句（epoch 递增，迟到的响应直接丢弃）
 */
import type { VoiceYanHostApi } from './host-api.ts';
export interface PlayerCallbacks {
    onSpeakingStart(): void;
    /** 队列彻底播完（onIdle） */
    onIdle(): void;
    onError(message: string): void;
}
export declare class TtsPlayer {
    private readonly api;
    private readonly callbacks;
    private context;
    private textQueue;
    private source;
    private epoch;
    private busy;
    private currentText;
    constructor(api: VoiceYanHostApi, callbacks: PlayerCallbacks);
    /** 喂一段模型输出（可能不是完整句子）：到句子边界才入队 */
    feedDelta(delta: string): void;
    /** 回合结束时把剩下的半句也播掉 */
    flush(): void;
    enqueue(text: string): void;
    stop(): void;
    dispose(): void;
    private ctx;
    private pump;
}
