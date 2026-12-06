import { useCallback, useEffect, useState } from 'react';

/**
 * In-page "full screen" for a panel (it fills the window via `fixed inset-0`; the browser's own
 * fullscreen would hide menus and toasts, which render outside the panel). Esc leaves it — unless a
 * menu or dialog is open, which gets the Esc first.
 */
export function useFullScreen() {
    const [full, setFull] = useState(false);

    useEffect(() => {
        if (!full) return;
        const onKey = (e: KeyboardEvent) => {
            if (
                e.key === 'Escape' &&
                !e.defaultPrevented &&
                !document.querySelector('[role=menu], [role=dialog], [role=listbox]')
            )
                setFull(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [full]);

    const toggle = useCallback(() => setFull((f) => !f), []);
    const exit = useCallback(() => setFull(false), []);
    return { full, toggle, exit };
}
