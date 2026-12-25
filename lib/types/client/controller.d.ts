import type { RpcApi, VoiceYanControllerLike, VoiceYanSnapshot } from './context-types.ts';
export declare class VoiceYanController implements VoiceYanControllerLike {
    private readonly sessionId;
    private state;
    private prefs;
    private readonly api;
    private readonly bridge;
    private recorder;
    private readonly player;
    private readonly listeners;
    private readonly history;
    private lastHeard;
    private errorText;
    private busyProcessing;
    private tick;
    private snapshot;
    constructor(sessionId: string, api: RpcApi);
    subscribe(listener: () => void): () => void;
    getSnapshot(): VoiceYanSnapshot;
    toggle(): Promise<void>;
    manualInterrupt(): void;
    confirmSend(): void;
    dismissConfirm(): void;
    dispose(): void;
    private startMic;
    private stopMic;
    private loadPrefs;
    private timing;
    private dispatch;
    /** 外放时（manual 模式）播报期间不收音，防止录到自己的声音 */
    private syncMute;
    private runActions;
    private runAction;
    /** 录音 → 编码 WAV → ASR → （误识体检）→ 交给状态机 */
    private processUtterance;
    private emptyDecision;
    /** 提交文本给当前 DSH 会话，并把 assistant 的 text-delta 交给 TTS */
    private submitText;
    private setError;
    private publish;
}
