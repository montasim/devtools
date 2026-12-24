export const DIM = 384;
export const MEANING_MAX_LINES = 1000;

export type Closeness = 'Loose' | 'Balanced' | 'Close';
const GROUP_AT: Record<Closeness, number> = { Loose: 0.3, Balanced: 0.4, Close: 0.55 };
const PAIR_AT: Record<Closeness, number> = { Loose: 0.5, Balanced: 0.6, Close: 0.75 };

const row = (v: Float32Array, i: number) => v.subarray(i * DIM, (i + 1) * DIM);

function cosine(a: Float32Array, b: Float32Array) {
    let s = 0;
    for (let d = 0; d < DIM; d++) s += (a[d] ?? 0) * (b[d] ?? 0);
    return s;
}

function normalize(v: Float32Array) {
    const n = Math.hypot(...v) || 1;
    for (let d = 0; d < v.length; d++) v[d] = (v[d] ?? 0) / n;
    return v;
}

export function meaningLines(text: string) {
    return [...new Set(text.split(/\r?\n/).map((line) => line.trim()))].filter(Boolean);
}

export type MeaningGroup = { label: string; lines: string[] };

export function groupByMeaning(lines: string[], vectors: Float32Array, closeness: Closeness) {
    const at = GROUP_AT[closeness];
    const groups: { members: number[]; sum: Float32Array; centre: Float32Array }[] = [];
    lines.forEach((_, i) => {
        const v = row(vectors, i);
        let best: (typeof groups)[number] | undefined;
        let bestScore = at;
        for (const group of groups) {
            const score = cosine(v, group.centre);
            if (score >= bestScore) [best, bestScore] = [group, score];
        }
        if (!best) groups.push({ members: [i], sum: v.slice(), centre: v.slice() });
        else {
            best.members.push(i);
            for (let d = 0; d < DIM; d++) best.sum[d] = (best.sum[d] ?? 0) + (v[d] ?? 0);
            best.centre = normalize(best.sum.slice());
        }
    });
    return groups
        .map((group): MeaningGroup => {
            const label = group.members.reduce((a, b) =>
                cosine(row(vectors, b), group.centre) > cosine(row(vectors, a), group.centre)
                    ? b
                    : a,
            );
            return {
                label: lines[label] ?? '',
                lines: group.members.map((i) => lines[i] ?? ''),
            };
        })
        .sort((a, b) => b.lines.length - a.lines.length);
}

export type MeaningPair = { a: string; b: string; score: number };

export function similarPairs(lines: string[], vectors: Float32Array, closeness: Closeness) {
    const at = PAIR_AT[closeness];
    const pairs: MeaningPair[] = [];
    for (let i = 0; i < lines.length; i++)
        for (let j = i + 1; j < lines.length; j++) {
            const score = cosine(row(vectors, i), row(vectors, j));
            if (score >= at)
                pairs.push({
                    a: lines[i] ?? '',
                    b: lines[j] ?? '',
                    score: Math.round(score * 100),
                });
        }
    return pairs.sort((x, y) => y.score - x.score);
}

export const STOP_WORDS = new Set(
    'a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my no not of on or our she so than that the their them then there these they this to too us was we were what when where which who why will with would you your also get gets got just make makes made more most still turn turns very while'.split(
        ' ',
    ),
);

export function phraseCandidates(text: string, limit = 300) {
    const counts = new Map<string, number>();
    for (const sentence of text.toLowerCase().split(/[.,!?;:()\n]+/)) {
        const words = sentence.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
        for (let n = 1; n <= 3; n++)
            for (let i = 0; i + n <= words.length; i++) {
                const span = words.slice(i, i + n);
                if (STOP_WORDS.has(span[0] ?? '') || STOP_WORDS.has(span[n - 1] ?? '')) continue;
                if (n === 1 && (span[0] ?? '').length < 3) continue;
                const phrase = span.join(' ');
                counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
            }
    }
    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length)
        .slice(0, limit)
        .map(([phrase]) => phrase);
}

export function textChunks(text: string, max = 64) {
    return text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean)
        .slice(0, max);
}

const shareWord = (a: string, b: string) => a.split(' ').some((w) => b.split(' ').includes(w));

export type KeyPhrase = { phrase: string; score: number };

export function keyPhrases(
    candidates: string[],
    candidateVectors: Float32Array,
    chunkVectors: Float32Array,
    chunks: number,
    count: number,
): KeyPhrase[] {
    const doc = new Float32Array(DIM);
    for (let i = 0; i < chunks; i++) {
        const v = row(chunkVectors, i);
        for (let d = 0; d < DIM; d++) doc[d] = (doc[d] ?? 0) + (v[d] ?? 0);
    }
    normalize(doc);
    const relevance = candidates.map((_, i) => cosine(row(candidateVectors, i), doc));
    const chosen: number[] = [];
    const left = new Set(candidates.map((_, i) => i));
    while (chosen.length < count && left.size) {
        let best = -1;
        let bestScore = -Infinity;
        for (const i of left) {
            const overlap = chosen.length
                ? Math.max(
                      ...chosen.map((k) =>
                          cosine(row(candidateVectors, i), row(candidateVectors, k)),
                      ),
                  )
                : 0;
            const score = 0.7 * (relevance[i] ?? 0) - 0.3 * overlap;
            if (score > bestScore) [best, bestScore] = [i, score];
        }
        chosen.push(best);
        left.delete(best);
        for (const i of left)
            if (shareWord(candidates[i] ?? '', candidates[best] ?? '')) left.delete(i);
    }
    const found = chosen.map((i) => ({
        phrase: candidates[i] ?? '',
        score: Math.round((relevance[i] ?? 0) * 100),
    }));
    const strong = found.filter((phrase) => phrase.score >= 25);
    return strong.length ? strong : found.slice(0, 1);
}

const unit = (...values: number[]) => {
    const v = new Float32Array(DIM);
    values.forEach((value, d) => (v[d] = value));
    return normalize(v);
};
const vectorsOf = (...rows: Float32Array[]) => {
    const out = new Float32Array(rows.length * DIM);
    rows.forEach((v, i) => out.set(v, i * DIM));
    return out;
};
const sample = vectorsOf(unit(1, 0.1), unit(0, 1), unit(1, 0.2));

console.assert(
    meaningLines(' a \n\nb\na').join('|') === 'a|b',
    'meaning lines are trimmed, unique and not empty',
);
console.assert(
    groupByMeaning(['x', 'y', 'z'], sample, 'Balanced')
        .map((group) => group.lines.join('+'))
        .join('|') === 'x+z|y',
    'lines with close vectors share a group, largest first',
);
console.assert(
    similarPairs(['x', 'y', 'z'], sample, 'Close')
        .map((pair) => `${pair.a}~${pair.b}`)
        .join('|') === 'x~z',
    'only close pairs are kept',
);
console.assert(
    phraseCandidates('The solar panels. Solar panels work.')[0] === 'solar panels',
    'phrases skip stop words and count repeats',
);
