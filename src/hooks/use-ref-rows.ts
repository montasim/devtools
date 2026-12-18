import { settingOf } from '@/components/page-types/pdf-run';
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

export function useRefRows(rows: [string, string, string][]) {
    const identity = useToolIdentity();
    const values = useToolValues();
    const stored = useToolValuesStore((store) => store.tools[identity?.id ?? ''] ?? NO_VALUES);
    const live = useRefRun();
    if (!identity) return { rows };
    const get = (key: string) => (values ? settingOf(values, key) : stored[key]);
    if (live.status === 'ready') return emojiRows((live.result as EmojiList).emoji, get);
    if (live.status === 'error') return emojiRows([], get);
    return refRows(identity.id, rows, get);
}
