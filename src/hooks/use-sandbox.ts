import { useCallback, useEffect, useRef, useState } from 'react';

import { guardedCode } from '@/lib/playground/loops';
import { playgroundPage, type PlaygroundCode } from '@/lib/playground/page';
import { LOOP_SECONDS } from '@/lib/playground/prelude';

export type SandboxLine = {
    level: 'log' | 'info' | 'warn' | 'error';
    text: string;
    file?: string;
    line?: number;
};

type Message =
    | { run: string; kind: 'start' | 'clear' | 'pong' }
    | { run: string; kind: 'lines'; lines: SandboxLine[] }
    | { run: string; kind: 'done'; ms: number };

export type SandboxRun = {
    id: string;
    page: string;
    at: number;
    status: 'running' | 'done' | 'stopped';
    ms?: number;
    lines: SandboxLine[];
};

const MOST_LINES = 2000;
const PING_MS = 1000;

const LEVELS = new Set(['log', 'info', 'warn', 'error']);

const safeLine = (line: SandboxLine): SandboxLine => ({
    level: LEVELS.has(line?.level) ? line.level : 'log',
    text: String(line?.text ?? ''),
    file: typeof line?.file === 'string' ? line.file : undefined,
    line: typeof line?.line === 'number' ? line.line : undefined,
});

export function useSandbox() {
    const [frame, attach] = useState<HTMLIFrameElement | null>(null);
    const asked = useRef('');
    const [run, setRun] = useState<SandboxRun>();
    const [count, setCount] = useState(0);
    const id = run?.status === 'stopped' ? undefined : run?.id;

    const start = useCallback(async (code: PlaygroundCode, libraries: string[]) => {
        const next = crypto.randomUUID();
        asked.current = next;
        const guarded = await guardedCode(code);
        if (asked.current !== next) return;
        setCount((runs) => runs + 1);
        setRun({
            id: next,
            page: playgroundPage(guarded, libraries, next),
            at: Date.now(),
            status: 'running',
            lines: [],
        });
    }, []);

    const reset = useCallback(() => {
        asked.current = '';
        setRun(undefined);
    }, []);

    useEffect(() => {
        if (!id || !frame) return;
        let answered = Date.now();
        const change = (update: (current: SandboxRun) => SandboxRun) =>
            setRun((current) => (current?.id === id ? update(current) : current));
        const receive = (event: MessageEvent<Message | undefined>) => {
            if (event.source !== frame.contentWindow) return;
            const message = event.data;
            if (typeof message !== 'object' || message?.run !== id) return;
            answered = Date.now();
            if (message.kind === 'start' || message.kind === 'clear')
                change((current) => ({ ...current, lines: [] }));
            else if (message.kind === 'lines' && Array.isArray(message.lines)) {
                const lines = message.lines.map(safeLine);
                change((current) => ({
                    ...current,
                    lines: [...current.lines, ...lines].slice(0, MOST_LINES),
                }));
            } else if (message.kind === 'done')
                change((current) => ({ ...current, status: 'done', ms: Number(message.ms) || 0 }));
        };
        const timer = window.setInterval(() => {
            if (document.hidden) {
                answered = Date.now();
                return;
            }
            if (Date.now() - answered > (LOOP_SECONDS + 2) * 1000) {
                change((current) => ({
                    ...current,
                    status: 'stopped',
                    lines: [
                        ...current.lines,
                        {
                            level: 'error',
                            text: `Stopped: the page didn’t answer for ${LOOP_SECONDS + 2} seconds.`,
                        },
                    ],
                }));
                return;
            }
            frame.contentWindow?.postMessage(`${id}:ping`, '*');
        }, PING_MS);
        window.addEventListener('message', receive);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('message', receive);
        };
    }, [id, frame]);

    return {
        attach,
        run,
        count,
        start,
        reset,
        stop: () => setRun((current) => current && { ...current, status: 'stopped' }),
        clear: () => setRun((current) => current && { ...current, lines: [] }),
    };
}

export type Sandbox = ReturnType<typeof useSandbox>;
