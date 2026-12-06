import { useEffect, useEffectEvent } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';

let incoming: { task: TaskId; file: File } | undefined;

export function stageFileImport(task: TaskId, file: File) {
    incoming = { task, file };
}

/** Deliver the original file once to the workspace that owns it. */
export function useIncomingFile(task: TaskId, open: (file: File) => void) {
    const receive = useEffectEvent(() => {
        if (incoming?.task !== task) return;
        const { file } = incoming;
        incoming = undefined;
        open(file);
    });
    useEffect(() => {
        const frame = requestAnimationFrame(() => receive());
        return () => cancelAnimationFrame(frame);
    }, [task]);
}
