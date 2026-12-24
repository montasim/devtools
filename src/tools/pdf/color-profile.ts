const word = (text: string) => [...text].map((char) => char.charCodeAt(0));
const u16 = (value: number) => [(value >> 8) & 255, value & 255];
const u32 = (value: number) => [
    (value >>> 24) & 255,
    (value >>> 16) & 255,
    (value >>> 8) & 255,
    value & 255,
];
const fixed = (value: number) => u32(Math.round(value * 65_536));
const xyz = (x: number, y: number, z: number) => [
    ...word('XYZ '),
    ...u32(0),
    ...fixed(x),
    ...fixed(y),
    ...fixed(z),
];

const NAME = 'sRGB';
const STEPS = 1024;

const linear = (value: number) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

export function srgbProfile() {
    const curve = [
        ...word('curv'),
        ...u32(0),
        ...u32(STEPS),
        ...Array.from({ length: STEPS }, (_, at) =>
            u16(Math.round(linear(at / (STEPS - 1)) * 65_535)),
        ).flat(),
    ];
    const about = [
        ...word('desc'),
        ...u32(0),
        ...u32(NAME.length + 1),
        ...word(NAME),
        ...Array<number>(1 + 4 + 4 + 2 + 1 + 67).fill(0),
    ];
    const parts: [string[], number[]][] = [
        [['desc'], about],
        [['cprt'], [...word('text'), ...u32(0), ...word('Public domain'), 0]],
        [['wtpt'], xyz(0.9642, 1, 0.8249)],
        [['rXYZ'], xyz(0.43607, 0.22249, 0.01392)],
        [['gXYZ'], xyz(0.38515, 0.71687, 0.09708)],
        [['bXYZ'], xyz(0.14307, 0.06061, 0.7141)],
        [['rTRC', 'gTRC', 'bTRC'], curve],
    ];
    const total = parts.reduce((sum, [names]) => sum + names.length, 0);
    const table: number[] = [];
    const body: number[] = [];
    const start = 128 + 4 + total * 12;
    for (const [names, bytes] of parts) {
        for (const name of names)
            table.push(...word(name), ...u32(start + body.length), ...u32(bytes.length));
        body.push(...bytes, ...Array<number>((4 - (bytes.length % 4)) % 4).fill(0));
    }
    const head = [
        ...u32(start + body.length),
        ...u32(0),
        ...u32(0x02100000),
        ...word('mntrRGB XYZ '),
        ...[2024, 1, 1, 0, 0, 0].flatMap(u16),
        ...word('acsp'),
        ...Array<number>(28).fill(0),
        ...fixed(0.9642),
        ...fixed(1),
        ...fixed(0.8249),
        ...Array<number>(48).fill(0),
    ];
    return Uint8Array.from([...head, ...u32(total), ...table, ...body]);
}

const made = srgbProfile();
console.assert(
    new DataView(made.buffer).getUint32(0) === made.length &&
        String.fromCharCode(...made.subarray(36, 40)) === 'acsp',
    'the color profile has its size and signature in place',
);
