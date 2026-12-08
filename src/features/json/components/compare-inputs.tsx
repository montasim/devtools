import {
    ArrowDataTransferHorizontalIcon,
    ArrowExpand01Icon,
    ArrowShrink01Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { RefObject } from 'react';

import type { WorkspaceModel } from '../hooks/use-workspace';
import { INPUT_COPY, type TaskId } from '../tasks/registry';
import { sizeLabel } from '../tasks/run-task';
import { type CodeEditorHandle, editorColour } from './code-editor';
import {
    EditorPanel,
    type InputStatus,
    PaneButton,
    PaneClearButton,
    PaneDivider,
    PaneImportButton,
    SideBadge,
} from './editor-panel';
import { inputStatus } from './input-pane';

interface CompareInputsProps {
    ws: WorkspaceModel;
    lastTask: TaskId;
    refA: RefObject<CodeEditorHandle | null>;
    refB: RefObject<CodeEditorHandle | null>;
    onImport: (target: 'a' | 'b') => void;
    /** Original | Changed fill the window. */
    full: boolean;
    onToggleFull: () => void;
}

const roundBtn =
    'grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white';
const workspaceLabel = 'hidden @min-[60rem]/workspace:inline';

/** Original (A) | swap & sample | Changed (B) — side by side from md, stacked on phones. */
export function CompareInputs({
    ws,
    lastTask,
    refA,
    refB,
    onImport,
    full,
    onToggleFull,
}: CompareInputsProps) {
    const readB = ws.readB;
    // JSON keeps its hint; other formats show their own example instead of a JSON one.
    const hint = (side: string) =>
        ws.def.input === 'json'
            ? `{ "paste": "the ${side} version here" }`
            : INPUT_COPY[ws.def.input].placeholder;
    const statusB: InputStatus =
        !readB || readB.status === 'empty'
            ? { tone: 'idle', label: 'Waiting for the changed version' }
            : readB.status === 'error'
              ? {
                    tone: 'err',
                    label: readB.error.kind
                        ? 'Unsupported format'
                        : `Line ${readB.error.line}: ${readB.error.hint || readB.error.message}`,
                }
              : { tone: 'ok', label: `Valid ${ws.tool.name}` };

    return (
        <>
            <EditorPanel
                ref={refA}
                block="a"
                id="input"
                label={`${ws.tool.name} input`}
                heading={
                    <div className="mr-auto flex min-w-0 items-baseline gap-2">
                        <h2 className="flex shrink-0 items-center gap-2 self-center text-sm font-semibold text-slate-900 dark:text-white">
                            <SideBadge side="a" />
                            <span id="input-heading" className="sr-only sm:not-sr-only">
                                Original version
                            </span>
                        </h2>
                    </div>
                }
                actions={
                    <div className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
                        <PaneButton
                            onClick={() => ws.openInWorkspace('a', lastTask)}
                            aria-label="Open original in Workspace"
                            title="Open the original (A) in the Workspace to format, convert or check it"
                        >
                            <HugeiconsIcon icon={Wrench01Icon} size={14} />
                            <span className={workspaceLabel}>Open in Workspace</span>
                        </PaneButton>
                        <PaneImportButton
                            onClick={() => onImport('a')}
                            label="Import original version (A)"
                            title="Import from your computer or a URL (Ctrl+O)"
                        />
                        {ws.text && (
                            <>
                                <PaneDivider className="hidden @min-[60rem]/workspace:block" />
                                <PaneClearButton
                                    onClick={() => ws.clear('a')}
                                    title="Clear input"
                                />
                            </>
                        )}
                    </div>
                }
                value={ws.text}
                aiSource={ws.tool.id === 'json' ? 'original JSON' : undefined}
                onChange={ws.setText}
                placeholder={hint('older')}
                colour={editorColour(ws.def.input)}
                status={inputStatus(ws)}
                meta={sizeLabel(ws.text)}
                error={ws.read.status === 'error' ? ws.read.error : null}
                marks={ws.marks.a}
            />

            {/* The middle strip between A and B: Swap, Full screen and Sample. A vertical strip from md, a bar on phones. */}
            <div
                id="cmp-middle"
                data-guide="cmp-swap"
                role="group"
                aria-label="Compare actions"
                className="flex shrink-0 items-center justify-center gap-2 border-y border-slate-200 bg-slate-50 px-3 py-2 md:flex-col md:border-x md:border-y-0 md:px-2 dark:border-white/10 dark:bg-white/[0.02]"
            >
                {(ws.text || ws.compareB) && (
                    <button
                        type="button"
                        className={roundBtn}
                        onClick={ws.swap}
                        title="Swap original (A) and changed (B) — Alt+S"
                        aria-label="Swap A and B"
                    >
                        <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} size={16} />
                    </button>
                )}
                <button
                    type="button"
                    className={roundBtn}
                    onClick={onToggleFull}
                    aria-pressed={full}
                    title={
                        full ? 'Exit full screen (Esc)' : 'Show Original and Changed full screen'
                    }
                    aria-label={full ? 'Exit full screen' : 'Full screen'}
                >
                    <HugeiconsIcon icon={full ? ArrowShrink01Icon : ArrowExpand01Icon} size={16} />
                </button>
            </div>

            <EditorPanel
                ref={refB}
                block="b"
                id="input-b"
                label={`Changed ${ws.tool.name} (B)`}
                heading={
                    <h3 className="mr-auto flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <SideBadge side="b" />
                        <span className="sr-only sm:not-sr-only">Changed version</span>
                    </h3>
                }
                actions={
                    <>
                        <PaneButton
                            onClick={() => ws.openInWorkspace('b', lastTask)}
                            aria-label="Open changed version in Workspace"
                            title="Open the changed version (B) in the Workspace to format, convert or check it"
                        >
                            <HugeiconsIcon icon={Wrench01Icon} size={14} />
                            <span className={workspaceLabel}>Open in Workspace</span>
                        </PaneButton>
                        <PaneImportButton
                            onClick={() => onImport('b')}
                            label="Import changed version (B)"
                            title="Import the changed version (B) from your computer or a URL"
                        />
                        {ws.compareB && (
                            <>
                                <PaneDivider className="hidden @min-[60rem]/workspace:block" />
                                <PaneClearButton onClick={() => ws.clear('b')} label="Clear B" />
                            </>
                        )}
                    </>
                }
                value={ws.compareB}
                aiSource={ws.tool.id === 'json' ? 'changed JSON' : undefined}
                onChange={ws.setCompareB}
                placeholder={hint('newer')}
                colour={editorColour(ws.def.input)}
                status={statusB}
                compactStatus
                meta={sizeLabel(ws.compareB)}
                marks={ws.marks.b}
                wrapTitle="Wrap long lines in the changed version"
            />
        </>
    );
}
