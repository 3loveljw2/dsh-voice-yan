/**
 * 阿砚语音 · DSH Client 插件入口
 * 把话筒按钮 / 状态条 / 设置卡挂到 DSH Web GUI 的插槽上。
 */
import { MicButton, SettingsCard, VoiceStatusDock } from './components.tsx'
import type { SlotContext } from './context-types.ts'
import { VoiceYanController } from './controller.ts'

export const name = 'dsh-voice-yan-client'
export const inject = ['slots', 'connection']

export function apply(ctx: SlotContext): void {
  const api = ctx.connection.api
  const controllers = new Map<string, VoiceYanController>()

  const controllerFor = (sessionId: string): VoiceYanController => {
    let controller = controllers.get(sessionId)
    if (controller === undefined) {
      controller = new VoiceYanController(sessionId, api)
      controllers.set(sessionId, controller)
    }
    return controller
  }

  ctx.effect(() => () => {
    controllers.forEach(controller => controller.dispose())
    controllers.clear()
  }, 'dsh-voice-yan: controller lifecycle')

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'voice-yan-mic',
    order: 31,
    inject: (sessionId: string) => ({ controller: controllerFor(sessionId) }),
  }, MicButton)), 'dsh-voice-yan: mic button')

  ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock',
    id: 'voice-yan-status',
    order: 81,
    inject: (sessionId: string) => ({ controller: controllerFor(sessionId) }),
  }, VoiceStatusDock)), 'dsh-voice-yan: status dock')

  ctx.effect(() => ctx.slots.inject('settings.plugin.item', () => ctx.slots.register({
    name: 'settings.plugin.item',
    id: 'voice-yan-settings',
    order: 26,
    inject: () => ({}),
  }, SettingsCard)), 'dsh-voice-yan: settings')
}

export { VoiceYanController } from './controller.ts'
export { HarnessVoiceBridge } from './harness.ts'
export { reduceVoice, initialState } from '../core/state.ts'
