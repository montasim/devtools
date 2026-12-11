import { useEffect, useRef } from 'react';
import { create } from 'zustand';

import type { TaskId } from '@/features/json/tasks/registry';
import { redactText } from '@/features/security/redact';

const MAX_PASTE = 1_000_000;

/** Only inspect an explicit paste. Recognition never runs or sends a request. */
export function suggestPastedTask(raw: string): TaskId | undefined {
    if (raw.length > MAX_PASTE) return;
    const text = raw.trim();
    if (
        /^(?:Authentication-Results|ARC-Authentication-Results|Received-SPF|Received):[ \t]/im.test(
            text.slice(0, 16_000).split(/\r?\n[ \t]*\r?\n/, 1)[0],
        )
    )
        return 'mail-analyze';
    if (/^[\[{]/.test(text)) {
        try {
            JSON.parse(text);
            return redactText(text).count ? 'redact-text' : 'format';
        } catch {
            return;
        }
    }
    if (/^eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(text)) return 'jwt-decode';
    if (/^CREATE\s+(?:(?:TEMP|TEMPORARY|UNLOGGED)\s+)?TABLE\s/i.test(text)) return 'sql-diagram';
    if (/^curl(?:\.exe)?[ \t]+\S/i.test(text)) return 'curl-convert';
    if (
        /^(?:1\d{9}|1\d{12}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))$/.test(
            text,
        )
    )
        return 'timestamp-convert';
    if (/^<\?xml\b|^<[\w:.-]+(?:\s[^>]*?)?\s*\/>$/.test(text)) return 'xml-format';
    if (/^https?:\/\/\S+%[\da-f]{2}\S*$/i.test(text)) return 'url-decode';
}

interface PasteHandoff {
    task?: TaskId;
    content?: string;
    /** Settings chosen in the AI Workspace, for pages that start from them (design pages). */
    settings?: Record<string, unknown>;
    revision: number;
    open: (task: TaskId, content: string, settings?: Record<string, unknown>) => void;
    release: (revision: number) => void;
}

/** Sensitive tool inputs travel to the active component in memory. */
export const usePastedInput = create<PasteHandoff>((set) => ({
    revision: 0,
    open: (task, content, settings) =>
        set((s) => ({ task, content, settings, revision: s.revision + 1 })),
    release: (revision) =>
        set((s) => (s.revision === revision ? { content: undefined, settings: undefined } : s)),
}));

/**
 * A page opened with input handed to it (the AI Workspace's Open in tool): fills its field, then
 * runs once the field holds it. Without `run` it only fills (a short link would make a new one).
 */
export function useHandedInput(
    initial: string | undefined,
    value: string,
    fill: (value: string) => void,
    run?: () => void,
) {
    const waiting = useRef(initial !== undefined);
    useEffect(() => {
        if (initial !== undefined) fill(initial);
        // Once, on opening
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        if (!waiting.current || value !== initial) return;
        waiting.current = false;
        run?.();
    });
}
