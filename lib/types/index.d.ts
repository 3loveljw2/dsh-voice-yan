/**
 * 阿砚语音 · DSH Host 插件入口
 *
 * 注册的东西：
 *  - HTTP 路由（loopback + 同源栅栏）：
 *      GET  /dsh-voice-yan/status     状态（key 是否配好、当前偏好）
 *      GET  /dsh-voice-yan/prefs      读偏好
 *      PUT  /dsh-voice-yan/prefs      改偏好
 *      POST /dsh-voice-yan/asr        音频二进制 → { text, durationMs }（DeepSeek ASR）
 *      POST /dsh-voice-yan/check      { text, context? } → 误识体检 + 提交决策
 *      POST /dsh-voice-yan/tts        { text } → audio/wav（DeepSeek TTS）
 *      PUT  /dsh-voice-yan/context    { sessionId, active } 语音中标记（让模型遵守语音输出契约）
 *  - settings 命名空间 `dsh-voice-yan`
 *  - systemPrompt 上下文：语音回合的「先 1–2 句口语结论」输出契约
 *
 * 凭据：从 DSH credentials 读 DEEPSEEK_API_KEY（浏览器永远拿不到 Key）
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
export declare const name = "dsh-voice-yan";
export declare const inject: string[];
export declare const VOICE_OUTPUT_CONTEXT: string;
interface CredentialService {
    resolve(ref: unknown): Promise<{
        value: string;
        source: string;
    } | undefined>;
}
interface WebServerService {
    register(route: {
        kind: 'exact';
        path: string;
        handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
    }): () => void;
}
interface SettingsScope<T> {
    get(): T;
    update(patch: object): Promise<void>;
}
interface SettingsService {
    register<T>(ns: string, schema: unknown, options?: object): SettingsScope<T>;
}
interface SystemPromptService {
    context(input: {
        name: string;
        order: number;
        text: string | ((context: {
            agent?: {
                id: string;
            };
        }) => string);
    }): () => void;
}
interface HostContext {
    credentials: CredentialService;
    webServer: WebServerService;
    systemPrompt: SystemPromptService;
    get(name: 'settings'): SettingsService | undefined;
    effect(callback: () => void | (() => void), label?: string): void;
    logger: {
        info(message: string, ...args: unknown[]): void;
        warn(message: string, ...args: unknown[]): void;
    };
}
export interface HostDependencies {
    /** 测试注入：绕过 DSH credentials */
    getApiKey?: () => Promise<string | undefined>;
    fetchImpl?: typeof fetch;
}
export declare function apply(ctx: HostContext, config?: HostDependencies): void;
export { isLoopbackRequest } from './host/security.ts';
export { normalizePrefs, DEFAULT_PREFS } from './core/settings.ts';
export { initialState, reduceVoice } from './core/state.ts';
export { decideSubmission, parseCorrectionOutput, buildCorrectionMessages } from './core/correction.ts';
