import type { MadeText } from '@/tools/images/report';

export type MediaFile = { name: string; blob: Blob; width?: number; height?: number };

export type MediaKind = 'audio' | 'video' | 'image' | 'text' | 'facts';

export type MediaMade = {
    kind: MediaKind;
    files: MediaFile[];
    status: [string, string];
    facts: [string, string][];
    warning?: string;
    texts?: MadeText[];
    text?: string;
};

export const stemOf = (name: string) => name.replace(/\.[^.]+$/, '') || name;

export function clockText(seconds: number, decimals = 1) {
    const total = Math.max(0, seconds);
    const minutes = Math.floor(total / 60);
    const rest = (total - minutes * 60).toFixed(decimals);
    return `${minutes}:${rest.padStart(decimals ? 3 + decimals : 2, '0')}`;
}

export const reportTexts = (stem: string, facts: [string, string][]): MadeText[] => [
    {
        label: 'JSON',
        name: `${stem}-details.json`,
        type: 'application/json',
        content: JSON.stringify(Object.fromEntries(facts), null, 2),
    },
    {
        label: 'Text',
        name: `${stem}-details.txt`,
        type: 'text/plain',
        content: facts.map(([label, value]) => `${label}: ${value}`).join('\n'),
    },
];

console.assert(clockText(65.5) === '1:05.5', 'clock shows minutes and tenths');
