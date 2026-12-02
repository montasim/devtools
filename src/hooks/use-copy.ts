import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

/** Copy to the clipboard; `copied` flips true for a moment so the button can show a tick + "Copied". */
export function useCopy(resetMs = 1400) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    const copy = useCallback(
        async (text: string, what = 'Copied') => {
            try {
                await navigator.clipboard.writeText(text);
                toast.success(`${what} to clipboard`);
                setCopied(true);
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setCopied(false), resetMs);
            } catch {
                toast.error('Could not copy — select the text and press Ctrl+C');
            }
        },
        [resetMs],
    );
    return { copy, copied };
}
