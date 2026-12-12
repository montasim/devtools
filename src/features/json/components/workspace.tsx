import { CheckmarkCircle02Icon, NoteEditIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Segmented } from '@/components/ui/segmented';
import { OptionsStrip, StatusBar } from '@/components/workspace/mode';
import { GUIDE_PANE_EVENT } from '@/features/guide/guides';
import { withoutValues } from '@/features/json/engine/env';
import { DOCUMENT_SPLIT } from '@/features/security/components/layout';
import { ShareDialog } from '@/features/share/components/share-dialog';
import { useFullScreen } from '@/hooks/use-full-screen';
import { useSetting } from '@/features/settings/app-settings';
import { useLibraryStore } from '@/stores/library-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useEmbedded } from '@/features/security/components/embedded';
import { cn } from '@/lib/utils';

import { useWorkspace } from '../hooks/use-workspace';
import {
    INPUT_COPY,
    keepsInLibrary,
    TASKS,
    taskLink,
    type TaskId,
    toolOf,
    toolOrder,
} from '../tasks/registry';
import { documentKey } from '../workspace-keys';
import type { CodeEditorHandle } from './code-editor';
import { CompareInputs } from './compare-inputs';
import { ImportDialog, readFileAs, readUtf8File } from './import-dialog';
import { InputPane } from './input-pane';
import { optionsInBar } from './quick-input';
import { hasTaskOptions, TaskOptionsBar } from './task-options';
import { TreeInspector } from './tree-inspector';
import { MarkdownOutline } from './markdown-tools';
import { WorkspaceStatus } from './workspace-status';
import { OutputPane } from './output-pane';
import { QuickInput } from './quick-input';
import { SAVE_FORM_ID, SaveDialog } from './save-dialog';
import { TaskToolbar } from './task-toolbar';

const MAX_FILE = 5 * 1024 * 1024;
/** In a wide workspace, comparison panes take 75% of the screen height. */
const COMPARE_INPUT_HEIGHT =
    'h-[calc(100dvh-140px-var(--site-header-height,68px))] min-h-[360px] @min-[70rem]/workspace:h-[75dvh] @min-[70rem]/workspace:min-h-[320px]';
const COMPARE_OUTPUT_HEIGHT =
    'h-[calc(100dvh-140px-var(--site-header-height,68px))] min-h-[360px] @min-[70rem]/workspace:h-[75dvh] @min-[70rem]/workspace:min-h-[320px]';

/** The JSON workspace: one input, many tasks, live result — or Compare's two inputs and differences. */
const TREE_TASKS: TaskId[] = ['tree', 'xml-tree', 'yaml-tree', 'toml-tree'];

export function Workspace({ task }: { task: TaskId }) {
    const ws = useWorkspace(task);
    const navigate = useNavigate();
    const embedded = useEmbedded();
    const Main = embedded ? 'div' : 'main';
    const fileEncode = task === 'b64-encode';
    const inputImport = INPUT_COPY[ws.def.input];
    const binaryImport = fileEncode || inputImport.binary;
    const save = useLibraryStore((s) => s.save);
    const addLink = useLibraryStore((s) => s.addLink);
    const tool = toolOf(task);
    // The workspace task to return to from Compare (only one of this tool's own tasks)
    const storedLast = useWorkspaceStore((s) => s.lastTask[tool.id]);
    const lastTask =
        storedLast && TASKS[storedLast]?.tool === tool.id ? storedLast : tool.defaultTask;
    const outWrap = useWorkspaceStore((s) => s.outWrap);
    const setOutWrap = useWorkspaceStore((s) => s.setOutWrap);
    const refA = useRef<CodeEditorHandle>(null);
    const refB = useRef<CodeEditorHandle>(null);

    const [pane, setPane] = useState<'input' | 'output'>('input');
    // A guided tour shows the pane its step points at (on small screens only one pane shows)
    useEffect(() => {
        const show = (e: Event) => setPane((e as CustomEvent<'input' | 'output'>).detail);
        window.addEventListener(GUIDE_PANE_EVENT, show);
        return () => window.removeEventListener(GUIDE_PANE_EVENT, show);
    }, []);
    const [saveOpen, setSaveOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    // .env files hold secrets: Save, Share and Email get •••• for every value unless the user ticks Include
    const secret = tool.id === 'env';
    const [withValues, setWithValues] = useState(false);
    const masked = secret && !withValues;
    const kept = (t: string) => (masked ? withoutValues(t, ws.def.input === 'json') : t);
    const secrets = secret ? { include: withValues, onInclude: setWithValues } : undefined;
    // Compare: Original | Changed full screen (only exists in Compare, so leaving it exits)
    const { full: inputsFull, toggle: toggleInputsFull, exit: exitInputsFull } = useFullScreen();
    useEffect(() => {
        if (!ws.isCompare) exitInputsFull();
    }, [ws.isCompare, exitInputsFull]);
    const [importTarget, setImportTarget] = useState<'a' | 'b' | null>(null);
    const stacked = !!ws.def.stacked && !ws.isCompare;
    const treeTask = TREE_TASKS.includes(task);
    const writingTask = task === 'md-to-html' || task === 'md-preview';
    const pdfDocument = task === 'text-to-pdf' || task === 'md-to-pdf' || task === 'md-to-word';
    // The spec's options strip: the task's settings sit above both panes, the status bar below
    const stripOptions = !stacked && !pdfDocument && hasTaskOptions(task) && !optionsInBar(ws.def);
    const inputEmpty = !(ws.def.preserveWhitespace ? ws.text : ws.text.trim());
    // Quick utilities and big files have no Save / Share (see keepsInLibrary)
    const library = keepsInLibrary(task);
    // Save and Share wait for input that reads (valid JSON on the JSON tool, and so on)
    const keptInput = ws.outcome.status === 'ok' ? ws.outcome.result.keptInput : undefined;
    const libraryInput = task === 'sql-diagram' ? (keptInput ?? '') : kept(ws.text);
    const canShare =
        library &&
        ws.read.status === 'ok' &&
        (task !== 'sql-diagram' || (keptInput !== undefined && ws.read.text === ws.text));
    const canSave = canShare;

    // Settings → Ask before leaving unsaved work: closing the tab asks while the input isn't saved
    const [warnUnsaved] = useSetting('unsaved-warning');
    const savedHere = useLibraryStore((s) =>
        s.saved.some((i) => i.task === task && i.content === libraryInput),
    );
    useEffect(() => {
        if (!warnUnsaved || !canSave || savedHere) return;
        const ask = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', ask);
        return () => window.removeEventListener('beforeunload', ask);
    }, [warnUnsaved, canSave, savedHere]);
    const resultStatus = ws.outcome.status;
    const resultHint =
        resultStatus === 'ok'
            ? 'Ready'
            : resultStatus === 'need-b'
              ? 'Add changed version'
              : resultStatus !== 'empty'
                ? 'Check input'
                : '';

    // Keyboard: Ctrl+S save (again inside the dialog: confirm), Ctrl+O import, Alt+↓/↑ step through tasks, Alt+S swap A and B
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const mod = e.metaKey || e.ctrlKey;
            if (mod && e.key.toLowerCase() === 's') {
                e.preventDefault();
                if (saveOpen)
                    (
                        document.getElementById(SAVE_FORM_ID) as HTMLFormElement | null
                    )?.requestSubmit();
                else if (canSave) setSaveOpen(true);
            } else if (mod && e.key === 'Enter' && ws.stale) {
                e.preventDefault();
                ws.run();
            } else if (mod && e.key.toLowerCase() === 'o') {
                e.preventDefault();
                setImportTarget('a');
            } else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                e.preventDefault();
                const order = toolOrder(tool.id);
                const i = order.indexOf(task) + (e.key === 'ArrowDown' ? 1 : -1);
                ws.goTo(order[(i + order.length) % order.length]);
            } else if (e.altKey && e.key.toLowerCase() === 's' && ws.isCompare) {
                e.preventDefault();
                ws.swap();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [canSave, saveOpen, task, ws, tool.id]);

    const encodeFile = (data: string, name: string) => {
        const destination = 'b64-from-file';
        const key = documentKey(destination);
        const { docs, setDoc } = useWorkspaceStore.getState();
        const previous = docs[key] ?? '';
        setDoc(key, data);
        void navigate(taskLink(destination));
        toast(`Opened ${name}`, {
            action: previous ? { label: 'Undo', onClick: () => setDoc(key, previous) } : undefined,
        });
    };

    // Dropping a file straight onto the editor still works
    const openFile = async (file: File) => {
        try {
            if (file.size > MAX_FILE)
                return void toast.error('That file is over 5 MB — try a smaller one');
            const data =
                binaryImport || inputImport.accept
                    ? await readFileAs(file, binaryImport)
                    : await readUtf8File(file);
            if (fileEncode) return encodeFile(data, file.name);
            ws.setText(data);
            toast(`Opened ${file.name}`);
        } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Couldn’t read that file.');
        }
    };

    return (
        <>
            <TaskToolbar
                task={task}
                lastTask={lastTask}
                canSave={canSave}
                canShare={canShare}
                inputEmpty={inputEmpty}
                library={library}
                onPick={ws.goTo}
                onSave={() => setSaveOpen(true)}
                onShare={() => setShareOpen(true)}
            />

            {/* Only this area scrolls, so the scrollbar starts below the toolbar */}
            <Main
                id={embedded ? undefined : 'main'}
                data-guide="app-main"
                className="page-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {/* Short inputs (search, a few words, one file): a bar above a full-width result */}
                {stacked ? (
                    // Fills the space under the header, whether or not there is a task bar
                    <div id="panes" data-enter-group className="flex h-full min-h-[360px] flex-col">
                        <OutputPane
                            ws={ws}
                            refA={refA}
                            refB={refB}
                            onShowInput={() => {}}
                            bar={(actions) => (
                                <QuickInput
                                    ws={ws}
                                    onImport={() => setImportTarget('a')}
                                    onFile={openFile}
                                    actions={actions}
                                />
                            )}
                        />
                    </div>
                ) : (
                    <div className={cn('min-w-0', !ws.isCompare && 'flex h-full flex-col')}>
                        {/* Small screens: switch between input and result */}
                        {!pdfDocument && pane === 'input' && (
                            <p role="status" className="sr-only @min-[70rem]/workspace:hidden">
                                {resultStatus === 'ok'
                                    ? 'Result ready. Select the Result tab to view it.'
                                    : resultHint}
                            </p>
                        )}
                        <Segmented
                            variant="tabs"
                            className={cn(
                                'mb-3 shrink-0 border border-slate-200 @min-[70rem]/workspace:hidden dark:border-white/10',
                                pdfDocument && 'hidden',
                            )}
                            itemClassName="text-slate-800 dark:text-slate-100"
                            ariaLabel="Show"
                            items={[
                                {
                                    value: 'input',
                                    label: 'Input',
                                    icon: <HugeiconsIcon icon={NoteEditIcon} size={14} />,
                                },
                                {
                                    value: 'output',
                                    label: (
                                        <>
                                            Result
                                            {resultHint && (
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'ws-pop rounded px-1 py-0.5 text-[10px] leading-none',
                                                        resultStatus === 'ok'
                                                            ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/35 dark:text-brand-200'
                                                            : 'bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200',
                                                    )}
                                                >
                                                    {resultHint}
                                                </span>
                                            )}
                                        </>
                                    ),
                                    icon: <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />,
                                },
                            ]}
                            value={pane}
                            onChange={setPane}
                        />

                        {stripOptions && (
                            <OptionsStrip className="no-scrollbar flex-nowrap overflow-x-auto whitespace-nowrap">
                                <TaskOptionsBar
                                    task={task}
                                    options={ws.options}
                                    setOption={ws.setOption}
                                    wrap={outWrap}
                                    onWrapChange={
                                        ws.isCompare && ws.options.compare.view === 'side'
                                            ? setOutWrap
                                            : undefined
                                    }
                                />
                            </OptionsStrip>
                        )}
                        {/* Tree tasks: the panes and the Selected · Query inspector side by side */}
                        <div
                            className={
                                treeTask || writingTask
                                    ? 'flex min-h-[360px] min-w-0 flex-1'
                                    : 'contents'
                            }
                        >
                            {/* In Compare: A | B side by side on top, differences full width below */}
                            <div
                                id="panes"
                                data-enter-group
                                className={cn(
                                    pdfDocument ? DOCUMENT_SPLIT : 'grid',
                                    !pdfDocument &&
                                        !ws.isCompare &&
                                        'min-h-[360px] min-w-0 flex-1 grid-rows-[minmax(0,1fr)] @min-[70rem]/workspace:grid-cols-2',
                                )}
                            >
                                <section
                                    id="pane-input"
                                    data-guide={
                                        ws.isCompare
                                            ? 'cmp-inputs'
                                            : task === 'schema'
                                              ? 'schema-input'
                                              : undefined
                                    }
                                    aria-labelledby="input-heading"
                                    className={cn(
                                        'flex flex-col overflow-hidden border-line bg-surface @min-[70rem]/workspace:flex',
                                        // Compare's full screen: Original | Changed fill the window (the strip's button or Esc brings them back)
                                        inputsFull
                                            ? 'fixed inset-0 z-40 md:flex-row'
                                            : ws.isCompare
                                              ? cn(COMPARE_INPUT_HEIGHT, 'border-b md:flex-row')
                                              : cn(
                                                    'min-h-0',
                                                    !pdfDocument &&
                                                        '@min-[70rem]/workspace:border-r',
                                                ),
                                        !pdfDocument &&
                                            pane === 'output' &&
                                            !inputsFull &&
                                            'hidden',
                                    )}
                                >
                                    {ws.isCompare ? (
                                        <CompareInputs
                                            ws={ws}
                                            lastTask={lastTask}
                                            refA={refA}
                                            refB={refB}
                                            onImport={setImportTarget}
                                            full={inputsFull}
                                            onToggleFull={toggleInputsFull}
                                        />
                                    ) : (
                                        <InputPane
                                            ws={ws}
                                            editorRef={refA}
                                            onImport={() => setImportTarget('a')}
                                            onFileDrop={openFile}
                                        />
                                    )}
                                </section>
                                <div
                                    className={cn(
                                        'flex min-h-0 min-w-0 @min-[70rem]/workspace:flex',
                                        ws.isCompare && COMPARE_OUTPUT_HEIGHT,
                                        !pdfDocument && pane === 'input' && 'hidden',
                                    )}
                                >
                                    <OutputPane
                                        ws={ws}
                                        refA={refA}
                                        refB={refB}
                                        onShowInput={() => setPane('input')}
                                        optionsInStrip={stripOptions}
                                    />
                                </div>
                            </div>
                            {writingTask && <MarkdownOutline text={ws.text} editor={refA} />}
                            {treeTask && (
                                <TreeInspector
                                    value={
                                        ws.outcome.status === 'ok' &&
                                        ws.outcome.result.view.kind === 'tree'
                                            ? ws.outcome.result.view.value
                                            : undefined
                                    }
                                />
                            )}
                        </div>
                        {!pdfDocument && (
                            <StatusBar>
                                <WorkspaceStatus ws={ws} />
                            </StatusBar>
                        )}
                    </div>
                )}
            </Main>

            <SaveDialog
                open={saveOpen}
                onOpenChange={(o) => {
                    setSaveOpen(o);
                    if (!o) setWithValues(false);
                }}
                task={task}
                secrets={secrets}
                onSave={(title) => {
                    if (task === 'sql-diagram' && !canSave) return;
                    save({
                        title,
                        task,
                        content: libraryInput,
                        contentB: ws.isCompare ? kept(ws.compareB) : undefined,
                    });
                    setSaveOpen(false);
                    setWithValues(false);
                    toast(`Saved “${title}”`, {
                        action: {
                            label: 'View',
                            onClick: () => window.location.assign('/library#saved'),
                        },
                    });
                }}
            />
            <ShareDialog
                open={shareOpen}
                onOpenChange={(o) => {
                    setShareOpen(o);
                    if (!o) setWithValues(false);
                }}
                task={task}
                secrets={secrets}
                content={libraryInput}
                contentB={ws.isCompare ? kept(ws.compareB) : undefined}
                options={ws.options}
                onCreated={addLink}
                // Email sends what you see: the result as text (or your input before there is one)
                emailText={
                    masked
                        ? kept(ws.text)
                        : ws.outcome.status === 'ok'
                          ? (ws.outcome.result.copy ?? ws.text)
                          : libraryInput
                }
            />
            <ImportDialog
                open={importTarget !== null}
                onOpenChange={(o) => !o && setImportTarget(null)}
                title={
                    importTarget === 'b'
                        ? 'Import changed version (B)'
                        : ws.isCompare
                          ? 'Import original version (A)'
                          : `Import ${tool.name}`
                }
                into={
                    importTarget === 'b'
                        ? 'the changed version'
                        : ws.isCompare
                          ? 'the original version'
                          : 'your input'
                }
                accept={inputImport.accept}
                binary={binaryImport}
                onImport={(text, from) => {
                    if (fileEncode) return encodeFile(text, from);
                    const setter = importTarget === 'b' ? ws.setCompareB : ws.setText;
                    const prev = importTarget === 'b' ? ws.compareB : ws.text;
                    setter(text);
                    // Replacing something: offer Undo
                    if (prev.trim())
                        toast(`Imported ${from}`, {
                            action: { label: 'Undo', onClick: () => setter(prev) },
                        });
                    else toast(`Imported ${from}`);
                    (importTarget === 'b' ? refB : refA).current?.focus();
                }}
            />
        </>
    );
}
