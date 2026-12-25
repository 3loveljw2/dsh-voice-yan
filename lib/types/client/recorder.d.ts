/**
 * 浏览器麦克风采集 + 能量 VAD（零依赖）
 *
 * - 采集 float32 单声道 PCM，按帧（约 85ms）计算 RMS 做 VAD
 * - 语音开始 → onVadStart()；持续静音 silenceMs → onVadEnd()
 * - cut() 把自上次 cut 以来的全部采样拼成 Float32Array 交出去（含停顿，ASR 不在乎）
 * - mute() 用于回声门与「播报期间手动模式不收音」
 */
export interface RecorderCallbacks {
    onVadStart(): void;
    onVadEnd(): void;
    onLevel?(rms: number): void;
    onError(message: string): void;
}
export interface VadConfig {
    threshold: number;
    silenceMs: number;
}
export declare class MicRecorder {
    private readonly callbacks;
    private config;
    private stream;
    private context;
    private source;
    private processor;
    private chunks;
    private totalSamples;
    private speaking;
    private lastVoiceAt;
    private muted;
    private running;
    constructor(callbacks: RecorderCallbacks, config: VadConfig);
    setConfig(config: VadConfig): void;
    get sampleRate(): number;
    get isRunning(): boolean;
    start(): Promise<void>;
    stop(): void;
    /** 回声门 / 播报期间：暂停收音（不采集、不跑 VAD） */
    mute(): void;
    unmute(): void;
    /** 取走自上次 cut 以来的全部采样并清空缓冲 */
    cut(): Float32Array;
    get bufferedMs(): number;
    private pushFrame;
}
