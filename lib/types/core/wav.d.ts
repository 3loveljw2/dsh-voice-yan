/**
 * 浏览器采集的 Float32 PCM → 16 kHz 16-bit 单声道 WAV（DeepSeek ASR 接受的格式）
 * 以及一个最小的 WAV 头解析（测试用）
 */
export interface WavInfo {
    sampleRate: number;
    channels: number;
    bitsPerSample: number;
    dataBytes: number;
}
/** 任意采样率 → 16 kHz，盒式平均抗混叠 */
export declare function downsampleTo16k(samples: Float32Array, sampleRate: number): Float32Array;
export declare function encodeWav16k(samples: Float32Array, sampleRate: number): Uint8Array;
export declare function parseWavHeader(bytes: Uint8Array): WavInfo;
