/**
 * Dev-only bench for on-device speech to text on short spoken requests (English).
 * Run: pnpm bench:voice → http://localhost:3198. Clips: make-clips.ps1. Not part of the app.
 */
import type { BenchIn, BenchOut } from './bench.worker';
import { wordErrors } from './score';
import sentences from './sentences.json';

interface Candidate {
    id: string;
    repo: string;
    dtype: Record<string, string>;
    /** Download MB for these files, from the Hub listing. */
    mb: number;
    options: Record<string, unknown>;
}
const enc = (encoder: string, decoder: string) => ({
    encoder_model: encoder,
    decoder_model_merged: decoder,
});
const CANDIDATES: Candidate[] = [
    // What the app ships now: everything 8-bit, language guessed
    {
        id: 'whisper-tiny (now)',
        repo: 'onnx-community/whisper-tiny',
        dtype: enc('q8', 'q8'),
        mb: 41,
        options: { task: 'transcribe' },
    },
    {
        id: 'whisper-tiny, fp32 encoder, en',
        repo: 'onnx-community/whisper-tiny',
        dtype: enc('fp32', 'q8'),
        mb: 64,
        options: { task: 'transcribe', language: 'en' },
    },
    {
        id: 'whisper-base.en, q8',
        repo: 'onnx-community/whisper-base.en',
        dtype: enc('q8', 'q8'),
        mb: 77,
        options: {},
    },
    {
        id: 'whisper-base.en, fp32 encoder',
        repo: 'onnx-community/whisper-base.en',
        dtype: enc('fp32', 'q8'),
        mb: 136,
        options: {},
    },
    {
        id: 'moonshine-tiny, fp32 encoder',
        repo: 'onnx-community/moonshine-tiny-ONNX',
        dtype: enc('fp32', 'q8'),
        mb: 51,
        options: {},
    },
    {
        id: 'moonshine-base, q8',
        repo: 'onnx-community/moonshine-base-ONNX',
        dtype: enc('q8', 'q8'),
        mb: 63,
        options: {},
    },
    {
        id: 'moonshine-base, fp32 encoder',
        repo: 'onnx-community/moonshine-base-ONNX',
        dtype: enc('fp32', 'q8'),
        mb: 123,
        options: {},
    },
];

const RATE = 16_000;
/** Noise 10 dB under the speech, the same every run. */
const SNR_DB = 10;

async function clip(i: number) {
    const bytes = await (await fetch(`/clips/${i}.wav`)).arrayBuffer();
    const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
    return buffer.getChannelData(0).slice();
}

function noisy(audio: Float32Array, seed: number) {
    let s = seed + 1;
    const random = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    let power = 0;
    for (const v of audio) power += v * v;
    const gain = Math.sqrt(power / audio.length / 10 ** (SNR_DB / 10)) * Math.sqrt(3);
    // Brown-ish noise (a low rumble, like a room or a fan), not just hiss
    let last = 0;
    return audio.map((v) => {
        last = 0.9 * last + 0.1 * random();
        return v + gain * (0.5 * random() + 1.5 * last);
    });
}

/** Each candidate gets its own worker, so they can run side by side. */
function asker(id: string) {
    const worker = new Worker(new URL('./bench.worker.ts', import.meta.url), { type: 'module' });
    return (message: BenchIn) =>
        new Promise<BenchOut>((resolve) => {
            worker.onmessage = ({ data }: MessageEvent<BenchOut>) => {
                if (data.type === 'progress')
                    status(id, `downloading ${Math.round((100 * data.loaded) / data.total)}%`);
                else resolve(data);
            };
            worker.postMessage(message, message.type === 'run' ? [message.audio.buffer] : []);
        });
}

const states = new Map<string, string>();
function status(id: string, text: string) {
    states.set(id, text);
    document.getElementById('status')!.textContent = [...states]
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ');
}

interface Row {
    id: string;
    mb: number;
    loadMs: number;
    clean: number;
    noisy: number;
    exactClean: number;
    exactNoisy: number;
    msPerAudioSecond: number;
    runs: { said: string; noise: boolean; heard: string; errors: number }[];
}
const results: Row[] = [];
(window as unknown as { results: Row[] }).results = results;

/** Accuracy on every clip, clean and noisy. Its timing is only fair when it runs alone. */
async function bench(c: Candidate) {
    const ask = asker(c.id);
    status(c.id, `loading`);
    const loaded = await ask({ type: 'load', repo: c.repo, dtype: c.dtype });
    if (loaded.type === 'error') return status(c.id, `${loaded.message}`);
    const loadMs = loaded.type === 'loaded' ? loaded.ms : 0;
    // One warm-up run, not timed
    await ask({ type: 'run', audio: await clip(0), options: c.options });
    const row: Row = {
        id: c.id,
        mb: c.mb,
        loadMs,
        clean: 0,
        noisy: 0,
        exactClean: 0,
        exactNoisy: 0,
        msPerAudioSecond: 0,
        runs: [],
    };
    const totals = { clean: [0, 0], noisy: [0, 0] };
    let ms = 0;
    let seconds = 0;
    for (let i = 0; i < sentences.length; i++)
        for (const noise of [false, true]) {
            status(c.id, `clip ${i + 1} of ${sentences.length}${noise ? ', with noise' : ''}`);
            const audio = noise ? noisy(await clip(i), i) : await clip(i);
            seconds += audio.length / RATE;
            const out = await ask({ type: 'run', audio, options: c.options });
            if (out.type !== 'ran')
                return status(c.id, `${out.type === 'error' ? out.message : 'failed'}`);
            ms += out.ms;
            const { errors, words } = wordErrors(sentences[i], out.text);
            const t = noise ? totals.noisy : totals.clean;
            t[0] += errors;
            t[1] += words;
            if (!errors) row[noise ? 'exactNoisy' : 'exactClean']++;
            row.runs.push({ said: sentences[i], noise, heard: out.text.trim(), errors });
        }
    row.clean = totals.clean[0] / totals.clean[1];
    row.noisy = totals.noisy[0] / totals.noisy[1];
    row.msPerAudioSecond = ms / seconds;
    await ask({ type: 'free' });
    results.push(row);
    render();
    status(c.id, `done`);
}

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
function render() {
    document.getElementById('results')!.innerHTML =
        '<tr><th>Candidate</th><th>MB</th><th>WER clean</th><th>WER noisy</th><th>Exact clean</th><th>Exact noisy</th><th>ms per audio s</th><th>Load s</th></tr>' +
        results
            .map(
                (r) =>
                    `<tr><td>${r.id}</td><td>${r.mb}</td><td>${pct(r.clean)}</td><td>${pct(r.noisy)}</td><td>${r.exactClean}/${sentences.length}</td><td>${r.exactNoisy}/${sentences.length}</td><td>${Math.round(r.msPerAudioSecond)}</td><td>${(r.loadMs / 1000).toFixed(1)}</td></tr>`,
            )
            .join('');
}

const buttons = document.getElementById('buttons')!;
for (const c of CANDIDATES) {
    const b = document.createElement('button');
    b.textContent = `${c.id} (${c.mb} MB)`;
    b.onclick = () => void bench(c);
    buttons.append(b);
}
/** Speed, one candidate at a time so they don't share the CPU: the first clean clips. */
const TIMED_CLIPS = 10;
async function time(c: Candidate) {
    const ask = asker(c.id);
    status(c.id, 'timing');
    await ask({ type: 'load', repo: c.repo, dtype: c.dtype });
    await ask({ type: 'run', audio: await clip(0), options: c.options });
    let ms = 0;
    let seconds = 0;
    for (let i = 0; i < TIMED_CLIPS; i++) {
        const audio = await clip(i);
        seconds += audio.length / RATE;
        const out = await ask({ type: 'run', audio, options: c.options });
        if (out.type === 'ran') ms += out.ms;
    }
    await ask({ type: 'free' });
    const row = results.find((r) => r.id === c.id);
    if (row) row.msPerAudioSecond = ms / seconds;
    render();
    status(c.id, 'timed');
}

const all = document.createElement('button');
all.textContent = 'Run all (accuracy side by side, then timing one by one)';
all.onclick = async () => {
    await Promise.all(CANDIDATES.map(bench));
    for (const c of CANDIDATES) await time(c);
    states.clear();
    document.getElementById('status')!.textContent = 'All done';
};
buttons.append(all);
(window as unknown as { runAll: () => void }).runAll = () => all.click();
