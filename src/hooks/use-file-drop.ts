import { useEffect, useState } from 'react';

const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes('Files'));

export function useFileDrop(onFile: (file: File) => void) {
    const [dragging, setDragging] = useState(false);
    useEffect(() => {
        let depth = 0;
        const enter = (event: DragEvent) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            depth += 1;
            setDragging(true);
        };
        const over = (event: DragEvent) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
        };
        const leave = (event: DragEvent) => {
            if (!hasFiles(event)) return;
            depth = Math.max(0, depth - 1);
            if (depth === 0) setDragging(false);
        };
        const drop = (event: DragEvent) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            depth = 0;
            setDragging(false);
            const file = event.dataTransfer?.files[0];
            if (file) onFile(file);
        };
        window.addEventListener('dragenter', enter);
        window.addEventListener('dragover', over);
        window.addEventListener('dragleave', leave);
        window.addEventListener('drop', drop);
        return () => {
            window.removeEventListener('dragenter', enter);
            window.removeEventListener('dragover', over);
            window.removeEventListener('dragleave', leave);
            window.removeEventListener('drop', drop);
        };
    }, [onFile]);
    return dragging;
}
