import type { SlotContext } from './context-types.ts';
export declare const name = "dsh-voice-yan-client";
export declare const inject: string[];
export declare function apply(ctx: SlotContext): void;
export { VoiceYanController } from './controller.ts';
export { HarnessVoiceBridge } from './harness.ts';
export { reduceVoice, initialState } from '../core/state.ts';
