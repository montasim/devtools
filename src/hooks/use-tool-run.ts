import { useEffect, useMemo, useState } from 'react';

import {
    allowModels,
    consentText,
    missingModels,
    type ModelFallback,
    type ModelNeed,
} from '@/lib/model-consent';
import { plainAdvice } from '@/lib/plain-reason';
import { markModelUsed, modelsChanged, onModelsChanged } from '@/lib/model-storage';
import { isSecretField, settingsFor } from '@/lib/tool-settings';
import { useHeldInput } from '@/hooks/use-held-input';
import { useToolHelp } from '@/hooks/use-tool-help';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { askBeforeDownload } from '@/stores/settings';
import { useToolValuesStore } from '@/stores/tool-values';
import { idleContext, optionsOf, ToolError, type ToolAction, type ToolHelp } from '@/tools/define';
import type { AnyTool } from '@/tools/index';
import { runInWorker } from '@/tools/worker-pool';

export type ToolRunStatus = 'empty' | 'work' | 'ready' | 'error';

export type ToolRun = {
    status: ToolRunStatus;
    tool?: AnyTool;
    input: unknown;
    options: Record<string, unknown>;
    result?: unknown;
    previous?: unknown;
    summary: string[];
    error?: {
        title: string;
        detail: string;
        action?: ToolAction;
        help?: ToolHelp;
        consent?: { needs: ModelNeed[]; fallback?: ModelFallback };
    };
    progress?: { done: number; total: number };
    stage?: string;
    retry: () => void;
    pending?: boolean;
    runNow?: () => void;
};

type Settled = Pick<ToolRun, 'result' | 'error' | 'progress' | 'stage'> & {
    key: string;
    done: boolean;
};

const isEmpty = (input: unknown) =>
    input === undefined || input === null || (typeof input === 'string' && !input.trim());

export const problemOf = (error: unknown) =>
    error instanceof ToolError
        ? {
              title: error.message,
              detail: error.detail,
              ...(error.action ? { action: error.action } : {}),
              ...(error.help ? { help: error.help } : {}),
              ...(error instanceof ConsentNeeded ? { consent: error.consent } : {}),
          }
        : {
              title: 'This didn’t work',
              detail: !(error instanceof Error)
                  ? 'Try again or change the input.'
                  : plainAdvice(error.message),
          };

export const sentenceOf = (error: unknown) => {
    const { title, detail } = problemOf(error);
    return [title, detail?.replace(/\.$/, '')].filter(Boolean).join(' · ');
};

const PLAIN_INPUTS = new Set(['none', 'text', 'json']);

const LARGE_INPUT = 50_000;
const LARGE_PAUSE_MS = 400;

const lengthOf = (input: unknown, tool?: AnyTool) => {
    if (typeof input === 'string') return input.length;
    if (!tool?.workerFrom || typeof input !== 'object' || input === null) return 0;
    return Object.values(input).reduce(
        (sum: number, part) => sum + (typeof part === 'string' ? part.length : 0),
        0,
    );
};

const isLarge = (input: unknown, tool?: AnyTool) =>
    lengthOf(input, tool) > (tool?.workerFrom ?? LARGE_INPUT);

const isFile = (value: unknown): value is Blob =>
    typeof Blob !== 'undefined' && value instanceof Blob;

const fileAware = (_key: string, value: unknown) =>
    isFile(value)
        ? {
              file: value instanceof File ? value.name : '',
              size: value.size,
              modified: value instanceof File ? value.lastModified : 0,
          }
        : value;

export function fingerprintOf(value: unknown) {
    const text = JSON.stringify(value, fileAware) ?? '';
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return `${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}:${text.length}`;
}

const holdsSecret = (toolId: string, values: Record<string, unknown>) =>
    Object.entries(values).some(
        ([key, value]) =>
            value !== '' &&
            isSecretField(
                settingsFor(toolId, '')?.f.find((field) => field.key === key) ?? {
                    key,
                    l: key,
                    k: '',
                },
            ),
    );

function runOnPage(tool: AnyTool, input: unknown, options: Record<string, unknown>) {
    try {
        const result = tool.run(input, options, idleContext());
        if (!(result instanceof Promise)) return { result };
        result.catch(() => undefined);
        return undefined;
    } catch (error) {
        return { error: problemOf(error) };
    }
}

const PAINT_LIMIT_MS = 100;

const painted = () =>
    new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 0));
        setTimeout(resolve, PAINT_LIMIT_MS);
    });

export function useToolRun(
    tool: AnyTool | undefined,
    typed: unknown,
    values: Record<string, unknown>,
): ToolRun {
    const { input, pending, runNow } = useHeldInput(
        typed,
        Boolean(tool) && tool?.input !== 'none' && !isFile(typed),
    );
    const valuesKey = JSON.stringify(values);
    const options = useMemo(
        () =>
            tool
                ? (optionsOf(
                      tool.options,
                      JSON.parse(valuesKey) as Record<string, unknown>,
                  ) as Record<string, unknown>)
                : {},
        [tool, valuesKey],
    );
    const [attempt, setAttempt] = useState(0);
    const key = useMemo(
        () => JSON.stringify([tool?.id, input, options, attempt], fileAware),
        [tool, input, options, attempt],
    );
    const skip = !tool || (tool.input !== 'none' && isEmpty(input));
    const onTool = useToolIdentity() !== null;
    const remembers =
        onTool &&
        !skip &&
        tool.effects !== 'secret' &&
        !tool.varies &&
        PLAIN_INPUTS.has(tool.input) &&
        !isFile(input) &&
        !holdsSecret(tool.id, options);
    const fingerprint = useMemo(
        () => (remembers ? fingerprintOf([tool.id, input, options]) : ''),
        [remembers, tool, input, options],
    );
    const remembered = useToolValuesStore((store) =>
        fingerprint && tool ? store.results[tool.id] : undefined,
    );
    const hit = useMemo<Pick<Settled, 'result' | 'error'> | undefined>(
        () =>
            attempt === 0 && fingerprint && remembered?.fingerprint === fingerprint
                ? { result: remembered.result }
                : undefined,
        [attempt, fingerprint, remembered],
    );
    const onPage = useMemo(
        () =>
            !skip &&
            !hit &&
            tool.runsIn === 'page' &&
            !tool.varies &&
            !isFile(input) &&
            !isLarge(input, tool)
                ? runOnPage(tool, input, options)
                : undefined,
        [skip, hit, tool, input, options],
    );
    const [settled, setSettled] = useState<Settled>({ key: '', done: false });
    const [last, setLast] = useState<unknown>(undefined);
    useEffect(() => {
        if (skip || hit || onPage) return;
        const controller = new AbortController();
        const context = {
            tool: tool.id,
            signal: controller.signal,
            progress: (done: number, total: number) =>
                setSettled((last) => ({
                    key,
                    done: false,
                    stage: last.key === key ? last.stage : undefined,
                    progress: { done, total },
                })),
            stage: (label: string) => setSettled({ key, done: false, stage: label }),
        };
        const start = () =>
            tool.runsIn === 'worker' || (tool.workerFrom && isLarge(input, tool))
                ? runInWorker(tool.id, input, options, context)
                : tool.input === 'files'
                  ? painted().then(() => {
                        controller.signal.throwIfAborted();
                        return tool.run(input, options, context);
                    })
                  : Promise.resolve(tool.run(input, options, context));
        const work = (
            tool.models && askBeforeDownload()
                ? Promise.resolve(tool.models(options)).then(missingModels)
                : Promise.resolve([])
        ).then((missing) =>
            missing.length
                ? consentFor(missing, tool)
                : isLarge(input, tool)
                  ? new Promise((done) => {
                        const timer = setTimeout(
                            () => done(Promise.resolve().then(start)),
                            LARGE_PAUSE_MS,
                        );
                        controller.signal.addEventListener('abort', () => clearTimeout(timer));
                    })
                  : start(),
        );
        work.then(
            (result) => {
                if (controller.signal.aborted) return;
                if (tool.models) {
                    void Promise.resolve(tool.models(options)).then((needs) =>
                        needs.forEach((need) => markModelUsed(need.id)),
                    );
                    modelsChanged();
                }
                setSettled({ key, done: true, result });
                setLast(result);
            },
            (error: unknown) => {
                if (!controller.signal.aborted)
                    setSettled({ key, done: true, error: problemOf(error) });
            },
        );
        return () => controller.abort();
    }, [skip, hit, onPage, tool, input, options, key]);
    const fresh = onPage ?? (settled.key === key && settled.done ? settled : undefined);
    const freshResult = fresh?.result;
    useEffect(() => {
        if (fingerprint && tool && freshResult !== undefined)
            useToolValuesStore.getState().remember(tool.id, fingerprint, freshResult);
    }, [fingerprint, tool, freshResult]);
    const now = hit ?? onPage ?? (settled.key === key ? settled : undefined);
    const waiting = now?.error?.consent?.needs;
    useEffect(() => {
        if (!waiting) return;
        let live = true;
        const stop = onModelsChanged(
            () =>
                void missingModels(waiting).then((missing) => {
                    if (live && !missing.length) setAttempt((count) => count + 1);
                }),
        );
        return () => {
            live = false;
            stop();
        };
    }, [waiting]);
    const helpWith = useToolHelp();
    const failure = now?.error;
    const error = useMemo(() => {
        if (!failure || failure.action || !tool) return failure;
        const action = helpWith(tool.id, input, failure.help);
        return action ? { ...failure, action } : failure;
    }, [failure, tool, input, helpWith]);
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
        previous: status === 'work' ? last : undefined,
        summary: status === 'ready' && tool ? tool.summary(now?.result, options, input) : [],
        error: status === 'error' ? error : undefined,
        progress: settled.key === key ? settled.progress : undefined,
        stage: settled.key === key ? settled.stage : undefined,
        retry: () => setAttempt((count) => count + 1),
        pending,
        runNow,
    };
}

console.assert(
    fingerprintOf([new Blob(['a'])]) !== fingerprintOf([new Blob(['ab'])]),
    'files of different sizes have different fingerprints',
);

console.assert(fingerprintOf(['a', 1]) === fingerprintOf(['a', 1]), 'fingerprints are stable');
console.assert(fingerprintOf(['a', 1]) !== fingerprintOf(['a', 2]), 'fingerprints follow settings');
console.assert(
    holdsSecret('', { password: 'x' }) &&
        !holdsSecret('', { password: '' }) &&
        holdsSecret('jwt-decoder', { key: 'x' }),
    'typed passwords are never remembered',
);

class ConsentNeeded extends ToolError {
    readonly consent: { needs: ModelNeed[]; fallback?: ModelFallback };

    constructor(needs: ModelNeed[], fallback?: ModelFallback) {
        const text = consentText(needs);
        super(text.title, text.detail, {
            label: 'Download',
            ask: true,
            run: () => allowModels(needs.map((need) => need.id)),
        });
        this.consent = { needs, ...(fallback ? { fallback } : {}) };
    }
}

const consentFor = (needs: ModelNeed[], tool: AnyTool): Promise<never> =>
    Promise.reject(new ConsentNeeded(needs, tool.modelFallback));

export function runMessage(
    run: ToolRun,
    fallback = { title: 'This didn’t work', detail: 'Check the input and settings.' },
) {
    const error = run.error ?? fallback;
    const action = run.error?.action;
    return {
        title: error.title,
        detail: error.detail,
        ...(action
            ? {
                  ...(action.ask ? { tone: 'info' as const } : {}),
                  action: action.label,
                  onAction: () => {
                      action.run();
                      run.retry();
                  },
              }
            : {}),
    };
}
