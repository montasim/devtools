import { useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo } from 'react';
import { toast } from 'sonner';

import { useLibraryStore } from '@/stores/library-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

import { csvPathLines, pathLines, withoutValues, xmlPathLines, yamlPathLines } from '../engine';
import type { LineMark } from '../components/code-editor';
import { DEFAULT_OPTIONS, type TaskOptions } from '../tasks/options';
import { keepsInLibrary, TASKS, type TaskId, taskLink, toolOf } from '../tasks/registry';
import { type ReadResult, readInput, runTask, type TaskResult } from '../tasks/run-task';
import { inputKey, workspaceKeys } from '../workspace-keys';
import { useSettledInput } from './use-settled-input';
import { useEngineReady } from './use-engine';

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
    const remember = useLibraryStore((s) => s.remember);
    const def = TASKS[task];
    const tool = toolOf(task);
    const isCompare = !!def.twoInputs;
    // Each tool keeps its own text and settings
    const keys = workspaceKeys(tool.id);

    // Documents and settings live in the workspace store (saved on this device)
    const inputId = inputKey(task);
    const input = useWorkspaceStore((s) => s.docs[inputId] ?? '');
    const compareA = useWorkspaceStore((s) => s.docs[keys.compareA] ?? '');
    const compareB = useWorkspaceStore((s) => s.docs[keys.compareB] ?? '');
    const storedOptions = useWorkspaceStore((s) => s.options[tool.id]);
    const options = useMemo<TaskOptions>(
        () => ({ ...DEFAULT_OPTIONS, ...storedOptions }),
        [storedOptions],
    );
    const setDoc = useWorkspaceStore((s) => s.setDoc);
    const setOptions = useWorkspaceStore((s) => s.setOptions);
    const setLastTask = useWorkspaceStore((s) => s.setLastTask);
    const setInput = useCallback((v: string) => setDoc(inputId, v), [setDoc, inputId]);
    const setCompareA = useCallback(
        (v: string) => setDoc(keys.compareA, v),
        [setDoc, keys.compareA],
    );
    const setCompareB = useCallback(
        (v: string) => setDoc(keys.compareB, v),
        [setDoc, keys.compareB],
    );

    // Workspace and Compare keep separate text (switching modes never overwrites the other)
    const text = isCompare ? compareA : input;
    const setText = isCompare ? setCompareA : setInput;

    useEffect(() => {
        if (!isCompare) setLastTask(tool.id, task);
    }, [task, isCompare, setLastTask, tool.id]);

    // Typing stays instant; the result follows a beat behind for big inputs
    const settled = useSettledInput(text, isCompare ? compareB : '');
    const deferredA = settled.a;
    const deferredB = settled.b;
    // CSV reads with the chosen delimiter (auto-detected by default), SQL in the chosen dialect
    const { csvDelimiter, sqlDialect } = options;
    const { preserveWhitespace } = def;
    const settings = useMemo(
        () => ({
            csvDelimiter,
            sqlDialect,
            preserveWhitespace,
            csvStrict: task === 'csv-validate',
        }),
        [csvDelimiter, sqlDialect, preserveWhitespace, task],
    );
    // Read again once an on-demand engine (terser) is in
    const engine = useEngineReady(def.input);
    const read = useMemo(
        () => readInput(deferredA, def.input, settings),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `engine` re-reads once terser is in
        [deferredA, def.input, settings, engine],
    );
    const readB = useMemo(
        () => (isCompare ? readInput(deferredB, def.input, settings) : null),
        [isCompare, deferredB, def.input, settings],
    );

    const outcome = useMemo<Outcome>(() => {
        // Browse tasks (Unicode lookup, emoji, charts) show everything while the search is empty
        if (read.status === 'empty' && def.browse)
            return {
                status: 'ok',
                result: runTask(task, { status: 'ok', kind: def.input, text: '' }, options),
            };
        if (read.status === 'empty') return { status: 'empty' };
        if (read.status === 'error') return { status: 'error', read };
        if (isCompare) {
            if (!readB || readB.status === 'empty') return { status: 'need-b' };
            if (readB.status === 'error') return { status: 'error-b', read: readB };
        }
        try {
            return {
                status: 'ok',
                result: runTask(task, read, options, readB?.status === 'ok' ? readB : undefined),
            };
        } catch (e) {
            return { status: 'failed', message: (e as Error).message };
        }
    }, [read, readB, isCompare, task, options, def.browse, def.input]);

    // Line markers: the error line, or every Compare difference in A and B
    const marks = useMemo(() => {
        const a = new Map<number, LineMark>();
        const b = new Map<number, LineMark>();
        if (outcome.status === 'error' && !outcome.read.error.kind)
            a.set(outcome.read.error.line, 'err');
        if (outcome.status === 'error-b' && !outcome.read.error.kind)
            b.set(outcome.read.error.line, 'err');
        // Where each path sits in the editors (XML, YAML and CSV map their converted paths back to lines)
        const linesOf = (text: string, r: typeof read | null) => {
            if (r?.status !== 'ok') return pathLines(text);
            if (r.xml) return xmlPathLines(r.xml);
            if (r.yaml) return yamlPathLines(r.yaml.doc, r.yaml.lines);
            if (r.csv) return csvPathLines(r.csv);
            return pathLines(text);
        };
        // Line compares (SQL, Markdown) bring their own line of each difference
        const view = outcome.status === 'ok' ? outcome.result.view : null;
        const own = view?.kind === 'compare' ? view.lines : undefined;
        const pathsA = isCompare ? (own?.a ?? linesOf(deferredA, read)) : null;
        const pathsB = isCompare ? (own?.b ?? linesOf(deferredB, readB)) : null;
        if (view?.kind === 'compare' && pathsA && pathsB) {
            const la = pathsA;
            const lb = pathsB;
            for (const c of view.changes) {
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
            pathsA,
            pathsB,
        };
    }, [outcome, deferredA, deferredB, isCompare, read, readB]);

    // Remember successful work for My library → Recent (a quiet moment after typing stops)
    const keptInput = outcome.status === 'ok' ? outcome.result.keptInput : undefined;
    useEffect(() => {
        if (outcome.status !== 'ok' || !keepsInLibrary(task)) return;
        const t = window.setTimeout(() => {
            // Recent never keeps a .env file's values
            const keep = (t: string) =>
                TASKS[task].tool === 'env' ? withoutValues(t, TASKS[task].input === 'json') : t;
            remember({
                task,
                content: keptInput ?? keep(text),
                contentB: isCompare ? keep(compareB) : undefined,
            });
        }, 2500);
        return () => window.clearTimeout(t);
    }, [outcome.status, keptInput, task, text, compareB, isCompare, remember]);

    // ---------- Actions ----------
    const goTo = useCallback((next: TaskId) => navigate(taskLink(next)), [navigate]);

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
            if (!tool.compareTask) return;
            const prevA = compareA;
            const prevB = compareB;
            (as === 'a' ? setCompareA : setCompareB)(input);
            goTo(tool.compareTask);
            const replaced = as === 'a' ? prevA : prevB;
            const msg =
                as === 'a'
                    ? `Your ${tool.name} is now the original (A). Paste the newer version into B.`
                    : `Your ${tool.name} is now the changed version (B). Paste the older version into A.`;
            if (replaced.trim() && replaced !== input)
                toastWithUndo(msg, () => {
                    setCompareA(prevA);
                    setCompareB(prevB);
                });
            else toast(msg);
        },
        [compareA, compareB, input, setCompareA, setCompareB, goTo, tool],
    );

    const setOption = useCallback(
        <K extends keyof TaskOptions>(key: K, value: TaskOptions[K]) =>
            setOptions(tool.id, (o) => ({ ...o, [key]: value }), DEFAULT_OPTIONS),
        [setOptions, tool.id],
    );

    return {
        task,
        def,
        tool,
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
        clear,
        swap,
        openInWorkspace,
        sendToCompare,
        /** On Run (Settings): the input changed since the result; run() works it out. */
        stale: settled.stale,
        run: settled.run,
    };
}

export type WorkspaceModel = ReturnType<typeof useWorkspace>;
