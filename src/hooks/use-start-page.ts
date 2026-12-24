import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { readSetting } from '@/stores/settings';
import { useShellStore } from '@/stores/shell';

const STARTED = 'devtools.started';

function firstLoad() {
    try {
        if (sessionStorage.getItem(STARTED)) return false;
        sessionStorage.setItem(STARTED, '1');
        return true;
    } catch {
        return false;
    }
}

export function useStartPage() {
    const navigate = useNavigate();
    useEffect(() => {
        if (!firstLoad() || window.location.pathname !== '/') return;
        const start = readSetting<string>('General: Start page', 'Home');
        const last = useShellStore.getState().recentTools[0];
        if (start === 'AI workspace') void navigate({ to: '/ai', replace: true });
        else if (start === 'Last tool' && last)
            void navigate({ to: '/tools/$toolId', params: { toolId: last }, replace: true });
    }, [navigate]);
}
