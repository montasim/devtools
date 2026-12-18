import { useEffect } from 'react';

import { paintAppearance } from '@/lib/appearance';
import { useSettingsStore } from '@/stores/settings';
import { useShellStore } from '@/stores/shell';

const REDUCE = '(prefers-reduced-motion: reduce)';

export function useAppearance() {
    const changes = useSettingsStore((state) => state.changes);
    const sidebar = changes['Appearance: Sidebar'];
    useEffect(() => {
        const media = window.matchMedia(REDUCE);
        const paint = () => paintAppearance(useSettingsStore.getState().changes, media.matches);
        paint();
        media.addEventListener('change', paint);
        return () => media.removeEventListener('change', paint);
    }, [changes]);
    useEffect(() => {
        if (sidebar === 'Icons' || sidebar === 'Expanded')
            useShellStore.getState().setCollapsed(sidebar === 'Icons');
    }, [sidebar]);
}
