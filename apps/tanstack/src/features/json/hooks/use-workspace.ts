import { useNavigate } from '@tanstack/react-router';
import { useCallback, useDeferredValue, useEffect, useMemo } from 'react';
import { toast } from 'sonner';

import { useLibraryStore } from '@/stores/library-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

import {
    COMPARE_A,
    COMPARE_A_CSV,
    COMPARE_A_MARKDOWN,
    COMPARE_A_SQL,
    COMPARE_A_CSS,
    COMPARE_A_HTML,
    COMPARE_A_TEXT,
    COMPARE_A_XML,
    COMPARE_A_YAML,
    COMPARE_B,
    COMPARE_B_CSV,
    COMPARE_B_MARKDOWN,
    COMPARE_B_SQL,
    COMPARE_B_CSS,
    COMPARE_B_HTML,
    COMPARE_B_TEXT,
    COMPARE_B_XML,
    COMPARE_B_YAML,
    csvPathLines,
    pathLines,
    SAMPLE,
    SAMPLE_CSV,
    SAMPLE_ESCAPED,
    SAMPLE_MARKDOWN,
    SAMPLE_SQL,
    SAMPLE_CSS,
    SAMPLE_HTML,
    SAMPLE_CASE_TEXT,
    SAMPLE_MESSY_TEXT,
    SAMPLE_SQL_ESCAPED,
    SAMPLE_SQL_TEXT,
    SAMPLE_TEXT,
    SAMPLE_TOON,
    SAMPLE_XML,
    SAMPLE_YAML,
    xmlPathLines,
    yamlPathLines,
} from '../engine';
import { ENCODE_SAMPLES } from '../engine/encode/samples';
import type { LineMark } from '../components/code-editor';
import { DEFAULT_OPTIONS, type TaskOptions } from '../tasks/options';
import {
    type InputKind,
    keepsInLibrary,
    TASKS,
    type TaskId,
    taskLink,
    toolOf,
} from '../tasks/registry';
import { type ReadResult, readInput, runTask, type TaskResult } from '../tasks/run-task';
import { inputKey, workspaceKeys } from '../workspace-keys';

export type Outcome =
    | { status: 'empty' }
    | { status: 'error'; read: Extract<ReadResult, { status: 'error' }> }
    | { status: 'need-b' }
    | { status: 'error-b'; read: Extract<ReadResult, { status: 'error' }> }
    | { status: 'failed'; message: string }
    | { status: 'ok'; result: TaskResult };

/** Sample text per input language (JSON's comes from the sample data). */
const SAMPLES: Partial<Record<InputKind, string>> = {
    xml: SAMPLE_XML,
    yaml: SAMPLE_YAML,
    csv: SAMPLE_CSV,
    sql: SAMPLE_SQL,
    css: SAMPLE_CSS,
    html: SAMPLE_HTML,
    markdown: SAMPLE_MARKDOWN,
    toon: SAMPLE_TOON,
    text: SAMPLE_TEXT,
};
/** Compare's sample A and B per input language. */
const COMPARE_SAMPLES: Partial<Record<InputKind, [string, string]>> = {
    xml: [COMPARE_A_XML, COMPARE_B_XML],
    yaml: [COMPARE_A_YAML, COMPARE_B_YAML],
    csv: [COMPARE_A_CSV, COMPARE_B_CSV],
    sql: [COMPARE_A_SQL, COMPARE_B_SQL],
    css: [COMPARE_A_CSS, COMPARE_B_CSS],
    html: [COMPARE_A_HTML, COMPARE_B_HTML],
    text: [COMPARE_A_TEXT, COMPARE_B_TEXT],
    markdown: [COMPARE_A_MARKDOWN, COMPARE_B_MARKDOWN],
};
/** Tasks whose sample differs from their input language's (escaped text to unescape…). */
const TASK_SAMPLES: Partial<Record<TaskId, string>> = {
    unescape: SAMPLE_ESCAPED,
    'sql-escape': SAMPLE_SQL_TEXT,
    'sql-unescape': SAMPLE_SQL_ESCAPED,
    'text-case': SAMPLE_CASE_TEXT,
    'text-clean': SAMPLE_MESSY_TEXT,
};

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
    const deferredA = useDeferredValue(text);
    const deferredB = useDeferredValue(compareB);
    // CSV reads with the chosen delimiter (auto-detected by default), SQL in the chosen dialect
    const { csvDelimiter, sqlDialect } = options;
    const settings = useMemo(() => ({ csvDelimiter, sqlDialect }), [csvDelimiter, sqlDialect]);
    const read = useMemo(
        () => readInput(deferredA, def.input, settings),
        [deferredA, def.input, settings],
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
        if (outcome.status === 'error') a.set(outcome.read.error.line, 'err');
        if (outcome.status === 'error-b') b.set(outcome.read.error.line, 'err');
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
    useEffect(() => {
        if (outcome.status !== 'ok' || !keepsInLibrary(task)) return;
        const t = window.setTimeout(
            () => remember({ task, content: text, contentB: isCompare ? compareB : undefined }),
            2500,
        );
        return () => window.clearTimeout(t);
    }, [outcome.status, task, text, compareB, isCompare, remember]);

    // ---------- Actions ----------
    const goTo = useCallback((next: TaskId) => navigate(taskLink(next)), [navigate]);

    const loadSample = useCallback(() => {
        const prevA = text;
        const prevB = compareB;
        if (isCompare) {
            const [a, b] = COMPARE_SAMPLES[def.input] ?? [
                JSON.stringify(COMPARE_A, null, 2),
                JSON.stringify(COMPARE_B, null, 2),
            ];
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
            TASK_SAMPLES[task] ??
            ENCODE_SAMPLES[task]?.() ??
            SAMPLES[def.input] ??
            JSON.stringify(SAMPLE, null, 2);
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
        loadSample,
        clear,
        swap,
        openInWorkspace,
        sendToCompare,
    };
}

export type WorkspaceModel = ReturnType<typeof useWorkspace>;
