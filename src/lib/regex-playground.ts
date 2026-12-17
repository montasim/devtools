import type { Segment } from '@/lib/regex-run';

export type PlayMatch = { value: string; line: number; groups: string[]; replaced: string };
export type PlayRun = { lines: Segment[][]; matches: PlayMatch[]; groups: number; error?: string };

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

export function playRegex(
    text: string,
    pattern: string,
    flags: string,
    replacement: string,
): PlayRun {
    let re: RegExp;
    try {
        re = new RegExp(pattern, flags);
    } catch (error) {
        return {
            lines: highlight(text, []),
            matches: [],
            groups: 0,
            error: error instanceof Error ? error.message : String(error),
        };
    }
    const single = new RegExp(pattern, flags.replace('g', ''));
    const found = (re.global ? [...text.matchAll(re)] : [re.exec(text)]).filter(
        (m): m is RegExpExecArray => m !== null && m[0].length > 0,
    );
    return {
        lines: highlight(
            text,
            found.map((m) => [m.index, m.index + m[0].length]),
        ),
        matches: found.map((m) => ({
            value: m[0],
            line: text.slice(0, m.index).split('\n').length,
            groups: m.slice(1).map((group) => group ?? ''),
            replaced: m[0].replace(single, replacement),
        })),
        groups: (new RegExp(`${pattern}|`).exec('')?.length ?? 1) - 1,
    };
}

const SAMPLE = 'a 555-0172\nb 555-0199';
console.assert(playRegex(SAMPLE, '(\\d{3})-(\\d{4})', 'g', '').matches.length === 2, 'g finds all');
console.assert(playRegex(SAMPLE, '(\\d{3})-(\\d{4})', '', '').matches.length === 1, 'no g: first');
console.assert(
    playRegex(SAMPLE, '(\\d{3})-(\\d{4})', 'g', '($1) $2').matches[1]?.replaced === '(555) 0199',
    'replacement uses groups',
);
console.assert(playRegex('Ab', 'a', 'g', '').matches.length === 0, 'case sensitive');
console.assert(playRegex('Ab', 'a', 'gi', '').matches.length === 1, 'i ignores case');
console.assert(playRegex('a', '(', 'g', '').error !== undefined, 'bad pattern reports');
