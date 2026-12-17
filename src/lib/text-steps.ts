type Step = { stage: number; run: (lines: string[]) => string[] };

const compare = (a: string, b: string) => a.localeCompare(b);

export const TEXT_STEPS: Record<string, Step> = {
    Trim: { stage: 0, run: (lines) => lines.map((line) => line.trim()) },
    Lowercase: { stage: 1, run: (lines) => lines.map((line) => line.toLowerCase()) },
    Uppercase: { stage: 1, run: (lines) => lines.map((line) => line.toUpperCase()) },
    'Remove empty lines': { stage: 2, run: (lines) => lines.filter((line) => line.trim()) },
    'Remove duplicates': { stage: 3, run: (lines) => [...new Set(lines)] },
    'Sort A–Z': { stage: 4, run: (lines) => [...lines].sort(compare) },
    'Sort Z–A': { stage: 4, run: (lines) => [...lines].sort((a, b) => compare(b, a)) },
    'Reverse lines': { stage: 5, run: (lines) => [...lines].reverse() },
};

export function stepsMatching(query: string, chosen: string[]) {
    const word = query.trim().toLowerCase();
    return Object.keys(TEXT_STEPS).filter(
        (name) => !chosen.includes(name) && (!word || name.toLowerCase().includes(word)),
    );
}

export function runSteps(lines: string[], steps: string[]) {
    return steps
        .flatMap((name) => {
            const step = TEXT_STEPS[name];
            return step ? [step] : [];
        })
        .sort((a, b) => a.stage - b.stage)
        .reduce((text, step) => step.run(text), lines);
}

const INPUT = ['pear  ', 'apple', 'pear', '  fig', 'apple'];
console.assert(
    runSteps(INPUT, ['Sort A–Z', 'Remove duplicates', 'Trim']).join() === 'apple,fig,pear',
    'steps run trim, dedupe, sort',
);
console.assert(runSteps(INPUT, []).length === 5, 'no steps keeps the text');
console.assert(stepsMatching('sort', ['Sort A–Z']).join() === 'Sort Z–A', 'match skips chosen');
console.assert(stepsMatching('zzz', []).length === 0, 'no match');
