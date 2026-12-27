import { inModelCache, type ModelNeed } from '@/lib/model-consent';
import { noteRun } from '@/lib/model-runs';
import { markModelUsed } from '@/lib/model-storage';

export const VOICE_MODEL = 'onnx-community/moonshine-base-ONNX';
export const SPEECH_RATE = 16_000;
const PIECE_SECONDS = 28;

export const VOICE_NEED: ModelNeed = {
    id: VOICE_MODEL,
    name: 'voice typing model (Moonshine base, English)',
    size: 'about 63 MB',
    present: () => inModelCache(`/${VOICE_MODEL}/`),
};

export type VoiceOptions = {
    max_new_tokens?: number;
    return_timestamps?: boolean;
    language?: string;
    detect?: boolean;
};

export type HeardPart = { text: string; time: [number, number | null] };

export type Heard = {
    text: string;
    parts: HeardPart[];
    language?: string;
    ms?: number;
    tokens?: number;
};

type Reply =
    | { type: 'progress'; done: number; total: number }
    | ({ type: 'text'; seq: number } & Heard)
    | { type: 'error'; seq: number; message: string };

let worker: Worker | undefined;
let seq = 0;
const waiting = new Map<
    number,
    { resolve: (heard: Heard) => void; reject: (cause: Error) => void }
>();
let onProgress: (done: number, total: number) => void = () => undefined;

function voiceWorker() {
    if (worker) return worker;
    worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<Reply>) => {
        const reply = event.data;
        if (reply.type === 'progress') return onProgress(reply.done, reply.total);
        const wait = waiting.get(reply.seq);
        waiting.delete(reply.seq);
        if (reply.type === 'text') wait?.resolve(reply);
        else wait?.reject(new Error(reply.message));
    };
    worker.onerror = (event) => {
        event.preventDefault();
        worker?.terminate();
        worker = undefined;
        for (const wait of waiting.values())
            wait.reject(new Error('Voice typing stopped unexpectedly on this device.'));
        waiting.clear();
    };
    return worker;
}

const ask = (model: string, audio: Float32Array | null, options: VoiceOptions = {}) => {
    seq += 1;
    const id = seq;
    return new Promise<Heard>((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        voiceWorker().postMessage({ seq: id, model, audio, options });
    });
};

export async function loadVoiceModel(
    progress: (done: number, total: number) => void,
    model = VOICE_MODEL,
) {
    onProgress = progress;
    await ask(model, null);
    markModelUsed(model);
}

export const hearPiece = (model: string, mono: Float32Array, options: VoiceOptions) =>
    ask(model, mono, options);

export async function toSpeech(blob: Blob) {
    const bytes = await blob.arrayBuffer();
    const context = new AudioContext();
    try {
        const decoded = await context.decodeAudioData(bytes);
        const length = Math.ceil(decoded.duration * SPEECH_RATE);
        const offline = new OfflineAudioContext(1, Math.max(1, length), SPEECH_RATE);
        const source = offline.createBufferSource();
        source.buffer = decoded;
        source.connect(offline.destination);
        source.start();
        return (await offline.startRendering()).getChannelData(0);
    } finally {
        void context.close();
    }
}

export const speechPieces = (length: number, rate = SPEECH_RATE) => {
    const size = PIECE_SECONDS * rate;
    return Array.from({ length: Math.ceil(length / size) }, (_, at): [number, number] => [
        at * size,
        Math.min(length, (at + 1) * size),
    ]);
};

export async function hear(mono: Float32Array, place: string) {
    let text = '';
    let ms = 0;
    let written = 0;
    for (const [from, to] of speechPieces(mono.length)) {
        const tokens = Math.max(8, Math.ceil(((to - from) / SPEECH_RATE) * 6.5));
        const heard = await ask(VOICE_MODEL, mono.slice(from, to), { max_new_tokens: tokens });
        text += ` ${heard.text}`;
        ms += heard.ms ?? 0;
        written += heard.tokens ?? 0;
    }
    if (ms) void noteRun({ model: VOICE_MODEL, place, ms, tokens: written });
    return text.replace(/\s+/g, ' ').trim();
}

console.assert(
    speechPieces(SPEECH_RATE * 60).length === 3 && speechPieces(10).join() === '0,10',
    'long speech is read in pieces of at most 28 seconds',
);
