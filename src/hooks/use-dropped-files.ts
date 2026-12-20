import { useEffect, useRef } from 'react';

import { droppedFiles } from '@/lib/file-paths';

const carriesFiles = (types?: readonly string[]) => Boolean(types?.includes('Files'));

const typing = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export function useDroppedFiles(enabled: boolean, onFiles: (files: File[]) => void) {
    const handler = useRef(onFiles);
    useEffect(() => {
        handler.current = onFiles;
    });
    useEffect(() => {
        if (!enabled) return;
        const over = (event: DragEvent) => {
            if (!carriesFiles(event.dataTransfer?.types)) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
        };
        const drop = (event: DragEvent) => {
            if (!carriesFiles(event.dataTransfer?.types)) return;
            event.preventDefault();
            void Promise.resolve(droppedFiles(event.dataTransfer)).then((files) => {
                if (files.length) handler.current(files);
            });
        };
        const paste = (event: ClipboardEvent) => {
            const files = [...(event.clipboardData?.files ?? [])];
            if (!files.length || typing(event.target)) return;
            event.preventDefault();
            handler.current(files);
        };
        window.addEventListener('dragenter', over);
        window.addEventListener('dragover', over);
        window.addEventListener('drop', drop);
        window.addEventListener('paste', paste);
        return () => {
            window.removeEventListener('dragenter', over);
            window.removeEventListener('dragover', over);
            window.removeEventListener('drop', drop);
            window.removeEventListener('paste', paste);
        };
    }, [enabled]);
}
