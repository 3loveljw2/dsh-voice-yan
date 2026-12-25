const SENTENCE_END = /[。！？!?；;\n]/;
export class TtsPlayer {
    api;
    callbacks;
    context = null;
    textQueue = [];
    source = null;
    epoch = 0;
    busy = false;
    currentText = '';
    constructor(api, callbacks) {
        this.api = api;
        this.callbacks = callbacks;
    }
    /** 喂一段模型输出（可能不是完整句子）：到句子边界才入队 */
    feedDelta(delta) {
        this.currentText += delta;
        let match = SENTENCE_END.exec(this.currentText);
        while (match !== null) {
            const cut = match.index + 1;
            const sentence = this.currentText.slice(0, cut).trim();
            this.currentText = this.currentText.slice(cut);
            if (sentence.replace(/[\s，。！？、]/g, '') !== '')
                this.enqueue(sentence);
            match = SENTENCE_END.exec(this.currentText);
        }
    }
    /** 回合结束时把剩下的半句也播掉 */
    flush() {
        const rest = this.currentText.trim();
        this.currentText = '';
        if (rest.replace(/[\s，。！？、]/g, '') !== '')
            this.enqueue(rest);
    }
    enqueue(text) {
        const clean = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`>|]/g, '').trim();
        if (clean === '')
            return;
        this.textQueue.push(clean.slice(0, 1200));
        void this.pump();
    }
    stop() {
        this.epoch += 1;
        this.textQueue = [];
        this.currentText = '';
        this.busy = false;
        try {
            this.source?.stop();
        }
        catch { /* already stopped */ }
        this.source = null;
    }
    dispose() {
        this.stop();
        void this.context?.close().catch(() => { });
        this.context = null;
    }
    ctx() {
        if (this.context === null) {
            const Ctor = window.AudioContext
                ?? window.webkitAudioContext;
            if (Ctor === undefined)
                throw new Error('当前浏览器不支持 Web Audio');
            this.context = new Ctor();
        }
        return this.context;
    }
    async pump() {
        if (this.busy)
            return;
        const next = this.textQueue.shift();
        if (next === undefined) {
            this.callbacks.onIdle();
            return;
        }
        const epoch = this.epoch;
        this.busy = true;
        try {
            this.callbacks.onSpeakingStart();
            const wav = await this.api.tts(next);
            if (epoch !== this.epoch)
                return;
            const context = this.ctx();
            if (context.state === 'suspended')
                await context.resume();
            const buffer = await context.decodeAudioData(wav.slice().buffer);
            if (epoch !== this.epoch)
                return;
            await new Promise((resolve) => {
                const source = context.createBufferSource();
                source.buffer = buffer;
                source.connect(context.destination);
                source.onended = () => resolve();
                this.source = source;
                source.start();
            });
        }
        catch (error) {
            this.callbacks.onError(error instanceof Error ? error.message : String(error));
        }
        finally {
            if (epoch === this.epoch) {
                this.busy = false;
                this.source = null;
                void this.pump();
            }
        }
    }
}
