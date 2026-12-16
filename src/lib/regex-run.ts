export type Segment = { text: string; match: boolean };
export type RegexRun = {
    lines: Segment[][];
    items: { value: string; detail: string }[];
    summary: string;
    error?: string;
};

function compile(pattern: string, flags: string) {
    const clean = [...new Set(flags.replace(/[^dgimsuy]/g, ''))].join('');
    const ignored = [...new Set(flags.replace(/[dgimsuy\s]/g, ''))].join(' ');
    return {
        re: new RegExp(pattern, clean.includes('g') ? clean : `${clean}g`),
        note: ignored ? ` · ignored flags ${ignored}` : '',
    };
}

function highlight(text: string, spans: [number, number][]) {
    const lines: Segment[][] = [[]];
    let at = 0;
    const push = (part: string, match: boolean) =>
        part.split('\n').forEach((piece, i) => {
            if (i) lines.push([]);
            if (piece) lines[lines.length - 1]?.push({ text: piece, match });
        });
    for (const [start, end] of spans) {
        push(text.slice(at, start), false);
        push(text.slice(start, end), true);
        at = end;
    }
    push(text.slice(at), false);
    return lines;
}

const lineOf = (text: string, index: number) => text.slice(0, index).split('\n').length;

export function runRegex(
    mode: 'split' | 'extract',
    text: string,
    pattern: string,
    flags: string,
    group = 0,
): RegexRun {
    let re: RegExp;
    let note = '';
    try {
        ({ re, note } = compile(pattern, flags));
    } catch (error) {
        return {
            lines: highlight(text, []),
            items: [],
            summary: 'Pattern can’t run',
            error: error instanceof Error ? error.message : String(error),
        };
    }
    if (!pattern)
        return { lines: highlight(text, []), items: [], summary: 'Type a pattern to start' };
    const matches = [...text.matchAll(re)].filter((m) => m[0].length > 0);
    const spans = matches.map((m): [number, number] => [m.index, m.index + m[0].length]);
    if (mode === 'split') {
        const pieces = text.split(re).filter((piece) => piece !== undefined);
        return {
            lines: highlight(text, spans),
            items: pieces.map((piece, i) => ({
                value: piece || '(empty)',
                detail: `Piece ${i + 1} · ${piece.length} characters`,
            })),
            summary: `${pieces.length} pieces · ${matches.length} separators${note}`,
        };
    }
    const values = matches.map((m) => m[group] ?? '');
    const groups = (new RegExp(`${pattern}|`).exec('')?.length ?? 1) - 1;
    const missing = group > groups;
    return {
        lines: highlight(text, spans),
        items: matches.map((m, i) => ({
            value: values[i] || '(no group)',
            detail: `Line ${lineOf(text, m.index)}${group ? ` · group ${group}` : ' · whole match'}`,
        })),
        summary: missing
            ? `The pattern has no group ${group}`
            : `${matches.length} matches · ${new Set(values).size} unique${group ? ` · group ${group}` : ''}${note}`,
    };
}

console.assert(
    runRegex('split', 'a,b,,c', ',', 'g').items.length === 4,
    'split keeps empty pieces',
);
console.assert(
    runRegex('extract', 'x=12 y=7', '(\\w)=(\\d+)', 'g', 2)
        .items.map((i) => i.value)
        .join() === '12,7',
    'extract group 2',
);
console.assert(runRegex('extract', 'a', '(', 'g').error !== undefined, 'bad pattern reports');
