import type { Found } from '@/tools/images/report';

type Engine = {
    HEAPU8: Uint8Array;
    _malloc: (size: number) => number;
    _free: (address: number) => void;
    _cactus_last_error: () => number;
    _cactus_load: (address: number, bytes: bigint) => number;
    _cactus_describe: (
        picture: number,
        width: number,
        height: number,
        options: number,
        callback: number,
        data: number,
        answer: number,
        room: number,
    ) => number;
    UTF8ToString: (address: number) => string;
};

type Bytes = Uint8Array<ArrayBuffer>;
export type FinderFiles = { script: Bytes; engine: Bytes; model: Bytes };
export type FinderAsk = { seq: number; files?: FinderFiles; picture?: ImageBitmap };
export type FinderReply = { seq: number; ms?: number; found?: Found; error?: string };

type RawBox = [number, number, number, number];
type Raw = {
    objects?: { name?: unknown; score?: unknown; bbox?: unknown; mask?: unknown }[];
    text?: { string?: unknown; bbox?: unknown }[];
    scene?: Record<string, unknown>;
};

const LONGEST = 1024;
const ANSWER_ROOM = 16 * 1024 * 1024;

async function start({ script, engine, model }: FinderFiles): Promise<Engine> {
    const url = URL.createObjectURL(
        new Blob([script, '\nexport default createCactus;'], { type: 'text/javascript' }),
    );
    try {
        const { default: create } = (await import(url)) as {
            default: (setup: { wasmBinary: Bytes }) => Promise<Engine>;
        };
        const ready = await create({ wasmBinary: engine });
        const address = ready._malloc(model.length);
        if (!address) throw new Error('There isn’t enough memory for the image analyzer');
        ready.HEAPU8.set(model, address);
        const failed = ready._cactus_load(address, BigInt(model.length)) < 0;
        ready._free(address);
        if (failed) throw new Error(ready.UTF8ToString(ready._cactus_last_error()));
        return ready;
    } finally {
        URL.revokeObjectURL(url);
    }
}

const within = (value: number) => Math.min(1, Math.max(0, value / 1000));

function boxOf(raw: unknown) {
    if (!Array.isArray(raw) || raw.length !== 4 || !raw.every(Number.isFinite)) return undefined;
    const [left, top, right, bottom] = (raw as RawBox).map(within) as RawBox;
    return right > left && bottom > top
        ? { x: left, y: top, width: right - left, height: bottom - top }
        : undefined;
}

function shapeOf(raw: unknown) {
    if (!Array.isArray(raw) || raw.length < 6 || raw.length % 2 || !raw.every(Number.isFinite))
        return undefined;
    const flat = (raw as number[]).map(within);
    return Array.from({ length: flat.length / 2 }, (_, index): [number, number] => [
        flat[index * 2] ?? 0,
        flat[index * 2 + 1] ?? 0,
    ]);
}

export function readFound(raw: Raw): Found {
    return {
        objects: (raw.objects ?? [])
            .flatMap(({ name, score, bbox, mask }) => {
                const box = boxOf(bbox);
                if (!box || typeof name !== 'string' || !name.trim()) return [];
                const shape = shapeOf(mask);
                return [{ name, score: Number(score) || 0, box, ...(shape ? { shape } : {}) }];
            })
            .sort((a, b) => b.score - a.score),
        words: (raw.text ?? []).flatMap(({ string, bbox }) => {
            const box = boxOf(bbox);
            return box && typeof string === 'string' && string.trim()
                ? [{ name: string.trim(), box }]
                : [];
        }),
        scene: Object.fromEntries(
            Object.entries(raw.scene ?? {}).filter(
                (entry): entry is [string, string] =>
                    typeof entry[1] === 'string' && Boolean(entry[1].trim()),
            ),
        ),
    };
}

function look(engine: Engine, picture: ImageBitmap) {
    const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
    const width = Math.max(1, Math.round(picture.width * scale));
    const height = Math.max(1, Math.round(picture.height * scale));
    const pen = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('This browser can’t read the picture');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, width, height);
    pen.drawImage(picture, 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height);
    const colors = new Uint8Array(width * height * 3);
    for (let from = 0, to = 0; from < data.length; from += 4)
        for (let channel = 0; channel < 3; channel++) colors[to++] = data[from + channel] ?? 0;
    const options = new TextEncoder().encode('{}\0');
    const held = [colors.length, options.length, ANSWER_ROOM].map((size) => engine._malloc(size));
    const [input = 0, settings = 0, answer = 0] = held;
    try {
        if (!input || !settings || !answer)
            throw new Error('There isn’t enough memory to look at this picture');
        engine.HEAPU8.set(colors, input);
        engine.HEAPU8.set(options, settings);
        const done = engine._cactus_describe(
            input,
            width,
            height,
            settings,
            0,
            0,
            answer,
            ANSWER_ROOM,
        );
        if (done < 0) throw new Error(engine.UTF8ToString(engine._cactus_last_error()));
        return readFound(JSON.parse(engine.UTF8ToString(answer)) as Raw);
    } finally {
        for (const address of held) if (address) engine._free(address);
    }
}

let loading: Promise<Engine> | undefined;

self.addEventListener('message', (event: MessageEvent<FinderAsk>) => {
    const { seq, files, picture } = event.data;
    void (async () => {
        try {
            if (files) loading = start(files);
            if (!loading) throw new Error('The image analyzer has no model');
            const engine = await loading;
            if (!picture) return postMessage({ seq } satisfies FinderReply);
            const started = performance.now();
            const found = look(engine, picture);
            const ms = performance.now() - started;
            postMessage({ seq, found, ms } satisfies FinderReply);
        } catch (cause) {
            const error = cause instanceof Error ? cause.message : String(cause);
            postMessage({ seq, error } satisfies FinderReply);
        } finally {
            picture?.close();
        }
    })();
});

const sample = readFound({
    objects: [
        { name: 'cup', score: 0.4, bbox: [100, 100, 300, 500] },
        { name: 'dog', score: 0.8, bbox: [0, 0, 1200, 500], mask: [0, 0, 1000, 0, 1000, 500] },
        { name: 'nothing', score: 0.9, bbox: [500, 500, 500, 500] },
    ],
    scene: { setting: 'kitchen', weather: '' },
});
console.assert(
    sample.objects.map((one) => one.name).join() === 'dog,cup' &&
        sample.objects[0]?.box.width === 1 &&
        sample.objects[0].shape?.length === 3 &&
        Object.keys(sample.scene).join() === 'setting',
    'what the model says is kept inside the picture, surest first, without empty boxes',
);
