import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';
import { readSetting } from '@/stores/settings';

const NAME = 'devtools.learnt-choices';
const MAX_CHOICES = 200;
const LEARN_KEY = 'AI workspace: Learn from my choices in the AI workspace';
const SIMILAR = 0.5;
const SKIP = new Set([
    'the',
    'and',
    'this',
    'that',
    'these',
    'with',
    'for',
    'from',
    'into',
    'please',
    'make',
    'can',
    'you',
    'my',
    'it',
    'to',
    'a',
    'an',
    'of',
    'on',
    'in',
]);

export type LearntChoice = { words: string[]; tool: string };

export function requestWords(text: string) {
    return [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])]
        .filter((word) => !SKIP.has(word))
        .sort();
}

function likeness(a: string[], b: string[]) {
    const shared = a.filter((word) => b.includes(word)).length;
    const all = new Set([...a, ...b]).size;
    return all ? shared / all : 0;
}

export function learntTool(choices: LearntChoice[], text: string) {
    const words = requestWords(text);
    let best: { tool: string; score: number } | undefined;
    for (const choice of choices) {
        const score = likeness(words, choice.words);
        if (score >= SIMILAR && (!best || score > best.score)) best = { tool: choice.tool, score };
    }
    return best?.tool;
}

export const putFirst = (hits: string[], tool: string | undefined) =>
    tool ? [tool, ...hits.filter((id) => id !== tool)] : hits;

console.assert(
    requestWords('Make this UPPERCASE, please').join() === 'uppercase',
    'only the request words are kept',
);
console.assert(
    learntTool([{ words: ['frame', 'picture'], tool: 'add-border' }], 'Frame the picture') ===
        'add-border' &&
        learntTool([{ words: ['frame', 'picture'], tool: 'add-border' }], 'Sort lines') ===
            undefined,
    'a similar request finds the tool picked before',
);
console.assert(putFirst(['a', 'b'], 'b').join() === 'b,a', 'the learnt tool goes first');

type LearntState = {
    choices: LearntChoice[];
    learn: (text: string, tool: string) => void;
    clear: () => void;
};

export const learning = () => readSetting<boolean>(LEARN_KEY, true) !== false;

export const useLearntChoices = create<LearntState>()(
    persist(
        (set) => ({
            choices: [],
            learn: (text, tool) => {
                const words = requestWords(text);
                if (!words.length || !learning()) return;
                const key = words.join(' ');
                set((state) => ({
                    choices: [
                        { words, tool },
                        ...state.choices.filter((choice) => choice.words.join(' ') !== key),
                    ].slice(0, MAX_CHOICES),
                }));
            },
            clear: () => set({ choices: [] }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<LearntState, 'choices'>>(),
            partialize: (state) => ({ choices: state.choices }),
        },
    ),
);

followOtherTabs(NAME, useLearntChoices.persist.rehydrate);

export function preferLearnt(hits: string[], text: string) {
    return learning()
        ? putFirst(hits, learntTool(useLearntChoices.getState().choices, text))
        : hits;
}
