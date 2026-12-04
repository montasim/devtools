/**
 * Semver: npm's own `semver` package, so ranges, sorting and bumps match npm exactly.
 */
import {
    compare,
    inc,
    maxSatisfying,
    parse,
    Range,
    type ReleaseType,
    satisfies,
    type SemVer,
} from 'semver';

const MAX_LIST = 5000;

function versionOf(text: string): SemVer {
    const v = parse(text.trim());
    if (!v)
        throw new Error(
            text.trim()
                ? `“${text.trim()}” isn’t a version: use major.minor.patch, like 1.4.2 or 2.0.0-beta.1`
                : 'Enter a version, like 1.4.2',
        );
    return v;
}

/** A range in npm's words, or an error message. */
export function rangeOf(text: string): { range: Range } | { error: string } {
    try {
        return { range: new Range(text.trim()) };
    } catch {
        return { error: `“${text.trim()}” isn’t a range: try ^1.2.0, ~1.4, >=2 <3 or 1.x` };
    }
}

export const BUMPS = [
    'major',
    'minor',
    'patch',
    'premajor',
    'preminor',
    'prepatch',
    'prerelease',
] as const;
export type Bump = (typeof BUMPS)[number];

export function bump(versionText: string, kind: Bump, preid = ''): string {
    const v = versionOf(versionText);
    const next = inc(v.version, kind as ReleaseType, {}, preid.trim() || undefined);
    if (!next) throw new Error(`Can’t bump ${v.version} by ${kind}`);
    return next;
}

export interface Checked {
    version: string;
    major: number;
    minor: number;
    patch: number;
    prerelease: string;
    build: string;
    /** Null when no range was given. */
    range: string | null;
    /** The range written out as comparators (^1.2.0 → >=1.2.0 <2.0.0-0). */
    rangeMeans: string | null;
    satisfies: boolean | null;
    next: { major: string; minor: string; patch: string; prerelease: string };
}

/** A version taken apart, its next versions, and whether it is in the range (when one is given). */
export function check(versionText: string, rangeText = ''): Checked {
    const v = versionOf(versionText);
    let range: Range | null = null;
    if (rangeText.trim()) {
        const r = rangeOf(rangeText);
        if ('error' in r) throw new Error(r.error);
        range = r.range;
    }
    return {
        version: v.version,
        major: v.major,
        minor: v.minor,
        patch: v.patch,
        prerelease: v.prerelease.join('.'),
        build: v.build.join('.'),
        range: range ? rangeText.trim() : null,
        rangeMeans: range ? range.range || '*' : null,
        satisfies: range ? satisfies(v, range) : null,
        next: {
            major: inc(v.version, 'major')!,
            minor: inc(v.version, 'minor')!,
            patch: inc(v.version, 'patch')!,
            prerelease: inc(v.version, 'prerelease')!,
        },
    };
}

export interface Sorted {
    /** The versions as written, in order. */
    sorted: string[];
    /** Lines that aren't versions, as written. */
    invalid: string[];
    /** With a range: the versions in it, in the same order. */
    matching: string[] | null;
    /** With a range: the highest version in it (what npm would install). */
    highest: string | null;
}

/** Sort versions (one per line, or separated by commas or spaces), and find the best match for a range. */
export function sortVersions(
    text: string,
    { order = 'desc', range: rangeText = '' }: { order?: 'asc' | 'desc'; range?: string } = {},
): Sorted {
    const items = text
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    if (items.length > MAX_LIST)
        throw new Error(`Up to ${MAX_LIST.toLocaleString('en-US')} versions at a time`);
    const good: { text: string; v: SemVer }[] = [];
    const invalid: string[] = [];
    for (const t of items) {
        const v = parse(t);
        if (v) good.push({ text: t, v });
        else invalid.push(t);
    }
    good.sort((a, b) => (order === 'asc' ? 1 : -1) * compare(a.v, b.v));
    let matching: string[] | null = null;
    let highest: string | null = null;
    if (rangeText.trim()) {
        const r = rangeOf(rangeText);
        if ('error' in r) throw new Error(r.error);
        matching = good.filter((g) => satisfies(g.v, r.range)).map((g) => g.text);
        const best = maxSatisfying(
            good.map((g) => g.v),
            r.range,
        );
        highest = best ? good.find((g) => compare(g.v, best) === 0)!.text : null;
    }
    return { sorted: good.map((g) => g.text), invalid, matching, highest };
}
