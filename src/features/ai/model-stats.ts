import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, syncAcrossTabs } from '@/lib/storage';

import type { ModelId } from './models';

/**
 * What each on-device model did, for Settings and Library stats: runs, tokens and time per hour
 * and per place it was used. Counts only, kept in this browser; what was typed is never stored.
 */
export type StatsModel = ModelId | 'search';

/** Models with a tokenizer; the others work on pixels or sound frames and count runs only. */
export const TOKEN_MODELS: readonly StatsModel[] = ['search', 'speech', 'voice', 'translate'];

export interface Bucket {
    runs: number;
    tokens: number;
    /** Time the model worked, in ms. */
    ms: number;
}
export interface ModelStats {
    /** Start of the local hour (ms) → what it did then. */
    hours: Record<number, Bucket>;
    /** Where it was used (the page, or "Preparing search") → what it did there. */
    where: Record<string, Bucket>;
    first: number;
    last: number;
    /** The quickest and longest single run, in ms (kept since this was added). */
    fastest?: number;
    slowest?: number;
}

/** Hours kept: a little over a year, so the heat maps stay small. */
const KEEP_MS = 400 * 86_400_000;
const add = (b: Bucket | undefined, u: Bucket): Bucket => ({
    runs: (b?.runs ?? 0) + u.runs,
    tokens: (b?.tokens ?? 0) + u.tokens,
    ms: (b?.ms ?? 0) + u.ms,
});
/**
 * Where it ran: ⌘K when the search box is open, else the page as its tab names it ("AI Workspace ·
 * DevTools" → "AI Workspace"; the home page's tab starts with "DevTools").
 */
function page() {
    if (typeof document === 'undefined') return 'DevTools';
    if (document.querySelector('[role="dialog"][data-state="open"] [data-slot="command-input"]'))
        return 'Search (⌘K)';
    const name = document.title.split(' · ')[0].trim();
    return !name || name === 'DevTools' ? 'Home' : name;
}

type Stats = Partial<Record<StatsModel, ModelStats>>;
export const useModelStats = create<{
    models: Stats;
    record: (
        model: StatsModel,
        use: { tokens?: number; ms?: number; runs?: number; where?: string },
    ) => void;
    reset: (model?: StatsModel) => void;
}>()(
    persist(
        (set) => ({
            models: {},
            record: (model, use) =>
                set((s) => {
                    const now = Date.now();
                    const hour = new Date(now);
                    hour.setMinutes(0, 0, 0);
                    const u = { runs: use.runs ?? 1, tokens: use.tokens ?? 0, ms: use.ms ?? 0 };
                    const old = s.models[model];
                    const hours = Object.fromEntries(
                        Object.entries(old?.hours ?? {}).filter(([h]) => now - +h < KEEP_MS),
                    );
                    hours[hour.getTime()] = add(hours[hour.getTime()], u);
                    const where = use.where ?? page();
                    // One run's time: the quickest and longest so far
                    const each = u.ms > 0 && u.runs > 0 ? u.ms / u.runs : undefined;
                    return {
                        models: {
                            ...s.models,
                            [model]: {
                                hours,
                                where: { ...old?.where, [where]: add(old?.where[where], u) },
                                first: old?.first ?? now,
                                last: now,
                                fastest:
                                    each === undefined
                                        ? old?.fastest
                                        : Math.min(old?.fastest ?? Infinity, each),
                                slowest:
                                    each === undefined
                                        ? old?.slowest
                                        : Math.max(old?.slowest ?? 0, each),
                            },
                        },
                    };
                }),
            reset: (model) =>
                set((s) => {
                    if (!model) return { models: {} };
                    const { [model]: _gone, ...rest } = s.models;
                    return { models: rest };
                }),
        }),
        {
            name: 'model-stats',
            storage: deviceStorage<{ models: Stats }>(),
            partialize: ({ models }) => ({ models }),
        },
    ),
);
syncAcrossTabs('model-stats', () => useModelStats.persist.rehydrate());

export const recordModelUse = (
    ...args: Parameters<ReturnType<typeof useModelStats.getState>['record']>
) => useModelStats.getState().record(...args);

/** Totals of a model's buckets. */
export const totals = (m?: ModelStats): Bucket =>
    Object.values(m?.hours ?? {}).reduce((t, b) => add(t, b), { runs: 0, tokens: 0, ms: 0 });

/** Every model's hours added together (Library stats). */
export function allHours(models: Stats) {
    const out: Record<number, Bucket> = {};
    for (const m of Object.values(models))
        for (const [h, b] of Object.entries(m?.hours ?? {})) out[+h] = add(out[+h], b);
    return out;
}

// Self-check
{
    const t = totals({
        hours: { 1: { runs: 1, tokens: 5, ms: 2 }, 2: { runs: 2, tokens: 1, ms: 0 } },
        where: {},
        first: 0,
        last: 0,
    });
    console.assert(t.runs === 3 && t.tokens === 6 && t.ms === 2, 'model-stats totals');
}
