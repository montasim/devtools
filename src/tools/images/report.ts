import { byteLabel } from '@/lib/text-counts';
import type { Area } from '@/tools/images/options';

export type FoundThing = { name: string; box: Area; shape?: [number, number][] };
export type FoundObject = FoundThing & { score: number };
export type Found = { objects: FoundObject[]; words: FoundThing[]; scene: Record<string, string> };

export type MadeFile = {
    name: string;
    blob: Blob;
    width: number;
    height: number;
    from?: { bytes: number; width: number; height: number };
    note?: string;
    full?: Blob;
    source?: boolean;
    found?: Found;
};

export type MadeText = { label: string; name: string; type: string; content: string };

export type ImageColor = { hex: string; text: string; note?: string };

export type ImageSection = { title: string; facts: [string, string][] };

export type ImageResult = {
    files: MadeFile[];
    status: [string, string];
    tone?: 'success' | 'warning' | 'muted';
    sections: ImageSection[];
    exact?: boolean;
    extras?: { label: string; name: string; blob: Blob }[];
    texts?: MadeText[];
    shown?: 'text' | 'colors';
    sealed?: boolean;
    colors?: ImageColor[];
    pair?: boolean;
    base?: string;
    found?: Found;
};

export const count = (total: number, word: string) =>
    `${total.toLocaleString('en-US')} ${word}${total === 1 ? '' : 's'}`;

export const sizeOf = (width: number, height: number) => `${width} × ${height}`;

export function changeText(before: number, after: number) {
    if (!before) return byteLabel(after);
    const share = Math.round((1 - after / before) * 100);
    const words =
        share > 0
            ? `${share}% smaller`
            : share < -200
              ? `${Math.round(after / before)} times larger`
              : share < 0
                ? `${-share}% larger`
                : 'about the same size';
    return `${byteLabel(before)} → ${byteLabel(after)}, ${words}`;
}

const typeName = (blob: Blob) =>
    ({
        'image/png': 'PNG',
        'image/jpeg': 'JPEG',
        'image/webp': 'WebP',
        'image/avif': 'AVIF',
        'image/gif': 'GIF',
    })[blob.type] ??
    (blob.type.replace('image/', '').toUpperCase() || 'Image');

export function factsOf(file: MadeFile): [string, string][] {
    const moved = file.from && (file.from.width !== file.width || file.from.height !== file.height);
    return [
        ['Size', `${sizeOf(file.width, file.height)} px`],
        ...(moved && file.from
            ? [['Was', `${sizeOf(file.from.width, file.from.height)} px`] as [string, string]]
            : []),
        ['Format', typeName(file.blob)],
        ['File', byteLabel(file.blob.size)],
        ...(file.note ? [['Note', file.note] as [string, string]] : []),
    ];
}

export const sureText = ({ score }: FoundObject) => `${Math.round(score * 100)}% sure`;

export function objectFacts({ objects }: Found): [string, string][] {
    return [...new Set(objects.map((one) => one.name))].flatMap((name) => {
        const [best, ...rest] = objects.filter((one) => one.name === name);
        return best ? [[rest.length ? `${name} × ${rest.length + 1}` : name, sureText(best)]] : [];
    });
}

const sentence = (words: string[]) => {
    const text = words.filter(Boolean).join(', ');
    return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}.` : '';
};

export function altText({ objects, scene }: Found) {
    const names = [...new Set(objects.map((one) => one.name))].slice(0, 5);
    return [
        sentence(names),
        sentence([scene.setting ?? '', scene.lighting ? `${scene.lighting} light` : '']),
    ]
        .filter(Boolean)
        .join(' ');
}

export function resultText(result: ImageResult) {
    const shown =
        result.shown === 'text' && !result.sealed ? result.texts?.[0]?.content : undefined;
    if (shown) return shown.length > 20_000 ? `${shown.slice(0, 20_000)}…` : shown;
    if (result.shown === 'colors')
        return (result.colors ?? []).map((color) => color.text).join('\n');
    return [
        result.status.filter(Boolean).join(' · '),
        ...result.files
            .slice(0, 50)
            .map(
                (file) =>
                    `${file.name}: ${sizeOf(file.width, file.height)}, ${byteLabel(file.blob.size)}`,
            ),
        ...result.sections.flatMap((section) => [
            '',
            section.title,
            ...section.facts.map(([label, value]) => `${label}: ${value}`),
        ]),
    ].join('\n');
}

console.assert(
    resultText({
        files: [],
        status: ['3 characters', ''],
        sections: [],
        shown: 'text',
        sealed: true,
        texts: [{ label: 'Text', name: 'a.txt', type: 'text/plain', content: 'abc' }],
    }) === '3 characters',
    'text that holds the whole picture is never saved or shared',
);

console.assert(
    changeText(1000, 250).endsWith('75% smaller') &&
        changeText(100, 150).endsWith('50% larger') &&
        changeText(100, 7000).endsWith('70 times larger'),
    'savings are worked out from the first size',
);

const spot = { x: 0, y: 0, width: 1, height: 1 };
const FOUND: Found = {
    objects: [
        { name: 'dog', score: 0.72, box: spot },
        { name: 'dog', score: 0.6, box: spot },
        { name: 'sofa', score: 0.41, box: spot },
    ],
    words: [],
    scene: { setting: 'living room', lighting: 'warm' },
};
console.assert(
    altText(FOUND) === 'Dog, sofa. Living room, warm light.' &&
        objectFacts(FOUND).join('|') === 'dog × 2,72% sure|sofa,41% sure' &&
        altText({ objects: [], words: [], scene: {} }) === '',
    'the same object is named once, with how many there are',
);
