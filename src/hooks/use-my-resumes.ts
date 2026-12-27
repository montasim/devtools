import type { LibraryItem } from '@/components/app-pages/library-data';
import type { ToolRun } from '@/hooks/use-tool-run';
import { libraryItemFor } from '@/lib/library-item';
import { RESUME_TOOL } from '@/lib/resume/model';
import { ownFields } from '@/lib/tool-settings';
import { useLibraryStore } from '@/stores/library';
import { useToolValuesStore } from '@/stores/tool-values';

const EMPTY = Object.fromEntries(
    ['resume', 'photo', ...ownFields(RESUME_TOOL).map((field) => field.key)].map((key) => [
        key,
        undefined,
    ]),
);

export function useMyResumes(name: string, run?: ToolRun) {
    const items = useLibraryStore((store) => store.saved);
    const saved = items.filter((item) => item.reopen?.toolId === RESUME_TOOL);
    const keep = () => {
        const values = useToolValuesStore.getState().tools[RESUME_TOOL];
        if (!run || !values) return;
        useLibraryStore.getState().save(
            libraryItemFor('Resume builder', name, values, new Date(), {
                toolId: RESUME_TOOL,
                lines: String(run.result).split('\n'),
            }),
        );
    };
    const { put } = useToolValuesStore.getState();
    return {
        saved,
        startNew: () => {
            keep();
            put(RESUME_TOOL, { ...EMPTY, photo: '' });
        },
        open: (item: LibraryItem) => {
            keep();
            put(RESUME_TOOL, { ...EMPTY, photo: '', ...item.reopen?.values });
        },
    };
}
