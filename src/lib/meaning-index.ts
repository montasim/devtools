import { DIM } from '@/lib/meaning';

export function hashOf(text: string) {
    let a = 0x811c9dc5;
    let b = 0x01000193;
    for (let i = 0; i < text.length; i += 1) {
        a = Math.imul(a ^ text.charCodeAt(i), 16777619);
        b = Math.imul(b + text.charCodeAt(i), 2246822519);
    }
    return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

export function packVector(vector: ArrayLike<number>) {
    const values = Array.from(vector);
    const most = Math.max(...values.map(Math.abs)) || 1;
    return btoa(
        values.map((value) => String.fromCharCode(Math.round((value / most) * 127) + 128)).join(''),
    );
}

export function unpackVector(packed: string) {
    const values = Array.from(atob(packed), (char) => char.charCodeAt(0) - 128);
    const length = Math.hypot(...values) || 1;
    return Float32Array.from(values, (value) => value / length);
}

export async function fillIndex(
    texts: string[],
    ready: Record<string, string>,
    embed: (missing: string[]) => Promise<Float32Array>,
) {
    const index = new Float32Array(texts.length * DIM);
    const missing: number[] = [];
    texts.forEach((text, at) => {
        const packed = ready[hashOf(text)];
        if (packed) index.set(unpackVector(packed), at * DIM);
        else missing.push(at);
    });
    if (missing.length) {
        const made = await embed(missing.map((at) => texts[at] ?? ''));
        missing.forEach((at, i) => index.set(made.subarray(i * DIM, (i + 1) * DIM), at * DIM));
    }
    return index;
}

const sample = Array.from({ length: DIM }, (_, i) => Math.sin(i) / 14);
const unpacked = unpackVector(packVector(sample));
console.assert(
    unpacked.length === DIM &&
        sample.reduce((sum, value, i) => sum + value * (unpacked[i] ?? 0), 0) /
            Math.hypot(...sample) >
            0.999,
    'a packed vector points the same way when it is read back',
);
