export type RegexJob = {
    kind: 'match' | 'split';
    text: string;
    source: string;
    flags: string;
    replacement?: string;
};

export type RegexGroup = { group: number; name?: string; value: string | null };
export type RegexMatch = { text: string; index: number; line: number; groups: RegexGroup[] };
export type MatchOutcome = {
    count: number;
    limited: boolean;
    groups: (string | null)[];
    matches: RegexMatch[];
    replaced?: string;
};
export type SplitOutcome = {
    count: number;
    limited: boolean;
    pieces: string[];
    separators: { text: string; index: number }[];
};
export type RegexOutcome =
    | { ok: true; result: MatchOutcome | SplitOutcome }
    | { ok: false; title: string; detail: string };

const MOST_MATCHES = 10_000;
const MOST_PIECES = 100_000;
const MOST_KEPT = 5_000_000;
const MOST_REPLACED = 50_000_000;

export const literalSource = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');

export function groupNames(source: string, nested: boolean) {
    const names: (string | null)[] = [];
    let depth = 0;
    for (let at = 0; at < source.length; at += 1) {
        const char = source[at];
        if (char === '\\') at += 1;
        else if (char === '[' && (nested || !depth)) depth += 1;
        else if (char === ']' && depth) depth -= 1;
        else if (char === '(' && !depth) {
            const name = /^\(\?<([^=!>][^>]*)>/.exec(source.slice(at, at + 200))?.[1];
            if (name) names.push(name);
            else if (source[at + 1] !== '?') names.push(null);
        }
    }
    return names;
}

const compile = (source: string, flags: string, every: boolean) =>
    new RegExp(source, every && !flags.includes('g') ? `${flags}g` : flags);

function* found(text: string, source: string, flags: string) {
    if (flags.includes('g')) {
        yield* text.matchAll(compile(source, flags, true));
        return;
    }
    const first = compile(source, flags, false).exec(text);
    if (first) yield first;
}

function lineCounter(text: string) {
    let line = 1;
    let at = 0;
    return (index: number) => {
        for (;;) {
            const next = text.indexOf('\n', at);
            if (next < 0 || next >= index) return line;
            line += 1;
            at = next + 1;
        }
    };
}

function replacedSize(text: string, replacement: string, count: number) {
    const around = replacement.match(/\$[`']/g)?.length ?? 0;
    const inside = replacement.match(/\$[&\d<]/g)?.length ?? 0;
    return count * (replacement.length + around * text.length) + (1 + inside) * text.length;
}

function matchText({ text, source, flags, replacement }: RegexJob): RegexOutcome {
    const names = groupNames(source, flags.includes('v'));
    const lineAt = lineCounter(text);
    const matches: RegexMatch[] = [];
    let count = 0;
    let kept = 0;
    for (const match of found(text, source, flags)) {
        count += 1;
        if (count > MOST_MATCHES || kept > MOST_KEPT) continue;
        kept += match.reduce((sum, part: string | undefined) => sum + (part?.length ?? 0), 0);
        matches.push({
            text: match[0],
            index: match.index,
            line: lineAt(match.index),
            groups: match.slice(1).map((value: string | undefined, at) => ({
                group: at + 1,
                ...(names[at] ? { name: names[at] } : {}),
                value: value ?? null,
            })),
        });
    }
    if (replacement !== undefined && replacedSize(text, replacement, count) > MOST_REPLACED)
        return {
            ok: false,
            title: 'The replaced text is too long',
            detail: 'It would be over 50 million characters. Use a shorter replacement or text.',
        };
    return {
        ok: true,
        result: {
            count,
            limited: matches.length < count,
            groups: names,
            matches,
            ...(replacement === undefined
                ? {}
                : { replaced: text.replace(new RegExp(source, flags), replacement) }),
        },
    };
}

function splitText({ text, source, flags }: RegexJob): RegexOutcome {
    const pieces: string[] = [];
    let count = 0;
    let kept = 0;
    for (const piece of text.split(new RegExp(source, flags)) as (string | undefined)[]) {
        if (piece === undefined) continue;
        count += 1;
        if (count > MOST_PIECES || kept > MOST_KEPT) continue;
        kept += piece.length;
        pieces.push(piece);
    }
    const separators: { text: string; index: number }[] = [];
    for (const match of text.matchAll(compile(source, flags.replace('y', ''), true))) {
        if (separators.length >= MOST_MATCHES) break;
        if (match[0]) separators.push({ text: match[0], index: match.index });
    }
    return {
        ok: true,
        result: { count, limited: pieces.length < count, pieces, separators },
    };
}

export function runRegexJob(job: RegexJob): RegexOutcome {
    try {
        return job.kind === 'split' ? splitText(job) : matchText(job);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return error instanceof SyntaxError
            ? { ok: false, title: 'Pattern can’t run', detail: reasonOf(message) }
            : { ok: false, title: 'The pattern couldn’t finish', detail: message };
    }
}

export function reasonOf(message: string) {
    const reason = message
        .replace(/^Invalid regular expression:?\s*/i, '')
        .replace(/^\/[\s\S]*\/[a-z]*:\s*/, '')
        .trim();
    return `${reason || 'Check its brackets and backslashes'}.`.replace(/\.\.$/, '.');
}

const outcome = (job: Partial<RegexJob> & Pick<RegexJob, 'text' | 'source'>) =>
    runRegexJob({ kind: 'match', flags: 'g', ...job }) as { ok: true; result: MatchOutcome };

console.assert(
    groupNames('(a)(?:b)(?<year>\\d)[(](?<=x)\\((?!z)(c)', false).join() === ',year,',
    'only capturing groups are counted',
);
console.assert(
    outcome({ text: 'a1\nb22', source: '(?<n>\\d+)' }).result.matches[1]?.line === 2 &&
        outcome({ text: 'aaa', source: 'a', flags: '' }).result.count === 1 &&
        outcome({ text: 'abc', source: '' }).result.count === 4,
    'matches carry lines, one without g, and empty matches end',
);
console.assert(
    outcome({ text: 'ada lovelace', source: '(\\w+) (\\w+)', replacement: '$2, $1' }).result
        .replaced === 'lovelace, ada',
    'the replacement can use groups',
);
console.assert(
    !runRegexJob({ kind: 'match', text: '', source: '(', flags: 'g' }).ok &&
        !runRegexJob({
            kind: 'match',
            text: 'x'.repeat(20000),
            source: 'x',
            flags: 'g',
            replacement: "$'",
        }).ok,
    'a bad pattern and a huge result are reported',
);
