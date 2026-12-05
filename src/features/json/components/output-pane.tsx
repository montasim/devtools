import {
    ArrowExpand01Icon,
    ArrowShrink01Icon,
    Copy01Icon,
    Tick02Icon,
    ZapIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useCopy } from '@/hooks/use-copy';
import { useFullScreen } from '@/hooks/use-full-screen';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/stores/workspace-store';

import { FileNameDialog } from '../download/file-name-dialog';
import { formatsFor } from '../download/formats';
import { useDownload } from '../download/use-download';
import type { ChangeKind, Json } from '../engine';
import type { WorkspaceModel } from '../hooks/use-workspace';
import type { TaskOptions } from '../tasks/options';
import { isSingleTask, resultActions, TASK_IDS, type TaskId } from '../tasks/registry';
import type { CodeEditorHandle } from './code-editor';
import { DownloadButton } from './download-button';
import { DiffSummary } from './result/compare-view';
import { ResultContent } from './result/result-content';
import { EmptyState, ErrorState, FailedState, NeedBState } from './result/states';
import { ResultTransition } from './result-transition';
import { optionsInBar } from './quick-input';
import { hasTaskOptions, OptionSeg, TaskOptionsBar } from './task-options';

interface OutputPaneProps {
    ws: WorkspaceModel;
    refA: React.RefObject<CodeEditorHandle | null>;
    refB: React.RefObject<CodeEditorHandle | null>;
    /** Phones: bring the input pane back into view (e.g. "Show me line 3"). */
    onShowInput: () => void;
    /**
     * Stacked tasks: the input bar (search, filters), drawn as the card's own header with the result's
     * actions at its end — one card, also in full screen.
     */
    bar?: (actions: React.ReactNode) => React.ReactNode;
}

const INDENT_ORDER = ['2', '4', 'tab'];
const VIEW_ORDER = ['list', 'side'];

/**
 * Which way the result moves after a change: a later task (or option) comes in from the right,
 * an earlier one from the left; a setting that changes the result in place fades it up.
 * Returns null when nothing that moves the result changed. Changes during the first moments
 * (stored settings loading) never animate.
 */
function useResultMotion(task: TaskId, o: TaskOptions) {
    const sig = `${task}|${o.indent}|${o.compare.view}|${o.schemaMode}|${o.sortKeys}|${o.compare.ignoreOrder}|${o.compare.ignoreCase}`;
    const current = { sig, task, indent: String(o.indent), view: o.compare.view };
    // Stored settings load in the first moments; those changes never animate
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const t = window.setTimeout(() => setReady(true), 600);
        return () => window.clearTimeout(t);
    }, []);
    const [motion, setMotion] = useState({ key: sig, dir: 0, from: current });
    if (motion.from.sig !== sig) {
        const p = motion.from;
        const sign = (list: readonly string[], a: string, b: string) =>
            Math.sign(list.indexOf(a) - list.indexOf(b));
        const dir = !ready
            ? 0
            : p.task !== task
              ? sign(TASK_IDS, task, p.task)
              : p.indent !== current.indent
                ? sign(INDENT_ORDER, current.indent, p.indent)
                : p.view !== current.view
                  ? sign(VIEW_ORDER, current.view, p.view)
                  : 0;
        setMotion({ key: ready ? sig : motion.key, dir, from: current });
    }
    return { key: motion.key, dir: motion.dir };
}

export function OutputPane({ ws, refA, refB, onShowInput, bar }: OutputPaneProps) {
    const { task, def, outcome, options, setOption } = ws;
    const wrap = useWorkspaceStore((s) => s.outWrap);
    const setWrap = useWorkspaceStore((s) => s.setOutWrap);
    // The emoji grid is copied one emoji at a time: no Copy / Download for the whole result
    // Only the actions that mean something for this result (see resultActions)
    const act = resultActions(task);
    // Nothing to put after the bar's divider: no divider either
    const hasActions =
        act.copy || act.download || act.fullScreen || (hasTaskOptions(task) && !optionsInBar(def));
    const { copy, copied } = useCopy();
    const download = useDownload();
    // Full screen: the result fills the window; Esc (or the same button) brings it back
    const { full, toggle: toggleFull } = useFullScreen();
    // Compare: the difference chips live in this header and filter the list below
    const [diffFilter, setDiffFilter] = useState<ChangeKind | null>(null);
    const diffChanges =
        outcome.status === 'ok' && outcome.result.view.kind === 'compare'
            ? outcome.result.view.changes
            : null;

    const result = outcome.status === 'ok' ? outcome.result : null;
    const formats = useMemo(
        () =>
            result
                ? formatsFor(result, {
                      taskLabel: def.label,
                      value:
                          ws.read.status === 'ok' ? (ws.read.value as Json | undefined) : undefined,
                      inputKindJson: def.input === 'json',
                  })
                : [],
        [result, def, ws.read],
    );
    const canCopy = !!result?.copy;
    const copyResult = () => result?.copy && copy(result.copy, `${def.label} result copied`);

    // Ctrl+Shift+C copies the result from anywhere
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (
                (e.metaKey || e.ctrlKey) &&
                e.shiftKey &&
                e.key.toLowerCase() === 'c' &&
                act.copy &&
                result?.copy
            ) {
                e.preventDefault();
                copy(result.copy, `${def.label} result copied`);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [result, copy, def.label, act.copy]);

    const motion = useResultMotion(task, options);
    const showLine = (line: number, col?: number) => {
        onShowInput();
        refA.current?.revealLine(line, col);
    };

    const stackedActions = (
        <>
            {hasTaskOptions(task) && !optionsInBar(def) && (
                <div className="flex items-center text-xs">
                    <TaskOptionsBar task={task} options={options} setOption={setOption} />
                </div>
            )}
            {act.copy && (
                <Button
                    variant="primary"
                    size="sm"
                    disabled={!canCopy}
                    onClick={copyResult}
                    title="Copy result (Ctrl+Shift+C)"
                    className={cn('px-3', copied && 'copied')}
                >
                    <HugeiconsIcon
                        key={String(copied)}
                        icon={copied ? Tick02Icon : Copy01Icon}
                        size={14}
                    />
                    <span className="hidden md:inline">{copied ? 'Copied' : 'Copy'}</span>
                </Button>
            )}
            {act.download && (
                <DownloadButton formats={formats} disabled={!canCopy} onPick={download.start} />
            )}
            {act.fullScreen && (
                <Button
                    variant="primary"
                    size="sm"
                    onClick={toggleFull}
                    title={full ? 'Exit full screen (Esc)' : 'Full screen'}
                    aria-label={full ? 'Exit full screen' : 'Full screen'}
                    aria-pressed={full}
                    className="px-2"
                >
                    <HugeiconsIcon icon={full ? ArrowShrink01Icon : ArrowExpand01Icon} size={14} />
                </Button>
            )}
        </>
    );

    return (
        <>
            <section
                aria-labelledby="output-heading"
                id="pane-output"
                data-guide={
                    ws.isCompare ? 'cmp-result' : task === 'schema' ? 'schema-result' : undefined
                }
                className={cn(
                    'flex min-h-0 flex-1 flex-col overflow-hidden border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900',
                    full ? 'fixed inset-0 z-40' : 'relative rounded-xl border shadow-soft',
                )}
            >
                {/* Stacked tasks: the input bar is the header (title for screen readers only) */}
                {bar && (
                    <h2 id="output-heading" className="sr-only">
                        {isSingleTask(ws.tool.id) ? ws.tool.name : def.label}
                    </h2>
                )}
                {/* Otherwise one row, same height as the input header: title · task options | Compare's difference chips, centred | actions.
          A 3-column grid: the side columns share the spare width equally so the middle sits in the centre of the bar;
          when space runs short the actions keep their full width and the left (options) column shrinks and scrolls. */}
                {bar ? (
                    bar(hasActions ? stackedActions : null)
                ) : (
                    <div className="grid h-11 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-3 border-b border-slate-200 pr-2 pl-4 dark:border-white/10">
                        <div className="flex min-w-0 items-center gap-3">
                            <h2
                                id="output-heading"
                                className="flex shrink-0 items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"
                            >
                                <HugeiconsIcon
                                    icon={def.icon}
                                    size={16}
                                    className="text-brand-600 dark:text-brand-400"
                                />
                                {/* A tool with one task (Emoji) is named after the tool */}
                                <span>{isSingleTask(ws.tool.id) ? ws.tool.name : def.label}</span>
                            </h2>
                            <p className="sr-only">{def.description}</p>
                            {hasTaskOptions(task) && !optionsInBar(def) && (
                                <div
                                    data-guide={task === 'schema' ? 'schema-mode' : undefined}
                                    className="no-scrollbar flex min-w-0 items-center gap-x-4 overflow-x-auto text-xs whitespace-nowrap"
                                >
                                    <TaskOptionsBar
                                        task={task}
                                        options={options}
                                        setOption={setOption}
                                        wrap={wrap}
                                        onWrapChange={
                                            ws.isCompare && options.compare.view === 'side'
                                                ? setWrap
                                                : undefined
                                        }
                                    />
                                </div>
                            )}
                        </div>
                        {diffChanges && diffChanges.length > 0 && (
                            // -translate-x-1: the bar has pl-4 but pr-2, so shift back 4px to sit on the true centre
                            <DiffSummary
                                className="col-start-2 -translate-x-1"
                                changes={diffChanges}
                                filter={
                                    diffChanges.some((c) => c.kind === diffFilter)
                                        ? diffFilter
                                        : null
                                }
                                onFilterChange={setDiffFilter}
                            />
                        )}
                        <div className="col-start-3 flex items-center justify-end gap-3">
                            <div className="flex shrink-0 items-center gap-2">
                                {act.fullScreen && (
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={toggleFull}
                                        title={
                                            full
                                                ? 'Exit full screen (Esc)'
                                                : 'Show the result full screen'
                                        }
                                        aria-pressed={full}
                                        className="px-3"
                                    >
                                        <HugeiconsIcon
                                            icon={full ? ArrowShrink01Icon : ArrowExpand01Icon}
                                            size={14}
                                        />
                                        <span className="hidden lg:inline">
                                            {full ? 'Exit full screen' : 'Full screen'}
                                        </span>
                                    </Button>
                                )}
                                {act.copy && (
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={!canCopy}
                                        onClick={copyResult}
                                        title="Copy result (Ctrl+Shift+C)"
                                        className={cn('px-3', copied && 'copied')}
                                    >
                                        <HugeiconsIcon
                                            key={String(copied)}
                                            icon={copied ? Tick02Icon : Copy01Icon}
                                            size={14}
                                        />
                                        {copied ? 'Copied' : 'Copy'}
                                    </Button>
                                )}
                                {act.download && (
                                    <DownloadButton
                                        formats={formats}
                                        disabled={!canCopy}
                                        onPick={download.start}
                                    />
                                )}
                            </div>
                            {ws.isCompare && (
                                <>
                                    <span
                                        className="h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10"
                                        aria-hidden
                                    />
                                    <div
                                        data-guide="cmp-view"
                                        className="flex shrink-0 items-center text-xs"
                                    >
                                        <OptionSeg
                                            ariaLabel="cmpView"
                                            items={[
                                                { value: 'list', label: 'List' },
                                                { value: 'side', label: 'Side by side' },
                                            ]}
                                            value={options.compare.view}
                                            onChange={(v) =>
                                                setOption('compare', {
                                                    ...options.compare,
                                                    view: v,
                                                })
                                            }
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                <ResultTransition
                    motionKey={result?.view.kind === 'sql-diagram' ? result.view.svg : motion.key}
                    dir={motion.dir}
                    // Opaque, so the browser can scroll it on the GPU instead of repainting every frame
                    className={cn(
                        'min-h-0 flex-1 overflow-auto bg-white dark:bg-zinc-900',
                        ws.isCompare && 'no-scrollbar',
                    )}
                >
                    {renderBody()}
                </ResultTransition>

                {/* Status bar. Not in Compare: its header already shows the count, and Wrap lines does not apply there */}
                {/* Not on single-card pages either: their bar already shows the count, and there is nothing to wrap */}
                {!ws.isCompare && !def.stacked && (
                    <div className="flex items-center gap-3 border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                            <HugeiconsIcon icon={ZapIcon} size={14} className="text-brand-500" />
                            Updates as you type
                        </span>
                        <span className="ml-auto">
                            {result?.meta}
                            {result?.metaStrong && (
                                <strong className="text-brand-600 dark:text-brand-400">
                                    {result.metaStrong}
                                </strong>
                            )}
                        </span>
                        {/* Only where it does something: code results (not cards, lists, previews or reports) */}
                        {!def.stacked && (!result || result.view.kind === 'code') && (
                            <label
                                className="flex cursor-pointer items-center gap-1.5"
                                title="Wrap long lines in the result"
                            >
                                <Checkbox
                                    checked={wrap}
                                    onCheckedChange={(c) => setWrap(c === true)}
                                />
                                Wrap lines
                            </label>
                        )}
                    </div>
                )}

                <FileNameDialog
                    request={
                        download.pending
                            ? { file: download.pending.file, label: download.pending.label }
                            : null
                    }
                    onCancel={download.cancel}
                    onConfirm={download.confirm}
                />
            </section>
        </>
    );

    function renderBody() {
        switch (outcome.status) {
            case 'empty':
                return <EmptyState def={def} />;
            case 'error':
                return (
                    <ErrorState
                        error={outcome.read.error}
                        variant={
                            task === 'validate' ||
                            task === 'xml-validate' ||
                            task === 'yaml-validate' ||
                            task === 'toml-validate' ||
                            task === 'env-check' ||
                            task === 'csv-validate'
                                ? 'validate'
                                : 'default'
                        }
                        input={def.input}
                        onShowLine={() => showLine(outcome.read.error.line, outcome.read.error.col)}
                    />
                );
            case 'need-b':
                return <NeedBState noun={ws.tool.name} />;
            case 'error-b':
                return (
                    <ErrorState
                        which="B"
                        error={outcome.read.error}
                        onShowLine={() =>
                            refB.current?.revealLine(
                                outcome.read.error.line,
                                outcome.read.error.col,
                            )
                        }
                    />
                );
            case 'failed':
                return <FailedState message={outcome.message} />;
        }
        return (
            <ResultContent
                view={outcome.result.view}
                options={options}
                wrap={wrap}
                onCheckSchema={() => {
                    setOption('schemaMode', 'check');
                    ws.goTo('schema');
                }}
                onSchemaChange={(t) => setOption('schemaText', t)}
                compareLines={{ a: ws.marks.pathsA, b: ws.marks.pathsB }}
                compareFilter={diffFilter}
                onReveal={(la, lb) => {
                    onShowInput();
                    if (lb) refB.current?.revealLine(lb);
                    if (la) refA.current?.revealLine(la);
                }}
            />
        );
    }
}
