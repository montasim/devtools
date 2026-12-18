import { useEffect } from 'react';

import { readSetting } from '@/stores/settings';

export function useLeaveGuard(unsaved: boolean) {
    useEffect(() => {
        if (!unsaved) return;
        const warn = (event: BeforeUnloadEvent) => {
            if (!readSetting('General: Ask before leaving unsaved work', false)) return;
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [unsaved]);
}
