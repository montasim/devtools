import { emWidth } from '@/lib/em-width';
import type { PdfDocument } from '@/lib/pdf-view';
import type { Area } from '@/tools/images/options';

type Glyphs = { str: string; transform: number[]; width: number; height: number; hasEOL: boolean };

export type FoundArea = Area & { page: number };

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function piecesOf(texts: string[], query: string) {
    const joined = texts.join('\n');
    const starts: number[] = [];
    texts.reduce((at, text) => {
        starts.push(at);
        return at + text.length + 1;
    }, 0);
    const pattern = new RegExp([...query.replace(/\s+/g, '')].map(escaped).join('\\s*'), 'giu');
    return [...joined.matchAll(pattern)].map((match) =>
        texts.flatMap((text, item) => {
            const start = starts[item] ?? 0;
            const from = Math.max(0, match.index - start);
            const to = Math.min(text.length, match.index + match[0].length - start);
            return to > from && text.slice(from, to).trim() ? [{ item, from, to }] : [];
        }),
    );
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export async function findOnPages(doc: PdfDocument, query: string, signal?: AbortSignal) {
    const found: FoundArea[][] = [];
    if (!query.trim()) return found;
    for (let number = 1; number <= doc.numPages; number++) {
        signal?.throwIfAborted();
        const page = await doc.getPage(number);
        const viewport = page.getViewport({ scale: 1 });
        const { items } = await page.getTextContent();
        const texts = items.filter((item): item is typeof item & Glyphs => 'str' in item);
        for (const pieces of piecesOf(
            texts.map((item) => item.str),
            query,
        )) {
            const areas = pieces.flatMap(({ item, from, to }): FoundArea[] => {
                const text = texts[item];
                if (!text) return [];
                const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = text.transform;
                const font = '100px Arial, sans-serif';
                const whole = emWidth(text.str, font) || 1;
                const part = (end: number) =>
                    (emWidth(text.str.slice(0, end), font) / whole) * text.width;
                const along = Math.hypot(a, b) || 1;
                const up = Math.hypot(c, d) || text.height || 1;
                const slack = from > 0 || to < text.str.length ? up * 0.08 : 0;
                const left = part(from) - slack;
                const right = part(to) + slack;
                const corners = [
                    [left, -0.25 * up],
                    [right, -0.25 * up],
                    [left, 0.95 * up],
                    [right, 0.95 * up],
                ].map(([x = 0, y = 0]) =>
                    viewport.convertToViewportPoint(
                        e + (a / along) * x + (c / up) * y,
                        f + (b / along) * x + (d / up) * y,
                    ),
                );
                const xs = corners.map(([x]) => clamp(Number(x) / viewport.width));
                const ys = corners.map(([, y]) => clamp(Number(y) / viewport.height));
                const x = Math.min(...xs);
                const y = Math.min(...ys);
                return [
                    {
                        page: number - 1,
                        x,
                        y,
                        width: Math.max(...xs) - x,
                        height: Math.max(...ys) - y,
                    },
                ];
            });
            if (areas.length) found.push(areas);
        }
    }
    return found;
}

console.assert(
    JSON.stringify(piecesOf(['Account', 'no. 12-34 is'], 'account no. 12-34')) ===
        '[[{"item":0,"from":0,"to":7},{"item":1,"from":0,"to":9}]]',
    'words split between runs of text are found',
);
