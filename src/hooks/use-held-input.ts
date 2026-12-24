import { useEffect, useRef, useState } from 'react';

import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useSetting } from '@/stores/settings';

const PAUSE_MS = 600;

export function useHeldInput(typed: unknown, holds: boolean) {
    const mode = useSetting<string>('General: Update results', 'As you type');
    const onTool = useToolIdentity() !== null;
    const waits = holds && onTool && mode !== 'As you type';
    const [held, setHeld] = useState({ input: typed });
    const latest = useRef(typed);
    useEffect(() => {
        latest.current = typed;
    });
    useEffect(() => {
        if (!waits || mode !== 'After a pause') return;
        const timer = setTimeout(() => setHeld({ input: typed }), PAUSE_MS);
        return () => clearTimeout(timer);
    }, [waits, mode, typed]);
    const onRun = waits && mode === 'On Run';
    useEffect(() => {
        if (!onRun) return;
        const run = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
            event.preventDefault();
            setHeld({ input: latest.current });
        };
        window.addEventListener('keydown', run);
        return () => window.removeEventListener('keydown', run);
    }, [onRun]);
    const input = waits ? held.input : typed;
    return {
        input,
        pending: onRun && JSON.stringify(input) !== JSON.stringify(typed),
        runNow: () => setHeld({ input: latest.current }),
    };
}
