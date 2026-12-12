import type { ValueRow } from './components/kit';
import type { RegexWorkName } from './regex-work';

/*
 * What the Regex tester page computes: the page and its REST API (src/features/api/code-endpoints.ts)
 * both build their results here.
 */

export interface RegexMatch {
    text: string;
    index: number;
    groups: { name: string; value: string | undefined }[];
}

/** Longest a pattern may run on one call (API and AI workspace): one that backtracks forever is stopped. */
export const REGEX_TIMEOUT_MS = 1000;
export const REGEX_TIMEOUT_MESSAGE = `The pattern took longer than ${REGEX_TIMEOUT_MS / 1000} s on this text (it may backtrack too much); simplify it.`;

/** Runs one REGEX_WORK function by name off the main thread, under REGEX_TIMEOUT_MS. */
export type RegexRunner = (name: RegexWorkName, args: unknown[]) => Promise<unknown>;
let runner: RegexRunner | undefined;
/** The AI workspace's worker (ai/tool-commands/plan.ts); unset on the server, which uses vm. */
export const setRegexRunner = (r: RegexRunner) => {
    runner = r;
};
export const regexRunner = () => runner;

/** Most matches listed; past this the search stops. */
export const MATCH_LIMIT = 10_000;

/** Every match (or the first, without g); a zero-width match moves on by one so it can't loop. */
export function matchRegex(
    pattern: string,
    flags: string,
    text: string,
): { matches: RegexMatch[]; error: string } {
    let re: RegExp;
    try {
        re = new RegExp(pattern, flags);
    } catch (e) {
        return {
            matches: [],
            error: (e as Error).message.replace(/^Invalid regular expression: /, ''),
        };
    }
    const matches: RegexMatch[] = [];
    const take = (m: RegExpExecArray) =>
        matches.push({
            text: m[0],
            index: m.index,
            // Named groups by name (they have numbers too; listing both would repeat them)
            groups: m.groups
                ? Object.entries(m.groups).map(([name, value]) => ({ name, value }))
                : m.slice(1).map((value, i) => ({ name: String(i + 1), value })),
        });
    if (!flags.includes('g') && !flags.includes('y')) {
        const m = re.exec(text);
        if (m) take(m);
        return { matches, error: '' };
    }
    for (let m = re.exec(text); m; m = re.exec(text)) {
        take(m);
        if (m[0] === '') re.lastIndex++;
        if (matches.length >= MATCH_LIMIT) break;
    }
    return { matches, error: '' };
}

/** The text with the pattern replaced ($1, $<name>, $&), or null when it can't be. */
export function replaceRegex(
    pattern: string,
    flags: string,
    text: string,
    by: string,
    literal = false,
) {
    try {
        const expression = new RegExp(pattern, flags);
        return literal ? text.replace(expression, () => by) : text.replace(expression, by);
    } catch {
        return null;
    }
}

/** Characters with a meaning in a pattern. ('-' only matters in a class, and \- breaks the u flag.) */
export const escapeRegex = (s: string) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
export const unescapeRegex = (s: string) => s.replace(/\\([\\^$.*+?()[\]{}|/-])/g, '$1');

/** Escape: the pattern, as a JavaScript literal and as a string. Unescape: the text. */
export function escapeRows(text: string, mode: 'escape' | 'unescape'): ValueRow[] {
    if (!text) return [];
    if (mode === 'unescape') return [{ label: 'Text', value: unescapeRegex(text) }];
    const pattern = escapeRegex(text);
    return [
        { label: 'Pattern', value: pattern, detail: 'Matches the text exactly' },
        {
            label: 'Literal',
            value: `/${pattern.replace(/\//g, '\\/')}/`,
            detail: 'In JavaScript code',
        },
        { label: 'String', value: JSON.stringify(pattern), detail: 'For new RegExp(…)' },
    ];
}

const ESCAPES: Record<string, string> = {
    d: 'a digit',
    D: 'not a digit',
    w: 'a letter, digit or _',
    W: 'not a letter, digit or _',
    s: 'a space, tab or line break',
    S: 'not a space',
    b: 'a word boundary',
    B: 'not a word boundary',
    n: 'a line break',
    t: 'a tab',
};

function repeat(q: string) {
    if (q === '*') return 'any number of times';
    if (q === '+') return 'one or more times';
    if (q === '?') return 'optional';
    const [min, max] = q.slice(1, -1).split(',');
    if (max === undefined) return `${min} times`;
    return max === '' ? `${min} or more times` : `${min} to ${max} times`;
}

/** The pattern read token by token, in plain words (the regex tester's Explanation). */
export function explainRegex(pattern: string): { token: string; meaning: string }[] {
    const out: { token: string; meaning: string }[] = [];
    let i = 0;
    while (i < pattern.length) {
        const c = pattern[i];
        let token = c;
        let meaning: string;
        if (c === '\\') {
            token = pattern.slice(i, i + 2);
            meaning = ESCAPES[pattern[i + 1]] ?? `“${pattern[i + 1] ?? ''}” itself`;
        } else if (c === '[') {
            const end = pattern.indexOf(']', i + 2);
            token = pattern.slice(i, end < 0 ? undefined : end + 1);
            meaning = token.startsWith('[^')
                ? `one character not in ${token.slice(2, -1)}`
                : `one of ${token.slice(1, -1)}`;
        } else if (c === '(') {
            const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i));
            token = named ? named[0] : pattern.startsWith('(?:', i) ? '(?:' : '(';
            meaning = named
                ? `start of group “${named[1]}”, captured`
                : token === '(?:'
                  ? 'start of a group, not captured'
                  : 'start of a group, captured';
        } else if (c === ')') meaning = 'end of the group';
        else if (c === '.') meaning = 'any character';
        else if (c === '^') meaning = 'the start of the text (or line with m)';
        else if (c === '$') meaning = 'the end of the text (or line with m)';
        else if (c === '|') meaning = 'or';
        else meaning = `“${c}”`;
        i += token.length;
        const q = /^(\*|\+|\?|\{\d+(,\d*)?\})\??/.exec(pattern.slice(i));
        if (q) {
            token += q[0];
            meaning += `, ${repeat(q[1])}${q[0].endsWith('?') && q[0] !== '?' ? ', as few as possible' : ''}`;
            i += q[0].length;
        }
        // Runs of plain characters read as one literal
        const last = out[out.length - 1];
        if (
            last &&
            /^“.”$/.test(meaning) &&
            /^“.+”$/.test(last.meaning) &&
            !/[,]/.test(last.meaning)
        ) {
            last.token += token;
            last.meaning = `“${last.token}”`;
        } else out.push({ token, meaning });
    }
    return out;
}
