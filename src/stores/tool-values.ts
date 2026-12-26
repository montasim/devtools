import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { withoutOtherHeaders, withTypedHeaders } from '@/lib/webhook-headers';
import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.tool-values';

const ENTRY_LIMIT = 200_000;
const TOTAL_LIMIT = 1_000_000;

export type ToolValue = string | number | boolean;

export type RememberedResult = {
    fingerprint: string;
    result: unknown;
    size: number;
    at: number;
};

type ToolValuesState = {
    tools: Record<string, Record<string, ToolValue>>;
    results: Record<string, RememberedResult>;
    set: (tool: string, key: string, value: ToolValue) => void;
    put: (tool: string, values: Record<string, ToolValue | undefined>) => void;
    remember: (tool: string, fingerprint: string, result: unknown) => void;
    clear: () => void;
};

const isPlain = (value: unknown): boolean =>
    value === null ||
    ['string', 'number', 'boolean'].includes(typeof value) ||
    (Array.isArray(value) && value.every(isPlain)) ||
    (typeof value === 'object' &&
        Object.getPrototypeOf(value) === Object.prototype &&
        Object.values(value as object).every(isPlain));

export const sizeOf = (result: unknown) => {
    if (typeof result === 'string') return result.length + 2;
    if (!isPlain(result)) return Infinity;
    try {
        return JSON.stringify(result).length;
    } catch {
        return Infinity;
    }
};

export const persistable = (results: Record<string, RememberedResult>) => {
    let total = 0;
    return Object.fromEntries(
        Object.entries(results)
            .filter(([, entry]) => entry.size <= ENTRY_LIMIT)
            .sort(([, a], [, b]) => b.at - a.at)
            .filter(([, entry]) => (total += entry.size) <= TOTAL_LIMIT),
    );
};

export const useToolValuesStore = create<ToolValuesState>()(
    persist(
        (set) => ({
            tools: {},
            results: {},
            set: (tool, key, value) =>
                set((state) => ({
                    tools: { ...state.tools, [tool]: { ...state.tools[tool], [key]: value } },
                })),
            put: (tool, values) =>
                set((state) => ({
                    tools: {
                        ...state.tools,
                        [tool]: Object.fromEntries(
                            Object.entries({ ...state.tools[tool], ...values }).filter(
                                (entry): entry is [string, ToolValue] => entry[1] !== undefined,
                            ),
                        ),
                    },
                })),
            remember: (tool, fingerprint, result) =>
                set((state) => {
                    const last = state.results[tool];
                    if (last?.fingerprint === fingerprint && last.result === result) return state;
                    return {
                        results: {
                            ...state.results,
                            [tool]: { fingerprint, result, size: sizeOf(result), at: Date.now() },
                        },
                    };
                }),
            clear: () => set({ tools: {}, results: {} }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ToolValuesState, 'tools' | 'results'>>(),
            partialize: (state) => ({
                tools: Object.fromEntries(
                    Object.entries(state.tools).map(([id, values]) => [
                        id,
                        withoutOtherHeaders(id, values),
                    ]),
                ),
                results: persistable(state.results),
            }),
            merge: (saved, current) => {
                const stored = (saved ?? {}) as Partial<ToolValuesState>;
                return {
                    ...current,
                    ...stored,
                    tools: Object.fromEntries(
                        Object.entries(stored.tools ?? {}).map(([id, values]) => [
                            id,
                            withTypedHeaders(id, values, current.tools[id]),
                        ]),
                    ),
                    results: { ...current.results, ...stored.results },
                };
            },
        },
    ),
);

followOtherTabs(NAME, useToolValuesStore.persist.rehydrate);

let quiet = false;

export function quietly(write: () => void) {
    quiet = true;
    try {
        write();
    } finally {
        quiet = false;
    }
}

export const isQuiet = () => quiet || !useToolValuesStore.persist.hasHydrated();

console.assert(sizeOf('abc') === 5, 'strings are measured as JSON');
console.assert(sizeOf({ a: [1, 'b'] }) === 13, 'plain data is measured');
console.assert(sizeOf(new Uint8Array(2)) === Infinity, 'binary results stay in memory');
console.assert(
    Object.keys(
        persistable({
            big: { fingerprint: '', result: '', size: ENTRY_LIMIT + 1, at: 9 },
            ...Object.fromEntries(
                [1, 2, 3, 4, 5, 6].map((at) => [
                    `e${at}`,
                    { fingerprint: '', result: '', size: ENTRY_LIMIT, at },
                ]),
            ),
        }),
    ).join() === 'e6,e5,e4,e3,e2',
    'large and older results are not persisted',
);
