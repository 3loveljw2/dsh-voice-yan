/**
 * DSH Web 客户端 API 的结构化类型（不 import 具体包，避免把 DSH 内部类型绑死）
 */
export interface RpcResult<T> {
    rpcId: string;
    result: {
        ok: true;
        value: T;
    } | {
        ok: false;
        error: {
            code: string;
            message: string;
        };
    };
}
export interface RpcApi {
    sessions: {
        prompt(payload: {
            sessionId: string;
            mode: 'queue' | 'steer';
            content: Array<{
                type: 'text';
                text: string;
            }>;
            clientTimeZone?: string;
        }, signal?: AbortSignal): Promise<RpcResult<{
            accepted: true;
        }>>;
        cancel(payload: {
            sessionId: string;
        }, signal?: AbortSignal): Promise<RpcResult<{
            accepted: true;
        }>>;
    };
    events: {
        mux(payload: {
            since?: Record<string, number>;
        }, signal: AbortSignal): AsyncIterable<{
            payload: MuxFrame;
        }>;
    };
}
export type MuxFrame = {
    type: 'session/subscribed';
    sessionId: string;
    lastSeq: number;
} | {
    type: 'session/event';
    sessionId: string;
    event: SessionEvent;
} | {
    type: 'stream/error';
    error: {
        code: string;
        message: string;
    };
};
export interface SessionEvent {
    seq?: number;
    type: string;
    data?: Record<string, unknown>;
}
/** DSH 客户端插槽上下文（只用到 slots 与 connection） */
export interface SlotContext {
    effect(callback: () => void | (() => void), label?: string): void;
    slots: {
        inject(name: string, callback: () => () => void): () => void;
        register(options: {
            name: string;
            id: string;
            order: number;
            inject: (sessionId: string) => Record<string, unknown>;
        }, component: unknown): () => void;
    };
    connection: {
        api: RpcApi;
    };
    voiceYan?: VoiceYanControllerLike;
}
/** 给 components.tsx 用的控制器外观（避免循环依赖） */
export interface VoiceYanControllerLike {
    subscribe(listener: () => void): () => void;
    getSnapshot(): VoiceYanSnapshot;
    toggle(): Promise<void>;
    manualInterrupt(): void;
    confirmSend(): void;
    dismissConfirm(): void;
}
export interface VoiceYanSnapshot {
    micOn: boolean;
    phase: string;
    statusText: string;
    lastHeard: string;
    pendingConfirm: {
        text: string;
        prompt: string;
    } | null;
    error: string | null;
}
