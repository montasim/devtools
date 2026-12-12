import { useEffect, useEffectEvent } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';

/** Settings chosen before the page opened (file chat), by the page's setting keys. */
export type IncomingSettings = Record<string, string | number>;
let incoming: { task: TaskId; file: File; settings?: IncomingSettings } | undefined;

export function stageFileImport(task: TaskId, file: File, settings?: IncomingSettings) {
    incoming = { task, file, settings };
}

/** Deliver the original file once to the workspace that owns it. */
export function useIncomingFile(
    task: TaskId,
    open: (file: File, settings?: IncomingSettings) => void,
) {
    const receive = useEffectEvent(() => {
        if (incoming?.task !== task) return;
        const { file, settings } = incoming;
        incoming = undefined;
        open(file, settings);
    });
    useEffect(() => {
        const frame = requestAnimationFrame(() => receive());
        return () => cancelAnimationFrame(frame);
    }, [task]);
}

/** A page that moved: the file staged for its old task goes to the new one. */
export function moveIncoming(from: TaskId, to: TaskId) {
    if (incoming?.task === from) incoming = { ...incoming, task: to };
}
