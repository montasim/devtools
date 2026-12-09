/**
 * Text tools that work by meaning, over vectors from the search model (normalized, DIM numbers a
 * row). Pure: the page embeds, these decide.
 */
export const DIM = 384;
/** Lines one run takes: grouping and pairing compare every line with the others. */
export const MEANING_MAX_LINES = 1000;

export type Closeness = 'Loose' | 'Balanced' | 'Close';
export const CLOSENESS: readonly Closeness[] = ['Loose', 'Balanced', 'Close'];
/** Cosine similarity needed (all-MiniLM, measured: same-topic lines 0.3–0.65, unrelated up to ~0.35). */
const GROUP_AT: Record<Closeness, number> = { Loose: 0.3, Balanced: 0.4, Close: 0.55 };
const PAIR_AT: Record<Closeness, number> = { Loose: 0.5, Balanced: 0.6, Close: 0.75 };

const row = (v: Float32Array, i: number) => v.subarray(i * DIM, (i + 1) * DIM);
export function cosine(a: Float32Array, b: Float32Array) {
    let s = 0;
    for (let d = 0; d < DIM; d++) s += a[d] * b[d];
    return s;
}
function normalize(v: Float32Array) {
    const n = Math.hypot(...v) || 1;
    for (let d = 0; d < v.length; d++) v[d] /= n;
    return v;
}

/** The non-empty, trimmed lines, each once, in order. */
export function meaningLines(text: string) {
    return [...new Set(text.split(/\r?\n/).map((l) => l.trim()))].filter(Boolean);
}

export interface Group {
    /** The line closest to the group's centre, standing for it. */
    label: string;
    lines: string[];
}

/** Lines into groups of similar meaning: each joins the closest group or starts one. Largest first. */
export function groupByMeaning(lines: string[], vectors: Float32Array, closeness: Closeness) {
    const at = GROUP_AT[closeness];
    const groups: { members: number[]; sum: Float32Array; centre: Float32Array }[] = [];
    lines.forEach((_, i) => {
        const v = row(vectors, i);
        let best = -1;
        let bestScore = at;
        groups.forEach((g, k) => {
            const score = cosine(v, g.centre);
            if (score >= bestScore) [best, bestScore] = [k, score];
        });
        if (best < 0) groups.push({ members: [i], sum: v.slice(), centre: v.slice() });
        else {
            const g = groups[best];
            g.members.push(i);
            for (let d = 0; d < DIM; d++) g.sum[d] += v[d];
            g.centre = normalize(g.sum.slice());
        }
    });
    return groups
        .map((g): Group => {
            const label = g.members.reduce((a, b) =>
                cosine(row(vectors, b), g.centre) > cosine(row(vectors, a), g.centre) ? b : a,
            );
            return { label: lines[label], lines: g.members.map((i) => lines[i]) };
        })
        .sort((a, b) => b.lines.length - a.lines.length);
}

export interface Pair {
    a: string;
    b: string;
    /** 0–100 */
    score: number;
}

/** Pairs of lines that say nearly the same thing, closest first. */
export function similarPairs(lines: string[], vectors: Float32Array, closeness: Closeness) {
    const at = PAIR_AT[closeness];
    const pairs: Pair[] = [];
    for (let i = 0; i < lines.length; i++)
        for (let j = i + 1; j < lines.length; j++) {
            const score = cosine(row(vectors, i), row(vectors, j));
            if (score >= at)
                pairs.push({ a: lines[i], b: lines[j], score: Math.round(score * 100) });
        }
    return pairs.sort((x, y) => y.score - x.score);
}

const STOP = new Set(
    'a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my no not of on or our she so than that the their them then there these they this to too us was we were what when where which who why will with would you your also get gets got just make makes made more most still turn turns very while'.split(
        ' ',
    ),
);

/** Phrases of one to three words that could name what the text is about, most frequent first. */
export function phraseCandidates(text: string, limit = 300) {
    const counts = new Map<string, number>();
    for (const sentence of text.toLowerCase().split(/[.,!?;:()\n]+/)) {
        const words = sentence.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
        for (let n = 1; n <= 3; n++)
            for (let i = 0; i + n <= words.length; i++) {
                const span = words.slice(i, i + n);
                if (STOP.has(span[0]) || STOP.has(span[n - 1])) continue;
                if (n === 1 && span[0].length < 3) continue;
                const phrase = span.join(' ');
                counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
            }
    }
    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length)
        .slice(0, limit)
        .map(([phrase]) => phrase);
}

/** Sentences to embed for the text's overall meaning (the model reads ~256 word pieces at once). */
export function textChunks(text: string, max = 64) {
    const sentences = text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
    return sentences.slice(0, max);
}

// "budget" after "budget report", or "rooftop solar" after "solar panels", adds little
const shareWord = (a: string, b: string) => a.split(' ').some((w) => b.split(' ').includes(w));

/**
 * The candidates closest to the text's meaning (the mean of its chunk vectors), picked so each new
 * one also differs from those already chosen (maximal marginal relevance).
 */
export function keyPhrases(
    candidates: string[],
    candidateVectors: Float32Array,
    chunkVectors: Float32Array,
    chunks: number,
    count: number,
) {
    const doc = new Float32Array(DIM);
    for (let i = 0; i < chunks; i++) {
        const v = row(chunkVectors, i);
        for (let d = 0; d < DIM; d++) doc[d] += v[d];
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
            const score = 0.7 * relevance[i] - 0.3 * overlap;
            if (score > bestScore) [best, bestScore] = [i, score];
        }
        chosen.push(best);
        left.delete(best);
        for (const i of left) if (shareWord(candidates[i], candidates[best])) left.delete(i);
    }
    const found = chosen.map((i) => ({
        phrase: candidates[i],
        score: Math.round(relevance[i] * 100),
    }));
    // below ~25% a phrase is a word from the text, not what it is about
    const strong = found.filter((k) => k.score >= 25);
    return strong.length ? strong : found.slice(0, 1);
}
