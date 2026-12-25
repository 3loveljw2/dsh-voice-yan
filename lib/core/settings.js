export const DEFAULT_PREFS = {
    ttsVoice: 'stella',
    vadThreshold: 0.045,
    vadSilenceMs: 700,
    mergeWindowMs: 1200,
    draftDwellMs: 1800,
    echoGateMs: 400,
    bargeMode: 'manual',
    correctionEnabled: true,
    readbackNumbers: true,
    sensitiveDeny: true,
    autoSend: true,
    glossary: [],
    contextTurns: 3,
    maxUtteranceMs: 60_000,
    voiceOutputContract: true,
};
export function normalizePrefs(input) {
    const merged = { ...DEFAULT_PREFS, ...(input ?? {}) };
    const clamp = (v, lo, hi, fallback) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
    return {
        ...merged,
        ttsVoice: merged.ttsVoice === 'tide' ? 'tide' : 'stella',
        vadThreshold: clamp(merged.vadThreshold, 0.005, 0.5, DEFAULT_PREFS.vadThreshold),
        vadSilenceMs: clamp(merged.vadSilenceMs, 200, 3000, DEFAULT_PREFS.vadSilenceMs),
        mergeWindowMs: clamp(merged.mergeWindowMs, 0, 5000, DEFAULT_PREFS.mergeWindowMs),
        draftDwellMs: clamp(merged.draftDwellMs, 0, 10_000, DEFAULT_PREFS.draftDwellMs),
        echoGateMs: clamp(merged.echoGateMs, 0, 2000, DEFAULT_PREFS.echoGateMs),
        bargeMode: merged.bargeMode === 'auto' ? 'auto' : 'manual',
        maxUtteranceMs: clamp(merged.maxUtteranceMs, 5000, 115_000, DEFAULT_PREFS.maxUtteranceMs),
        contextTurns: clamp(Math.round(merged.contextTurns), 0, 10, DEFAULT_PREFS.contextTurns),
        glossary: Array.isArray(merged.glossary)
            ? merged.glossary.map(s => String(s).trim()).filter(s => s !== '').slice(0, 200)
            : [],
    };
}
