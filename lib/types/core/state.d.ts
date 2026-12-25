import type { SubmissionDecision } from './correction.ts';
export type Capture = 'idle' | 'hearing' | 'candidate' | 'processing';
export type Ai = 'idle' | 'thinking' | 'speaking';
export interface PendingConfirm {
    text: string;
    reason: string;
    prompt: string;
}
export interface MachineState {
    mic: boolean;
    capture: Capture;
    ai: Ai;
    /** AI 回合已结束但 TTS 还在播 */
    turnEnded: boolean;
    /** candidate 阶段到点时间 */
    deadline: number | null;
    /** 忙时攒的草稿 */
    draft: string;
    /** 草稿提交到点时间 */
    draftDeadline: number | null;
    echoUntil: number;
    seq: number;
    current: number | null;
    pendingConfirm: PendingConfirm | null;
}
export declare function initialState(): MachineState;
export type MachineEvent = {
    type: 'mic_on';
    at: number;
} | {
    type: 'mic_off';
    at: number;
} | {
    type: 'vad_start';
    at: number;
} | {
    type: 'vad_end';
    at: number;
} | {
    type: 'force_cut';
    at: number;
} | {
    type: 'tick';
    at: number;
} | {
    type: 'utterance';
    at: number;
    decision: SubmissionDecision;
} | {
    type: 'submit_ok';
    at: number;
} | {
    type: 'ai_speaking';
    at: number;
} | {
    type: 'ai_speech_end';
    at: number;
} | {
    type: 'ai_turn_end';
    at: number;
} | {
    type: 'manual_interrupt';
    at: number;
} | {
    type: 'confirm_sent';
    at: number;
} | {
    type: 'confirm_dismissed';
    at: number;
};
export type MachineAction = {
    type: 'cut_audio';
    turnId: number;
} | {
    type: 'submit';
    turnId: number;
    text: string;
    reason: string;
    fixes?: unknown;
} | {
    type: 'confirm';
    turnId: number;
    text: string;
    prompt: string;
    reason: string;
} | {
    type: 'cancel_ai';
} | {
    type: 'stop_audio';
} | {
    type: 'notify';
    message: string;
};
export interface TimingPrefs {
    mergeWindowMs: number;
    draftDwellMs: number;
    echoGateMs: number;
}
export interface ReduceResult {
    state: MachineState;
    actions: MachineAction[];
}
/** 忙或播完后正在等草稿时，都算「不空闲」 */
export declare function isBusy(state: MachineState): boolean;
export declare function reduceVoice(state: MachineState, event: MachineEvent, prefs: TimingPrefs): ReduceResult;
