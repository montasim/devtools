import type { SettingField } from '@/lib/tool-settings';

const STEPS = 100;
const LETTERS = 20_000_000;

export type ValueChange = {
    from: unknown;
    to: unknown;
    shown: unknown;
    shows: unknown;
    at: number;
    restore?: (value: unknown) => void;
};
export type ValueStep = Record<string, ValueChange>;

export const plainText = (value: SettingField['i']) =>
    value === undefined || value === false ? '' : String(value);

export const isRealStep = (step: ValueStep) =>
    Object.values(step).some(({ shown, shows }) => shown !== shows);

const lettersIn = (value: unknown) => (typeof value === 'string' ? value.length : 0);

const sizeOf = (step: ValueStep) =>
    Object.values(step).reduce((sum, { from, to }) => sum + lettersIn(from) + lettersIn(to), 0);

export function newest(steps: ValueStep[], letters = LETTERS) {
    let left = letters;
    let first = steps.length;
    while (first > 0 && steps.length - first < STEPS) {
        left -= sizeOf(steps[first - 1] ?? {});
        if (left < 0 && first < steps.length) break;
        first -= 1;
    }
    return first ? steps.slice(first) : steps;
}

export function addChange(
    steps: ValueStep[],
    key: string,
    change: ValueChange,
    isJoined: boolean,
): ValueStep[] {
    const last = isJoined ? steps.at(-1) : undefined;
    if (!last) return newest([...steps, { [key]: change }]);
    const first = last[key] ?? change;
    return newest([
        ...steps.slice(0, -1),
        { ...last, [key]: { ...change, from: first.from, shown: first.shown } },
    ]);
}

const typed = addChange(
    addChange([], 'cash', { from: undefined, to: 5, shown: '', shows: '5', at: 1 }, false),
    'cash',
    { from: 5, to: 50, shown: '5', shows: '50', at: 2 },
    true,
);
console.assert(
    typed.length === 1 && typed[0]?.cash?.from === undefined && typed[0]?.cash?.to === 50,
    'typing in one box is one step back to the start',
);
console.assert(
    !isRealStep({ cash: { from: 5, to: 5, shown: '5', shows: '5', at: 1 } }),
    'a value typed back is not a step',
);
console.assert(
    newest(
        ['aa', 'bb', 'cc'].map((text) => ({
            a: { from: '', to: text, shown: '', shows: text, at: 1 },
        })),
        4,
    ).length === 2,
    'the oldest steps go first when long texts add up',
);
