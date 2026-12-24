import { useEffect } from 'react';

import { pastedFile } from '@/lib/pasted-file';

export function usePagePaste(onFile: (file: File) => void) {
    useEffect(() => {
        const paste = (event: ClipboardEvent) => {
            const file = event.clipboardData?.files[0];
            const typing =
                event.target instanceof HTMLElement &&
                (event.target.isContentEditable || event.target.closest('input,textarea,select'));
            const text = typing ? '' : (event.clipboardData?.getData('text/plain') ?? '');
            if (!file && !text.trim()) return;
            event.preventDefault();
            onFile(file ?? pastedFile(text));
        };
        window.addEventListener('paste', paste);
        return () => window.removeEventListener('paste', paste);
    }, [onFile]);
}
