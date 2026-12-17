import { useEffect, useMemo, useState } from 'react';

import { idleContext, optionsOf, ToolError } from '@/tools/define';
import type { AnyTool } from '@/tools/index';
import { runInWorker } from '@/tools/worker-pool';

export type ToolRunStatus = 'empty' | 'work' | 'ready' | 'error';

export type ToolRun = {
    status: ToolRunStatus;
    tool?: AnyTool;
    input: unknown;
    options: Record<string, unknown>;
    result?: unknown;
    summary: string[];
    error?: { title: string; detail: string };
    progress?: { done: number; total: number };
};

type Settled = Pick<ToolRun, 'result' | 'error' | 'progress'> & { key: string; done: boolean };

const isEmpty = (input: unknown) =>
    input === undefined || input === null || (typeof input === 'string' && !input.trim());

export const problemOf = (error: unknown) =>
    error instanceof ToolError
        ? { title: error.message, detail: error.detail }
        : {
              title: 'This didn’t work',
              detail: error instanceof Error ? error.message : 'Try again or change the input.',
          };

function runOnPage(tool: AnyTool, input: unknown, options: Record<string, unknown>) {
    try {
        const result = tool.run(input, options, idleContext());
        return result instanceof Promise ? undefined : { result };
    } catch (error) {
        return { error: problemOf(error) };
    }
}

export function useToolRun(
    tool: AnyTool | undefined,
    input: unknown,
    values: Record<string, unknown>,
): ToolRun {
    const options = useMemo(
        () => (tool ? (optionsOf(tool.options, values) as Record<string, unknown>) : {}),
        [tool, values],
    );
    const key = useMemo(() => JSON.stringify([tool?.id, input, options]), [tool, input, options]);
    const skip = !tool || isEmpty(input);
    const onPage = useMemo(
        () => (!skip && tool.runsIn === 'page' ? runOnPage(tool, input, options) : undefined),
        [skip, tool, input, options],
    );
    const [settled, setSettled] = useState<Settled>({ key: '', done: false });
    useEffect(() => {
        if (skip || onPage) return;
        const controller = new AbortController();
        const context = {
            signal: controller.signal,
            progress: (done: number, total: number) =>
                setSettled({ key, done: false, progress: { done, total } }),
        };
        const work =
            tool.runsIn === 'page'
                ? Promise.resolve(tool.run(input, options, context))
                : runInWorker(tool.id, input, options, context);
        work.then(
            (result) => setSettled({ key, done: true, result }),
            (error: unknown) => {
                if (!controller.signal.aborted)
                    setSettled({ key, done: true, error: problemOf(error) });
            },
        );
        return () => controller.abort();
    }, [skip, onPage, tool, input, options, key]);
    const now = onPage ?? (settled.key === key ? settled : undefined);
    const status: ToolRunStatus = skip
        ? 'empty'
        : now?.error
          ? 'error'
          : now && 'result' in now && now.result !== undefined
            ? 'ready'
            : 'work';
    return {
        status,
        tool,
        input,
        options,
        result: status === 'ready' ? now?.result : undefined,
        summary: status === 'ready' && tool ? tool.summary(now?.result, options, input) : [],
        error: status === 'error' ? now?.error : undefined,
        progress: settled.key === key ? settled.progress : undefined,
    };
}
