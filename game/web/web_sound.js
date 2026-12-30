// A browser PCM sink and asynchronous decoder. All sequencing, synthesis,
// effects, mixing and gain are in the shared Blood sound stage.
export function createSound(getMemory, loadAssets) {
    const text = new TextDecoder();
    const streams = new Map();
    const sources = new Set();
    const spareBuffers = [];
    let context = null, deadline = 0, serial = 0;
    let reserve = 0, reduceAt = 0;
    let assets = new Map(), loading = null, disposed = false;
    let settled = false, failures = 0, retryAt = 0, requestedAt = 0;

    // Transport failures are recoverable. Leaving retry scheduling inside
    // ready() keeps muted or suspended tabs from downloading the bank.
    function reconnect() {
        if (!loading && !settled) retryAt = 0;
    }

    // The bank is optional. Playback can begin while it is still in flight.
    function prepare() {
        if (!loading && !disposed && !settled && performance.now() >= retryAt) {
            requestedAt = performance.now();
            loading = Promise.resolve().then(loadAssets).then(bank => {
                if (disposed) return;
                if (!(bank instanceof Map)) throw new Error("Missing audio bank");
                assets = bank;
                settled = true;
                globalThis.removeEventListener?.("online", reconnect);
            }).catch(error => {
                if (disposed) return;
                // One timed retry, then wait for reconnect or a user gesture.
                retryAt = ++failures === 1 ? performance.now() + 2500 : Infinity;
                globalThis.addEventListener?.("online", reconnect, {once:true});
                console.warn("Audio bank unavailable", error);
            }).finally(() => { loading = null; });
        }
        return loading;
    }

    function unlock() {
        if (disposed) return;
        if (retryAt === Infinity && performance.now() - requestedAt >= 15000) reconnect();
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        if (!context) {
            try { context = new Audio({ sampleRate: 24000, latencyHint: "interactive" }); }
            catch {
                try { context = new Audio(); }
                catch { return; }
            }
        }
        // Call resume synchronously inside a user gesture, before any fetch.
        if (context.state !== "running") context.resume().catch(() => {});
    }

    function flush() {
        deadline = 0;
        reserve = 0;
        for (const source of sources) {
            source.onended = null;
            source.stop();
            source.disconnect();
        }
        sources.clear();
    }

    function suspend() {
        flush();
        if (context?.state === "running") context.suspend().catch(() => {});
    }

    function dispose() {
        disposed = true;
        globalThis.removeEventListener?.("online", reconnect);
        flush();
        streams.clear();
        spareBuffers.length = 0;
        assets = new Map();
        context?.close().catch(() => {});
        context = null;
    }

    // Map keys are slash-separated asset paths. No view of growable Wasm
    // memory may outlive this call, even while a codec runs asynchronously.
    const bytes = (p, n) => new Uint8Array(getMemory().buffer, p >>> 0, n >>> 0);
    const lookup = (p, n) => assets.get(text.decode(bytes(p, n)).replaceAll("\\", "/"));
    const pcm = x => Math.max(-32768, Math.min(32767, Math.round(x * 32768)));
    const imports = {
        ub_audio_ready() {
            if (context?.state !== "running") return 0;
            // The Blood mixer only requests output when sound is enabled.
            if (settled) return assets.size ? 2 : 1;
            if (!loading) prepare();
            return loading && !failures && performance.now() - requestedAt < 5000 ? 3 : 1;
        },
        ub_audio_size(p, n) { return lookup(p, n)?.byteLength || 0; },
        ub_audio_copy(p, n, dst, size) {
            const data = lookup(p, n);
            if (!data || data.byteLength !== size) return 0;
            bytes(dst, size).set(data);
            return 1;
        },
        ub_audio_rate() { return context?.sampleRate || 0; },
        ub_audio_decode(p, n) {
            if (!context) return 0;
            const slot = { buffer: null, failed: false, cursor: 0 };
            const id = ++serial;
            try {
                context.decodeAudioData(bytes(p, n).slice().buffer).then(buffer => {
                    if (streams.has(id)) slot.buffer = buffer;
                }).catch(() => { slot.failed = true; });
            } catch { return 0; }
            streams.set(id, slot);
            return id;
        },
        ub_audio_read(id, dst, count) {
            const slot = streams.get(id);
            if (!slot || slot.failed) return -1;
            const data = slot.buffer;
            if (!data) return 0;
            const frames = Math.min(count >>> 1, data.length - slot.cursor);
            if (frames <= 0) return -1;
            const left = data.getChannelData(0);
            const right = data.numberOfChannels > 1 ? data.getChannelData(1) : left;
            const out = new Int16Array(getMemory().buffer, dst >>> 0, frames * 2);
            for (let i = 0; i < frames; ++i) {
                const sample = pcm(left[slot.cursor + i]);
                out[i * 2] = sample;
                out[i * 2 + 1] = left === right ? sample : pcm(right[slot.cursor + i]);
            }
            slot.cursor += frames;
            return frames;
        },
        ub_audio_release(id) { streams.delete(id); },
        ub_audio_needed(pages, frames, hz) {
            if (context?.state !== "running") return 0;
            const now = context.currentTime;
            // After a late frame keep 50 ms more PCM queued. Let this drain
            // one page at a time once the frame cadence has recovered.
            if (deadline && now >= deadline) {
                reserve = 2;
                reduceAt = now + 3;
            } else if (reserve && now >= reduceAt) {
                --reserve;
                reduceAt = now + 1;
            }
            const queued = Math.max(0, deadline - now);
            return Math.max(0, pages + reserve - Math.floor(queued * hz / frames));
        },
        ub_audio_write(p, size, hz) {
            if (context?.state !== "running" || size <= 0 || size % 4) return;
            const frames = size / 4;
            const input = new DataView(getMemory().buffer, p >>> 0, size);
            const spare = spareBuffers.pop();
            const buffer = spare && spare.length === frames && spare.sampleRate === hz
                ? spare : context.createBuffer(2, frames, hz);
            const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
            for (let i = 0; i < frames; ++i) {
                left[i] = input.getInt16(i * 4, true) / 32768;
                right[i] = input.getInt16(i * 4 + 2, true) / 32768;
            }
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            sources.add(source);
            source.onended = () => {
                sources.delete(source);
                source.disconnect();
                if (!disposed && spareBuffers.length < 8) spareBuffers.push(buffer);
            };
            // After a stall, restart at the current device time. Never spend
            // the next frame synthesizing an unbounded backlog of old pages.
            if (deadline <= context.currentTime) deadline = context.currentTime + 0.008;
            source.start(deadline);
            deadline += buffer.duration;
        },
        ub_audio_flush: flush,
    };
    return { imports, prepare, unlock, suspend, dispose };
}
