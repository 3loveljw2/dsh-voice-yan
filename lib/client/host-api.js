async function ensureOk(response) {
    if (!response.ok) {
        let detail = '';
        try {
            detail = (await response.text()).slice(0, 200);
        }
        catch {
            detail = '';
        }
        throw new Error(`语音服务 ${response.status}${detail !== '' ? `：${detail}` : ''}`);
    }
    return response;
}
export class VoiceYanHostApi {
    async status() {
        const response = await ensureOk(await fetch('/dsh-voice-yan/status'));
        return await response.json();
    }
    async getPrefs() {
        const response = await ensureOk(await fetch('/dsh-voice-yan/prefs'));
        return await response.json();
    }
    async savePrefs(patch) {
        const response = await ensureOk(await fetch('/dsh-voice-yan/prefs', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
        }));
        return await response.json();
    }
    /** 传 16k 16bit 单声道 WAV 原始字节 */
    async asr(wav) {
        const response = await ensureOk(await fetch('/dsh-voice-yan/asr', {
            method: 'POST',
            headers: { 'content-type': 'audio/wav' },
            body: wav,
        }));
        return await response.json();
    }
    async check(text, context) {
        const response = await ensureOk(await fetch('/dsh-voice-yan/check', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text, context }),
        }));
        return await response.json();
    }
    async tts(text) {
        const response = await ensureOk(await fetch('/dsh-voice-yan/tts', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text }),
        }));
        return new Uint8Array(await response.arrayBuffer());
    }
    async setVoiceContext(sessionId, active) {
        await ensureOk(await fetch('/dsh-voice-yan/context', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, active }),
        }));
    }
}
