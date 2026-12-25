import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * 阿砚语音 · 三个 UI 小件（挂进 DSH 客户端的插槽）
 *  - MicButton        : 输入框右侧的话筒按钮
 *  - VoiceStatusDock  : 输入框下方的状态条 + 待确认卡片
 *  - SettingsCard     : 插件设置卡
 */
import { useEffect, useState } from 'react';
function useSnapshot(controller) {
    const [snap, setSnap] = useState(controller.getSnapshot());
    useEffect(() => controller.subscribe(() => setSnap(controller.getSnapshot())), [controller]);
    return snap;
}
export function MicButton({ controller }) {
    const snap = useSnapshot(controller);
    const speaking = snap.phase.startsWith('speaking/');
    const label = !snap.micOn ? '开始语音' : speaking ? '打断' : '关闭语音';
    return (_jsx("button", { type: "button", title: label, "aria-label": label, onClick: () => {
            if (speaking)
                controller.manualInterrupt();
            else
                void controller.toggle();
        }, style: {
            width: 32,
            height: 32,
            borderRadius: 16,
            border: '1px solid ' + (snap.micOn ? '#1B5E5A' : '#c8cdd2'),
            background: snap.micOn ? (speaking ? '#1B5E5A' : '#D5E0D8') : 'transparent',
            color: snap.micOn && speaking ? '#fff' : '#1F302C',
            cursor: 'pointer',
            fontSize: 12,
        }, children: snap.micOn ? (speaking ? '停' : '听') : '话' }));
}
export function VoiceStatusDock({ controller }) {
    const snap = useSnapshot(controller);
    if (!snap.micOn && snap.error === null && snap.pendingConfirm === null)
        return null;
    return (_jsxs("div", { style: { fontSize: 12, lineHeight: 1.6, color: '#4E6059', padding: '2px 6px' }, children: [_jsxs("div", { children: [snap.statusText, snap.error !== null ? ` · ⚠ ${snap.error}` : ''] }), snap.lastHeard !== '' ? _jsxs("div", { style: { opacity: 0.75 }, children: ["\u542C\u5230\uFF1A", snap.lastHeard] }) : null, snap.pendingConfirm !== null ? (_jsxs("div", { style: { marginTop: 4, padding: '6px 8px', background: '#F4F0E6', borderRadius: 6 }, children: [_jsx("div", { children: snap.pendingConfirm.prompt }), _jsx("div", { style: { marginTop: 4, fontWeight: 600 }, children: snap.pendingConfirm.text }), _jsxs("div", { style: { marginTop: 6, display: 'flex', gap: 8 }, children: [_jsx("button", { type: "button", onClick: () => controller.confirmSend(), children: "\u53D1\u9001" }), _jsx("button", { type: "button", onClick: () => controller.dismissConfirm(), children: "\u4E0D\u7528\u4E86" })] })] })) : null] }));
}
const FIELD_STYLE = { width: '100%', padding: '4px 6px', marginBottom: 6, border: '1px solid #c8cdd2', borderRadius: 4 };
export function SettingsCard() {
    const [prefs, setPrefs] = useState(null);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState(null);
    useEffect(() => {
        void fetch('/dsh-voice-yan/prefs')
            .then(r => r.json())
            .then((value) => setPrefs(value))
            .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    }, []);
    if (prefs === null) {
        return _jsx("div", { style: { fontSize: 12, color: '#888' }, children: error ?? '加载中…' });
    }
    const update = (key, value) => {
        setPrefs({ ...prefs, [key]: value });
        setSaved(false);
    };
    const updateNumber = (key, raw) => {
        const num = Number(raw);
        if (Number.isFinite(num))
            update(key, num);
    };
    const save = async () => {
        try {
            const response = await fetch('/dsh-voice-yan/prefs', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(prefs),
            });
            if (!response.ok)
                throw new Error(await response.text());
            setPrefs(await response.json());
            setSaved(true);
            setError(null);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
    };
    return (_jsxs("div", { style: { fontSize: 12, maxWidth: 520 }, children: [_jsx("h4", { style: { margin: '0 0 8px' }, children: "\u963F\u781A\u8BED\u97F3" }), _jsx("label", { children: "TTS \u97F3\u8272" }), _jsxs("select", { style: FIELD_STYLE, value: prefs.ttsVoice, onChange: e => update('ttsVoice', e.target.value), children: [_jsx("option", { value: "stella", children: "stella \u6D77\u661F\uFF08\u5973\uFF09" }), _jsx("option", { value: "tide", children: "tide \u6697\u6F6E\uFF08\u7537\uFF09" })] }), _jsx("label", { children: "\u64AD\u62A5\u65F6\u6253\u65AD\u65B9\u5F0F" }), _jsxs("select", { style: FIELD_STYLE, value: prefs.bargeMode, onChange: e => update('bargeMode', e.target.value), children: [_jsx("option", { value: "manual", children: "manual\uFF1A\u6309\u4F4F\u8BDD\u7B52\u624D\u6253\u65AD\uFF08\u5916\u653E\u5B89\u5168\uFF0C\u63A8\u8350\uFF09" }), _jsx("option", { value: "auto", children: "auto\uFF1A\u5F00\u53E3\u5373\u6253\u65AD\uFF08\u9700\u8033\u673A\u6216\u56DE\u58F0\u6D88\u9664\uFF09" })] }), _jsx("label", { children: "\u9759\u97F3\u5224\u5B9A\uFF08\u6BEB\u79D2\uFF0C\u8BF4\u5B8C\u591A\u4E45\u7B97\u4E00\u53E5\uFF09" }), _jsx("input", { style: FIELD_STYLE, type: "number", value: prefs.vadSilenceMs, onChange: e => updateNumber('vadSilenceMs', e.target.value) }), _jsx("label", { children: "\u7EED\u8BF4\u7A97\u53E3\uFF08\u6BEB\u79D2\uFF0C\u8BF4\u5B8C\u540E\u7EE7\u7EED\u8BF4\u8BDD\u5E76\u5165\u540C\u8F6E\uFF09" }), _jsx("input", { style: FIELD_STYLE, type: "number", value: prefs.mergeWindowMs, onChange: e => updateNumber('mergeWindowMs', e.target.value) }), _jsx("label", { children: "\u8349\u7A3F\u505C\u7559\uFF08\u6BEB\u79D2\uFF0CAI \u64AD\u5B8C\u540E\u7B49\u591A\u4E45\u518D\u63D0\u4EA4\u4F60\u7684\u8BDD\uFF09" }), _jsx("input", { style: FIELD_STYLE, type: "number", value: prefs.draftDwellMs, onChange: e => updateNumber('draftDwellMs', e.target.value) }), _jsx("label", { children: "\u9632\u56DE\u58F0\u9759\u9ED8\uFF08\u6BEB\u79D2\uFF0C\u64AD\u5B8C\u540E\u4E0D\u6536\u97F3\uFF09" }), _jsx("input", { style: FIELD_STYLE, type: "number", value: prefs.echoGateMs, onChange: e => updateNumber('echoGateMs', e.target.value) }), _jsxs("label", { style: { display: 'block' }, children: [_jsx("input", { type: "checkbox", checked: prefs.correctionEnabled, onChange: e => update('correctionEnabled', e.target.checked) }), " \u8BEF\u8BC6\u4F53\u68C0\uFF08ASR \u539F\u6587\u5148\u8FC7 deepseek-flash\uFF09"] }), _jsxs("label", { style: { display: 'block' }, children: [_jsx("input", { type: "checkbox", checked: prefs.readbackNumbers, onChange: e => update('readbackNumbers', e.target.checked) }), " \u542B\u6570\u5B57/\u65E5\u671F/\u5242\u91CF\u65F6\u5148\u590D\u8FF0\u786E\u8BA4"] }), _jsxs("label", { style: { display: 'block' }, children: [_jsx("input", { type: "checkbox", checked: prefs.sensitiveDeny, onChange: e => update('sensitiveDeny', e.target.checked) }), " \u9AD8\u98CE\u9669\u8BCD\uFF08\u8F6C\u8D26/\u5220\u9664/\u53D1\u5E03/\u53D1\u90AE\u4EF6\u2026\uFF09\u7559\u5C4F\u4E0A\u786E\u8BA4"] }), _jsxs("label", { style: { display: 'block' }, children: [_jsx("input", { type: "checkbox", checked: prefs.autoSend, onChange: e => update('autoSend', e.target.checked) }), " \u7A7A\u95F2\u65F6\u81EA\u52A8\u53D1\u9001"] }), _jsxs("label", { style: { display: 'block' }, children: [_jsx("input", { type: "checkbox", checked: prefs.voiceOutputContract, onChange: e => update('voiceOutputContract', e.target.checked) }), " \u8BED\u97F3\u56DE\u5408\u5148\u7ED9 1\u20132 \u53E5\u53E3\u8BED\u7ED3\u8BBA"] }), _jsx("label", { children: "\u70ED\u8BCD\u8868\uFF08\u9017\u53F7\u6216\u6362\u884C\u5206\u9694\uFF09" }), _jsx("textarea", { style: { ...FIELD_STYLE, height: 60 }, value: prefs.glossary.join('，'), onChange: e => update('glossary', e.target.value.split(/[,，\n]/).map(s => s.trim()).filter(s => s !== '')) }), _jsx("button", { type: "button", onClick: () => void save(), children: "\u4FDD\u5B58" }), saved ? _jsx("span", { style: { marginLeft: 8, color: '#1B5E5A' }, children: "\u5DF2\u4FDD\u5B58" }) : null, error !== null ? _jsx("span", { style: { marginLeft: 8, color: '#A23F2A' }, children: error }) : null] }));
}
