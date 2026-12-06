import type { Json } from './types';

export interface ParseError {
    kind?: 'unsupported-format';
    line: number;
    col: number;
    /** The engine's own message, shortened ("Expected double-quoted property name"). */
    message: string;
    /** A plain-English fix, or empty when there is no specific suggestion. */
    hint: string;
}

export const PDF_JSON_ERROR = 'This is a PDF document. The JSON tool can only read JSON.';
export const PDF_JSON_HINT = 'Open the original file in PDF tools.';
export const isPdfText = (text: string) => /^\s*%PDF-/.test(text);

export type ParseResult =
    | { ok: true; value: Json }
    | { ok: false; empty: true }
    | { ok: false; empty?: false; error: ParseError };

function lineColFromPos(text: string, pos: number) {
    const before = text.slice(0, pos);
    return { line: before.split('\n').length, col: pos - before.lastIndexOf('\n') };
}

/** Rules of thumb that turn the most common mistakes into one actionable sentence. */
export function friendlyHint(text: string, line: number): string {
    const lines = text.split('\n');
    const src = lines[line - 1] ?? '';
    const prev =
        lines
            .slice(0, line - 1)
            .reverse()
            .find((l) => l.trim()) ?? '';
    if (/,\s*,/.test(src)) return 'There are two commas in a row — remove one of them.';
    if (/,\s*[}\]]/.test(src) || (/,\s*$/.test(prev) && /^\s*[}\]]/.test(src)))
        return 'Remove the trailing comma before the closing bracket.';
    if (/'[^']*'\s*:/.test(src) || /:\s*'[^']*'/.test(src))
        return 'JSON needs double quotes ("), not single quotes (\').';
    if (/^\s*[A-Za-z_$][\w$]*\s*:/.test(src))
        return 'Keys must be wrapped in double quotes, e.g. "name": …';
    if (/"\s*$/.test(prev.trim()) || /[\d\]}el]\s*$/.test(prev.trim()))
        return 'A comma is probably missing at the end of the previous line.';
    if (/\/\/|\/\*/.test(src)) return 'Comments are not allowed in JSON.';
    return '';
}

/** JSON.parse with a line, column and human hint on failure. */
export function parseJson(text: string): ParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    try {
        return { ok: true, value: JSON.parse(text) as Json };
    } catch (e) {
        const msg = String((e as Error).message);
        const first = text.search(/\S/);
        if (isPdfText(text)) {
            return {
                ok: false,
                error: {
                    ...lineColFromPos(text, first),
                    kind: 'unsupported-format',
                    message: PDF_JSON_ERROR,
                    hint: PDF_JSON_HINT,
                },
            };
        }
        const lc = msg.match(/line (\d+) column (\d+)/);
        const pos = msg.match(/position (\d+)/);
        // Some browsers omit the position when the first character cannot start a JSON value.
        const fallback = /[{"\[0-9tfn-]/.test(text[first]) ? text.length : first;
        const { line, col } = lc
            ? { line: +lc[1], col: +lc[2] }
            : lineColFromPos(text, pos ? +pos[1] : fallback);
        const message = msg
            .replace(/^JSON\.parse: /, '')
            .replace(/ in JSON.*$/, '')
            .replace(/\s*\(line \d+ column \d+\)/, '');
        return { ok: false, error: { line, col, message, hint: friendlyHint(text, line) } };
    }
}
