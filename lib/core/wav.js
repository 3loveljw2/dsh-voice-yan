/**
 * 浏览器采集的 Float32 PCM → 16 kHz 16-bit 单声道 WAV（DeepSeek ASR 接受的格式）
 * 以及一个最小的 WAV 头解析（测试用）
 */
/** 任意采样率 → 16 kHz，盒式平均抗混叠 */
export function downsampleTo16k(samples, sampleRate) {
    if (sampleRate <= 0)
        throw new Error('invalid sampleRate');
    if (sampleRate === 16000)
        return samples;
    if (sampleRate < 16000) {
        const ratio = sampleRate / 16000;
        const outLen = Math.max(1, Math.floor(samples.length / ratio));
        const out = new Float32Array(outLen);
        for (let i = 0; i < outLen; i += 1) {
            const pos = i * ratio;
            const idx = Math.floor(pos);
            const frac = pos - idx;
            const a = samples[idx] ?? 0;
            const b = samples[idx + 1] ?? a;
            out[i] = a + (b - a) * frac;
        }
        return out;
    }
    const ratio = sampleRate / 16000;
    const outLen = Math.max(1, Math.floor(samples.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i += 1) {
        const start = Math.floor(i * ratio);
        const end = Math.min(samples.length, Math.floor((i + 1) * ratio));
        let sum = 0;
        let count = 0;
        for (let j = start; j < end; j += 1) {
            sum += samples[j] ?? 0;
            count += 1;
        }
        out[i] = count > 0 ? sum / count : 0;
    }
    return out;
}
export function encodeWav16k(samples, sampleRate) {
    const pcm = downsampleTo16k(samples, sampleRate);
    const bytesPerSample = 2;
    const dataBytes = pcm.length * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    const writeAscii = (offset, text) => {
        for (let i = 0; i < text.length; i += 1)
            view.setUint8(offset + i, text.charCodeAt(i));
    };
    writeAscii(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM fmt chunk size
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, 16000, true);
    view.setUint32(28, 16000 * bytesPerSample, true);
    view.setUint16(32, bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeAscii(36, 'data');
    view.setUint32(40, dataBytes, true);
    let offset = 44;
    for (let i = 0; i < pcm.length; i += 1) {
        const clamped = Math.max(-1, Math.min(1, pcm[i] ?? 0));
        view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
        offset += 2;
    }
    return new Uint8Array(buffer);
}
export function parseWavHeader(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const text = (offset, len) => String.fromCharCode(...bytes.subarray(offset, offset + len));
    if (text(0, 4) !== 'RIFF' || text(8, 4) !== 'WAVE')
        throw new Error('not a RIFF/WAVE file');
    return {
        channels: view.getUint16(22, true),
        sampleRate: view.getUint32(24, true),
        bitsPerSample: view.getUint16(34, true),
        dataBytes: view.getUint32(40, true),
    };
}
