/**
 * 阿砚语音 · 三个 UI 小件（挂进 DSH 客户端的插槽）
 *  - MicButton        : 输入框右侧的话筒按钮
 *  - VoiceStatusDock  : 输入框下方的状态条 + 待确认卡片
 *  - SettingsCard     : 插件设置卡
 */
import { useEffect, useState } from 'react'
import type { VoiceYanControllerLike, VoiceYanSnapshot } from './context-types.ts'
import type { VoiceYanPrefs } from '../core/settings.ts'

function useSnapshot(controller: VoiceYanControllerLike): VoiceYanSnapshot {
  const [snap, setSnap] = useState<VoiceYanSnapshot>(controller.getSnapshot())
  useEffect(() => controller.subscribe(() => setSnap(controller.getSnapshot())), [controller])
  return snap
}

export function MicButton({ controller }: { controller: VoiceYanControllerLike }) {
  const snap = useSnapshot(controller)
  const speaking = snap.phase.startsWith('speaking/')
  const label = !snap.micOn ? '开始语音' : speaking ? '打断' : '关闭语音'
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => {
        if (speaking) controller.manualInterrupt()
        else void controller.toggle()
      }}
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        border: '1px solid ' + (snap.micOn ? '#1B5E5A' : '#c8cdd2'),
        background: snap.micOn ? (speaking ? '#1B5E5A' : '#D5E0D8') : 'transparent',
        color: snap.micOn && speaking ? '#fff' : '#1F302C',
        cursor: 'pointer',
        fontSize: 12,
      }}
    >
      {snap.micOn ? (speaking ? '停' : '听') : '话'}
    </button>
  )
}

export function VoiceStatusDock({ controller }: { controller: VoiceYanControllerLike }) {
  const snap = useSnapshot(controller)
  if (!snap.micOn && snap.error === null && snap.pendingConfirm === null) return null
  return (
    <div style={{ fontSize: 12, lineHeight: 1.6, color: '#4E6059', padding: '2px 6px' }}>
      <div>{snap.statusText}{snap.error !== null ? ` · ⚠ ${snap.error}` : ''}</div>
      {snap.lastHeard !== '' ? <div style={{ opacity: 0.75 }}>听到：{snap.lastHeard}</div> : null}
      {snap.pendingConfirm !== null ? (
        <div style={{ marginTop: 4, padding: '6px 8px', background: '#F4F0E6', borderRadius: 6 }}>
          <div>{snap.pendingConfirm.prompt}</div>
          <div style={{ marginTop: 4, fontWeight: 600 }}>{snap.pendingConfirm.text}</div>
          <div style={{ marginTop: 6, display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => controller.confirmSend()}>发送</button>
            <button type="button" onClick={() => controller.dismissConfirm()}>不用了</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

const FIELD_STYLE = { width: '100%', padding: '4px 6px', marginBottom: 6, border: '1px solid #c8cdd2', borderRadius: 4 } as const

export function SettingsCard() {
  const [prefs, setPrefs] = useState<VoiceYanPrefs | null>(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetch('/dsh-voice-yan/prefs')
      .then(r => r.json())
      .then((value: VoiceYanPrefs) => setPrefs(value))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  if (prefs === null) {
    return <div style={{ fontSize: 12, color: '#888' }}>{error ?? '加载中…'}</div>
  }

  const update = <K extends keyof VoiceYanPrefs>(key: K, value: VoiceYanPrefs[K]): void => {
    setPrefs({ ...prefs, [key]: value })
    setSaved(false)
  }
  const updateNumber = (key: keyof VoiceYanPrefs, raw: string): void => {
    const num = Number(raw)
    if (Number.isFinite(num)) update(key as never, num as never)
  }

  const save = async (): Promise<void> => {
    try {
      const response = await fetch('/dsh-voice-yan/prefs', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(prefs),
      })
      if (!response.ok) throw new Error(await response.text())
      setPrefs(await response.json() as VoiceYanPrefs)
      setSaved(true)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div style={{ fontSize: 12, maxWidth: 520 }}>
      <h4 style={{ margin: '0 0 8px' }}>阿砚语音</h4>

      <label>TTS 音色</label>
      <select style={FIELD_STYLE} value={prefs.ttsVoice} onChange={e => update('ttsVoice', e.target.value as 'stella' | 'tide')}>
        <option value="stella">stella 海星（女）</option>
        <option value="tide">tide 暗潮（男）</option>
      </select>

      <label>播报时打断方式</label>
      <select style={FIELD_STYLE} value={prefs.bargeMode} onChange={e => update('bargeMode', e.target.value as 'manual' | 'auto')}>
        <option value="manual">manual：按住话筒才打断（外放安全，推荐）</option>
        <option value="auto">auto：开口即打断（需耳机或回声消除）</option>
      </select>

      <label>静音判定（毫秒，说完多久算一句）</label>
      <input style={FIELD_STYLE} type="number" value={prefs.vadSilenceMs} onChange={e => updateNumber('vadSilenceMs', e.target.value)} />

      <label>续说窗口（毫秒，说完后继续说话并入同轮）</label>
      <input style={FIELD_STYLE} type="number" value={prefs.mergeWindowMs} onChange={e => updateNumber('mergeWindowMs', e.target.value)} />

      <label>草稿停留（毫秒，AI 播完后等多久再提交你的话）</label>
      <input style={FIELD_STYLE} type="number" value={prefs.draftDwellMs} onChange={e => updateNumber('draftDwellMs', e.target.value)} />

      <label>防回声静默（毫秒，播完后不收音）</label>
      <input style={FIELD_STYLE} type="number" value={prefs.echoGateMs} onChange={e => updateNumber('echoGateMs', e.target.value)} />

      <label style={{ display: 'block' }}>
        <input type="checkbox" checked={prefs.correctionEnabled} onChange={e => update('correctionEnabled', e.target.checked)} /> 误识体检（ASR 原文先过 deepseek-flash）
      </label>
      <label style={{ display: 'block' }}>
        <input type="checkbox" checked={prefs.readbackNumbers} onChange={e => update('readbackNumbers', e.target.checked)} /> 含数字/日期/剂量时先复述确认
      </label>
      <label style={{ display: 'block' }}>
        <input type="checkbox" checked={prefs.sensitiveDeny} onChange={e => update('sensitiveDeny', e.target.checked)} /> 高风险词（转账/删除/发布/发邮件…）留屏上确认
      </label>
      <label style={{ display: 'block' }}>
        <input type="checkbox" checked={prefs.autoSend} onChange={e => update('autoSend', e.target.checked)} /> 空闲时自动发送
      </label>
      <label style={{ display: 'block' }}>
        <input type="checkbox" checked={prefs.voiceOutputContract} onChange={e => update('voiceOutputContract', e.target.checked)} /> 语音回合先给 1–2 句口语结论
      </label>

      <label>热词表（逗号或换行分隔）</label>
      <textarea
        style={{ ...FIELD_STYLE, height: 60 }}
        value={prefs.glossary.join('，')}
        onChange={e => update('glossary', e.target.value.split(/[,，\n]/).map(s => s.trim()).filter(s => s !== ''))}
      />

      <button type="button" onClick={() => void save()}>保存</button>
      {saved ? <span style={{ marginLeft: 8, color: '#1B5E5A' }}>已保存</span> : null}
      {error !== null ? <span style={{ marginLeft: 8, color: '#A23F2A' }}>{error}</span> : null}
    </div>
  )
}
