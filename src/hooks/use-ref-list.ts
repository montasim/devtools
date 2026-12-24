import { useMemo } from 'react';

import type { FirstTile } from '@/components/ui/reference-skeleton';
import firstRefs from '@/data/first-refs.json';
import { useBrowserFacts } from '@/hooks/use-browser-facts';
import { useDelayed } from '@/hooks/use-delayed';
import { useKeyEvents } from '@/hooks/use-key-events';
import { useToolRun } from '@/hooks/use-tool-run';
import { emojiEntries } from '@/lib/dev-ref';
import { keyEntry } from '@/lib/key-events';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { matchEntries, type RefEntry, type RefList } from '@/tools/dev-ref/reference';
import { toolDefinition } from '@/tools/index';
import type { EmojiList } from '@/tools/text/emoji';

const NO_VALUES: Record<string, ToolValue> = {};
const NO_ENTRIES: RefEntry[] = [];

type FirstRefs = { tiles: FirstTile[]; entry: RefEntry; amount?: string };
export type ShownRefs = RefList & {
    loading: boolean;
    skeleton: boolean;
    filter: string;
    first?: FirstRefs;
};

const FIRST = firstRefs as unknown as Record<string, FirstRefs | undefined>;

const wordOf = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const listOfResult = (id: string, result: unknown): RefList => {
    if (id !== 'emoji') return result as RefList;
    const entries = emojiEntries(result as EmojiList);
    return { count: entries.length, total: entries.length, entries };
};

export function useRefList(id: string) {
    const values = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const run = useToolRun(toolDefinition(id), null, values);
    const onBrowser = id === 'browser-info';
    const onKeyboard = id === 'keyboard-inspector';
    const facts = useBrowserFacts(onBrowser);
    const keys = useKeyEvents(onKeyboard);
    const query = wordOf(values.query ?? values.search);
    const category = wordOf(values.category);
    const found = run.result ?? run.previous;
    const list = useMemo<RefList | undefined>(() => {
        if (onKeyboard) {
            const entries = keys.records.map(keyEntry);
            return { count: entries.length, total: entries.length, entries };
        }
        if (onBrowser) {
            if (!facts) return undefined;
            const entries = matchEntries(
                facts.filter(
                    (entry) => !category || category === 'all' || entry.category === category,
                ),
                query,
            );
            return { count: entries.length, total: facts.length, entries };
        }
        return found === undefined ? undefined : listOfResult(id, found);
    }, [id, onKeyboard, onBrowser, keys.records, facts, category, query, found]);
    const loading = !list && run.status !== 'error';
    const skeleton = useDelayed(loading);
    const tone = wordOf(values.skinTone);
    const filter = [
        query,
        category === 'all' ? '' : category,
        values.commonOnly === true ? 'common only' : '',
        !tone || tone === 'default' ? '' : `${tone.replace('_', '-')} skin tone`,
    ]
        .filter(Boolean)
        .join(' · ');
    const shown: ShownRefs = {
        ...(run.status === 'error' || !list ? { count: 0, total: 0, entries: NO_ENTRIES } : list),
        loading,
        skeleton,
        filter,
        first: filter ? undefined : FIRST[id],
    };
    return { shown, run, clearKeys: keys.clear };
}
