import { settingOf } from '@/components/page-types/pdf-run';
import { useDelayed } from '@/hooks/use-delayed';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolRun } from '@/hooks/use-tool-run';
import { useToolValues, type ToolValue } from '@/hooks/use-tool-values';
import { useToolValuesStore } from '@/stores/tool-values';
import { emojiRows, refRows } from '@/lib/dev-ref';
import { toolDefinition } from '@/tools/index';
import type { EmojiList } from '@/tools/text/emoji';

const NO_VALUES: Record<string, ToolValue> = {};

export function useRefRun() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const stored = useToolValuesStore((store) => store.tools.emoji ?? NO_VALUES);
    return useToolRun(
        identity?.id === 'emoji' ? toolDefinition('emoji') : undefined,
        null,
        values?.values ?? stored,
    );
}

function shownRows(
    id: string | undefined,
    rows: [string, string, string][],
    live: ReturnType<typeof useRefRun>,
    get: (key: string) => ToolValue | undefined,
) {
    if (!id) return { rows };
    if (live.status === 'ready') return emojiRows((live.result as EmojiList).emoji, get);
    if (live.status === 'error') return emojiRows([], get);
    if (id === 'emoji') return { rows: [] };
    return refRows(id, rows, get);
}

export function useRefRows(rows: [string, string, string][]) {
    const identity = useToolIdentity();
    const values = useToolValues();
    const stored = useToolValuesStore((store) => store.tools[identity?.id ?? ''] ?? NO_VALUES);
    const live = useRefRun();
    const loading = identity?.id === 'emoji' && live.status !== 'ready' && live.status !== 'error';
    const skeleton = useDelayed(loading);
    const get = (key: string) => (values ? settingOf(values, key) : stored[key]);
    return { ...shownRows(identity?.id, rows, live, get), loading, skeleton };
}
