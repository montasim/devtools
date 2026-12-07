import { type Change, type ChangeKind, escapeHtml, type Language } from '../engine';
import { colouredLines, INK, TOKEN_COLOURS, type Run } from './documents';

const MAX_LINES = 300;
const MUTED = '#64748b';

/** A card of the coloured code (window dots, file name, line numbers) as SVG. */
export function codeSvg(text: string, language: Language, filename: string, dark = false): string {
    return cardSvg(colouredLines(text, language), filename, dark);
}

/** Same colours as the Compare list: green added, rose removed, amber changed, sky reordered. */
const KIND_STYLE: Record<ChangeKind, { mark: string; label: string; color: string }> = {
    added: { mark: '+', label: 'Added', color: '#15803d' },
    removed: { mark: '−', label: 'Removed', color: '#be123c' },
    changed: { mark: '~', label: 'Changed', color: '#b45309' },
    moved: { mark: '↕', label: 'Reordered', color: '#0369a1' },
};

const show = (v: unknown) => JSON.stringify(v) ?? 'undefined';

/** The differences as a picture: one line per change, coloured by kind, with the before → after values. */
export function diffSvg(changes: Change[], filename: string): string {
    const lines: Run[][] = changes.map((c) => {
        const k = KIND_STYLE[c.kind];
        const runs: Run[] = [
            { text: `${k.mark} ${k.label.padEnd(9)} `, color: k.color },
            { text: c.path, color: INK },
        ];
        if (c.kind === 'added') runs.push({ text: `  ${show(c.to)}`, color: k.color });
        if (c.kind === 'removed') runs.push({ text: `  ${show(c.from)}`, color: k.color });
        if (c.kind === 'changed')
            runs.push(
                { text: `  ${show(c.from)}`, color: MUTED },
                { text: ' → ', color: MUTED },
                { text: show(c.to), color: k.color },
            );
        if (c.kind === 'moved') runs.push({ text: '  key order changed', color: MUTED });
        return runs;
    });
    return cardSvg(
        lines.length
            ? lines
            : [[{ text: 'No differences — both versions contain the same data.', color: MUTED }]],
        filename,
    );
}

/** Window-style card (dots, file name, line numbers) around coloured lines. */
function cardSvg(source: Run[][], filename: string, dark = false): string {
    const darkInk: Record<string, string> = {
        [INK]: '#e2e8f0',
        [TOKEN_COLOURS['tok-key']]: '#93c5fd',
        [TOKEN_COLOURS['tok-str']]: '#86efac',
        [TOKEN_COLOURS['tok-num']]: '#fcd34d',
        [TOKEN_COLOURS['tok-bool']]: '#c4b5fd',
        [TOKEN_COLOURS['tok-null']]: '#fda4af',
        [TOKEN_COLOURS['tok-punc']]: '#94a3b8',
    };
    let lines = source;
    const cut = lines.length > MAX_LINES ? lines.length - MAX_LINES : 0;
    if (cut)
        lines = [...lines.slice(0, MAX_LINES), [{ text: `… ${cut} more lines`, color: '#94a3b8' }]];
    const ch = 7.8;
    const lh = 22;
    const pad = 24;
    const gutter = 44;
    const longest = Math.max(...lines.map((r) => r.reduce((n, x) => n + x.text.length, 0)));
    const width = Math.min(2400, Math.max(480, Math.ceil(longest * ch) + gutter + pad * 2));
    const height = lines.length * lh + pad * 2 + 36;
    const body = lines
        .map((runs, i) => {
            const y = pad + 36 + (i + 1) * lh - 6;
            const code = runs
                .map(
                    (r) =>
                        `<tspan fill="${dark ? (darkInk[r.color] ?? r.color) : r.color}">${escapeHtml(r.text)}</tspan>`,
                )
                .join('');
            return `<text x="${pad + gutter}" y="${y}" xml:space="preserve">${code}</text><text x="${pad + gutter - 14}" y="${y}" text-anchor="end" fill="#94a3b8">${i < MAX_LINES ? i + 1 : ''}</text>`;
        })
        .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="JetBrains Mono, ui-monospace, Menlo, Consolas, monospace" font-size="13">
<rect width="100%" height="100%" rx="14" fill="${dark ? '#0f172a' : '#ffffff'}" stroke="${dark ? '#334155' : '#e2e8f0'}"/><circle cx="${pad + 6}" cy="${pad + 6}" r="6" fill="#fda4af"/><circle cx="${pad + 26}" cy="${pad + 6}" r="6" fill="#fcd34d"/><circle cx="${pad + 46}" cy="${pad + 6}" r="6" fill="#86efac"/>
<text x="${width - pad}" y="${pad + 10}" text-anchor="end" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="12">${escapeHtml(filename)}</text>${body}</svg>`;
}

/** Draw the SVG into a PNG, at 2× by default. */
export function svgToPng(svg: string, maxDimension?: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const scale = maxDimension
                ? Math.min(2, maxDimension / Math.max(img.width, img.height))
                : 2;
            const c = Object.assign(document.createElement('canvas'), {
                width: Math.max(1, Math.ceil(img.width * scale)),
                height: Math.max(1, Math.ceil(img.height * scale)),
            });
            const g = c.getContext('2d');
            if (!g) return reject(new Error('Couldn’t draw the image'));
            g.scale(scale, scale);
            g.drawImage(img, 0, 0);
            c.toBlob(
                (b) => (b ? resolve(b) : reject(new Error('Couldn’t draw the image'))),
                'image/png',
            );
        };
        img.onerror = () => reject(new Error('Couldn’t draw the image'));
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
}
