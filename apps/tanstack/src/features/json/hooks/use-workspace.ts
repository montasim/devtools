import { useNavigate } from '@tanstack/react-router';
import { useCallback, useDeferredValue, useEffect, useMemo } from 'react';
import { toast } from 'sonner';

import { useStoredState } from '@/hooks/use-stored-state';
import { useLibrary } from '@/features/library/use-library';

import {
    COMPARE_A,
    COMPARE_B,
    type Json,
    pathLines,
    SAMPLE,
    SAMPLE_ESCAPED,
    SAMPLE_TEXT,
    SAMPLE_TOON,
} from '../engine';
import type { LineMark } from '../components/code-editor';
import { DEFAULT_OPTIONS, type TaskOptions } from '../tasks/options';
import { TASKS, type TaskId } from '../tasks/registry';
import { type ReadResult, readInput, runTask, type TaskResult } from '../tasks/run-task';
import { WORKSPACE_KEYS } from '../workspace-keys';

export type Outcome =
    | { status: 'empty' }
    | { status: 'error'; read: Extract<ReadResult, { status: 'error' }> }
    | { status: 'need-b' }
    | { status: 'error-b'; read: Extract<ReadResult, { status: 'error' }> }
    | { status: 'failed'; message: string }
    | { status: 'ok'; result: TaskResult };

/** Show a toast with an Undo button whenever an action replaces something the user typed. */
function toastWithUndo(message: string, undo: () => void) {
    toast(message, { action: { label: 'Undo', onClick: undo } });
}

/** All workspace state and actions. Components stay presentational. */
export function useWorkspace(task: TaskId) {
    const navigate = useNavigate();
    const { remember } = useLibrary();
    const def = TASKS[task];
    const isCompare = !!def.twoInputs;

    const [input, setInput] = useStoredState(WORKSPACE_KEYS.input, '');
    const [compareA, setCompareA] = useStoredState(WORKSPACE_KEYS.compareA, '');
    const [compareB, setCompareB] = useStoredState(WORKSPACE_KEYS.compareB, '');
    const [options, setOptions] = useStoredState<TaskOptions>(
        WORKSPACE_KEYS.options,
        DEFAULT_OPTIONS,
    );
    const [, setLastTask] = useStoredState<TaskId>(WORKSPACE_KEYS.lastTask, 'format');

    // Workspace and Compare keep separate text (switching modes never overwrites the other)
    const text = isCompare ? compareA : input;
    const setText = isCompare ? setCompareA : setInput;

    useEffect(() => {
        if (!isCompare) setLastTask(task);
    }, [task, isCompare, setLastTask]);

    // Typing stays instant; the result follows a beat behind for big inputs
    const deferredA = useDeferredValue(text);
    const deferredB = useDeferredValue(compareB);
    const read = useMemo(() => readInput(deferredA, def.input), [deferredA, def.input]);
    const readB = useMemo(
        () => (isCompare ? readInput(deferredB, 'json') : null),
        [isCompare, deferredB],
    );

    const outcome = useMemo<Outcome>(() => {
        if (read.status === 'empty') return { status: 'empty' };
        if (read.status === 'error') return { status: 'error', read };
        if (isCompare) {
            if (!readB || readB.status === 'empty') return { status: 'need-b' };
            if (readB.status === 'error') return { status: 'error-b', read: readB };
        }
        try {
            return {
                status: 'ok',
                result: runTask(
                    task,
                    read,
                    options,
                    readB?.status === 'ok' ? (readB.value as Json) : undefined,
                ),
            };
        } catch (e) {
            return { status: 'failed', message: (e as Error).message };
        }
    }, [read, readB, isCompare, task, options]);

    // Line markers: the error line, or every Compare difference in A and B
    const marks = useMemo(() => {
        const a = new Map<number, LineMark>();
        const b = new Map<number, LineMark>();
        if (outcome.status === 'error') a.set(outcome.read.error.line, 'err');
        if (outcome.status === 'error-b') b.set(outcome.read.error.line, 'err');
        if (outcome.status === 'ok' && outcome.result.view.kind === 'compare') {
            const la = pathLines(deferredA);
            const lb = pathLines(deferredB);
            for (const c of outcome.result.view.changes) {
                if (c.kind === 'moved') continue;
                const lineA = la.get(c.path);
                const lineB = lb.get(c.path);
                if (c.kind !== 'added' && lineA) a.set(lineA, c.kind);
                if (c.kind !== 'removed' && lineB) b.set(lineB, c.kind);
            }
        }
        return {
            a,
            b,
            pathsA: isCompare ? pathLines(deferredA) : null,
            pathsB: isCompare ? pathLines(deferredB) : null,
        };
    }, [outcome, deferredA, deferredB, isCompare]);

    // Remember successful work for My library → Recent (a quiet moment after typing stops)
    useEffect(() => {
        if (outcome.status !== 'ok') return;
        const t = window.setTimeout(
            () => remember({ task, content: text, contentB: isCompare ? compareB : undefined }),
            2500,
        );
        return () => window.clearTimeout(t);
    }, [outcome.status, task, text, compareB, isCompare, remember]);

    // ---------- Actions ----------
    const goTo = useCallback(
        (next: TaskId) => navigate({ to: '/json/$task', params: { task: next } }),
        [navigate],
    );

    const loadSample = useCallback(() => {
        const prevA = text;
        const prevB = compareB;
        if (isCompare) {
            const a = JSON.stringify(COMPARE_A, null, 2);
            const b = JSON.stringify(COMPARE_B, null, 2);
            setCompareA(a);
            setCompareB(b);
            const lost = (prevA.trim() && prevA !== a) || (prevB.trim() && prevB !== b);
            return lost
                ? toastWithUndo('Sample versions loaded into A and B', () => {
                      setCompareA(prevA);
                      setCompareB(prevB);
                  })
                : toast('Sample versions loaded into A and B');
        }
        const sample =
            def.input === 'toon'
                ? SAMPLE_TOON
                : task === 'unescape'
                  ? SAMPLE_ESCAPED
                  : def.input === 'text'
                    ? SAMPLE_TEXT
                    : JSON.stringify(SAMPLE, null, 2);
        setText(sample);
        if (prevA.trim() && prevA !== sample)
            toastWithUndo('Sample data loaded', () => setText(prevA));
        else toast('Sample data loaded');
    }, [text, compareB, isCompare, def.input, task, setText, setCompareA, setCompareB]);

    const clear = useCallback(
        (which: 'a' | 'b' = 'a') => {
            const prev = which === 'b' ? compareB : text;
            if (!prev) return;
            (which === 'b' ? setCompareB : setText)('');
            toastWithUndo(which === 'b' ? 'Changed version cleared' : 'Input cleared', () =>
                (which === 'b' ? setCompareB : setText)(prev),
            );
        },
        [text, compareB, setText, setCompareB],
    );

    const swap = useCallback(() => {
        setCompareA(compareB);
        setCompareB(compareA);
        toast('Swapped A and B');
    }, [compareA, compareB, setCompareA, setCompareB]);

    /** Compare → Workspace: take A or B to the last workspace task. */
    const openInWorkspace = useCallback(
        (which: 'a' | 'b', lastTask: TaskId) => {
            const content = which === 'a' ? compareA : compareB;
            if (!content.trim())
                return toast(
                    which === 'a'
                        ? 'A is empty — paste the original version first'
                        : 'B is empty — paste the changed version first',
                );
            const prev = input;
            setInput(content);
            goTo(lastTask);
            const msg = `${which === 'a' ? 'Original (A)' : 'Changed version (B)'} opened in ${TASKS[lastTask].label}`;
            if (prev.trim() && prev !== content) toastWithUndo(msg, () => setInput(prev));
            else toast(msg);
        },
        [compareA, compareB, input, setInput, goTo],
    );

    /** Workspace → Compare: your JSON becomes the original (A) or the changed version (B). */
    const sendToCompare = useCallback(
        (as: 'a' | 'b') => {
            const prevA = compareA;
            const prevB = compareB;
            (as === 'a' ? setCompareA : setCompareB)(input);
            goTo('compare');
            const replaced = as === 'a' ? prevA : prevB;
            const msg =
                as === 'a'
                    ? 'Your JSON is now the original (A). Paste the newer version into B.'
                    : 'Your JSON is now the changed version (B). Paste the older version into A.';
            if (replaced.trim() && replaced !== input)
                toastWithUndo(msg, () => {
                    setCompareA(prevA);
                    setCompareB(prevB);
                });
            else toast(msg);
        },
        [compareA, compareB, input, setCompareA, setCompareB, goTo],
    );

    const setOption = useCallback(
        <K extends keyof TaskOptions>(key: K, value: TaskOptions[K]) =>
            setOptions((o) => ({ ...o, [key]: value })),
        [setOptions],
    );

    return {
        task,
        def,
        isCompare,
        text,
        setText,
        compareB,
        setCompareB,
        read,
        readB,
        outcome,
        marks,
        options,
        setOption,
        goTo,
        loadSample,
        clear,
        swap,
        openInWorkspace,
        sendToCompare,
    };
}

export type WorkspaceModel = ReturnType<typeof useWorkspace>;
