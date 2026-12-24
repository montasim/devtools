export type MeaningPick = { phrase: number; candidate: number; score: number };

export const SETTING_FLOOR = 0.5;
export const SETTING_MARGIN = 0.08;

export function cosineOf(a: ArrayLike<number>, b: ArrayLike<number>) {
    let dot = 0;
    let left = 0;
    let right = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
        const x = a[i] ?? 0;
        const y = b[i] ?? 0;
        dot += x * y;
        left += x * x;
        right += y * y;
    }
    return left && right ? dot / Math.sqrt(left * right) : 0;
}

export function clearPick(
    scores: number[],
    groups: string[],
    floor = SETTING_FLOOR,
    margin = SETTING_MARGIN,
): { candidate: number; score: number } | undefined {
    let best = -1;
    scores.forEach((score, index) => {
        if (best < 0 || score > (scores[best] ?? -Infinity)) best = index;
    });
    const top = scores[best];
    if (best < 0 || top === undefined || top < floor) return undefined;
    const rival = Math.max(
        -Infinity,
        ...scores.filter((_, index) => groups[index] !== groups[best]),
    );
    return top - rival >= margin ? { candidate: best, score: top } : undefined;
}

export function pickMeanings(
    phrases: ArrayLike<number>[],
    candidates: ArrayLike<number>[],
    groups: string[],
    keys: string[],
    floor = SETTING_FLOOR,
    margin = SETTING_MARGIN,
): MeaningPick[] {
    const picks = phrases.flatMap((vector, phrase) => {
        const pick = clearPick(
            candidates.map((candidate) => cosineOf(vector, candidate)),
            groups,
            floor,
            margin,
        );
        return pick ? [{ phrase, ...pick }] : [];
    });
    return picks
        .sort((a, b) => b.score - a.score)
        .filter(
            (pick, index, all) =>
                all.findIndex((other) => keys[other.candidate] === keys[pick.candidate]) === index,
        );
}

console.assert(
    Math.abs(cosineOf([1, 0], [1, 0]) - 1) < 1e-9 &&
        Math.abs(cosineOf([1, 0], [0, 1])) < 1e-9 &&
        cosineOf([0, 0], [1, 0]) === 0,
    'cosine of the same direction is 1, of a right angle 0',
);
console.assert(
    clearPick([0.71, 0.4, 0.3], ['a', 'b', 'c'])?.candidate === 0 &&
        clearPick([0.71, 0.68], ['a', 'b']) === undefined &&
        clearPick([0.41, 0.1], ['a', 'b']) === undefined &&
        clearPick([0.71, 0.69, 0.2], ['a', 'a', 'b'])?.score === 0.71,
    'a match needs the floor and a margin over other settings, not over its own texts',
);
console.assert(
    JSON.stringify(
        pickMeanings(
            [
                [1, 0, 0],
                [0.9, 0.1, 0],
                [0, 0, 1],
            ],
            [
                [1, 0, 0],
                [0, 1, 0],
            ],
            ['order:length', 'descending'],
            ['order', 'descending'],
        ).map((pick) => [pick.phrase, pick.candidate]),
    ) === '[[0,0]]',
    'each setting is read once, from its clearest phrase, and an unrelated phrase reads nothing',
);
