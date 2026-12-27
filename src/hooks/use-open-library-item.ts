import { useNavigate } from '@tanstack/react-router';

import { toolIdOf, type LibraryItem } from '@/components/app-pages/library-data';
import { startFresh } from '@/lib/combined-tables';
import { currentToolId } from '@/lib/tool-renames';
import { useSavedReports } from '@/stores/saved-reports';
import { useToolValuesStore } from '@/stores/tool-values';

export function useOpenLibraryItem() {
    const navigate = useNavigate();
    return (name: string, reopen?: LibraryItem['reopen']) => {
        if (reopen) {
            const { set } = useToolValuesStore.getState();
            startFresh(currentToolId(reopen.toolId));
            for (const [key, value] of Object.entries(reopen.values))
                set(currentToolId(reopen.toolId), key, value);
            if (reopen.lines)
                useSavedReports.getState().show(currentToolId(reopen.toolId), {
                    title: reopen.lines[0] || name,
                    lines: reopen.lines.slice(1),
                });
        }
        const toolId = reopen ? currentToolId(reopen.toolId) : toolIdOf(name);
        if (toolId) void navigate({ to: '/tools/$toolId', params: { toolId } });
    };
}
