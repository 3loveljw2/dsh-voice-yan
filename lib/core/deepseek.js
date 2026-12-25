export class DeepSeekError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = 'DeepSeekError';
    }
}
/** TTS 计费口径：汉字 2 字符，其余 1 字符；单次上限 10000 */
export function billingChars(text) {
    let count = 0;
    for (const ch of text) {
        count += /[\u3400-\u9fff\uf900-\ufaff]/.test(ch) ? 2 : 1;
    }
    return count;
}
/** 按计费字符把长文本切成不超过 maxChars 的片段（在句号处断） */
export function splitForTts(text, maxChars = 9000) {
    if (billingChars(text) <= maxChars)
        return [text];
    const sentences = text.split(/(?<=[。！？!?\n])/);
    const parts = [];
    let current = '';
    for (const sentence of sentences) {
        if (current !== '' && billingChars(current + sentence) > maxChars) {
            parts.push(current);
            current = sentence;
        }
        else {
            current += sentence;
        }
    }
    if (current !== '')
        parts.push(current);
    return parts;
}
export class DeepSeekClient {
    apiKey;
    baseUrl;
    fetchImpl;
    constructor(apiKey, options = {}) {
        this.apiKey = apiKey;
        this.baseUrl = (options.baseUrl ?? 'https://api.deepseek.com').replace(/\/+$/, '');
        this.fetchImpl = options.fetchImpl ?? fetch;
    }
    headers(json) {
        const headers = { Authorization: `Bearer ${this.apiKey}` };
        if (json)
            headers['Content-Type'] = 'application/json';
        return headers;
    }
    async fail(response) {
        let detail = '';
        try {
            detail = (await response.text()).slice(0, 300);
        }
        catch {
            detail = '';
        }
        throw new DeepSeekError(response.status, `DeepSeek ${response.status}${detail !== '' ? `：${detail}` : ''}`);
    }
    /** 整段音频转写（WAV 16-bit PCM 或 Ogg Opus） */
    async asr(audio, filename = 'utterance.wav') {
        const form = new FormData();
        const mime = filename.endsWith('.ogg') || filename.endsWith('.opus') ? 'audio/ogg' : 'audio/wav';
        form.append('file', new Blob([audio], { type: mime }), filename);
        const response = await this.fetchImpl(`${this.baseUrl}/v1/tools/asr`, {
            method: 'POST',
            headers: this.headers(false),
            body: form,
        });
        if (!response.ok)
            await this.fail(response);
        const data = (await response.json());
        return {
            text: typeof data.text === 'string' ? data.text : '',
            durationMs: typeof data.duration_ms === 'number' ? data.duration_ms : 0,
            requestId: typeof data.request_id === 'string' ? data.request_id : undefined,
        };
    }
    /** 文本 → 语音（返回 wav 字节） */
    async tts(text, options = {}) {
        const body = {
            text,
            voice_id: options.voice ?? 'stella',
            format: options.format ?? 'wav',
            filter_markdown: true,
        };
        const response = await this.fetchImpl(`${this.baseUrl}/v1/tools/tts`, {
            method: 'POST',
            headers: this.headers(true),
            body: JSON.stringify(body),
        });
        if (!response.ok)
            await this.fail(response);
        return new Uint8Array(await response.arrayBuffer());
    }
    /** 误识体检用的轻量推理（deepseek-flash 非思考模式，JSON 输出） */
    async check(messages, model = 'deepseek-flash') {
        const body = {
            model,
            messages,
            temperature: 0,
            stream: false,
            response_format: { type: 'json_object' },
        };
        const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: this.headers(true),
            body: JSON.stringify(body),
        });
        if (!response.ok)
            await this.fail(response);
        const data = (await response.json());
        return data.choices?.[0]?.message?.content ?? '';
    }
}
