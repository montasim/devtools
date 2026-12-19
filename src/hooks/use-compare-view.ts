import type { DiffLayout } from '@/components/ui/diff-view';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValuesStore } from '@/stores/tool-values';

const LAYOUT = 'list-side-by-side';
const HIDDEN = 'hide-inputs';

export function useCompareView() {
    const id = useToolIdentity()?.id ?? '';
    const layout = useToolValuesStore((store) => store.tools[id]?.[LAYOUT]);
    const hidden = useToolValuesStore((store) => store.tools[id]?.[HIDDEN]);
    const set = useToolValuesStore((store) => store.set);
    return {
        layout: (layout === 'Side by side' ? 'side' : 'unified') as DiffLayout,
        setLayout: (next: DiffLayout) => set(id, LAYOUT, next === 'side' ? 'Side by side' : 'List'),
        collapsed: hidden === true,
        setCollapsed: (next: boolean) => set(id, HIDDEN, next),
    };
}
