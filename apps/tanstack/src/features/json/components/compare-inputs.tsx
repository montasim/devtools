import {
    ArrowDataTransferHorizontalIcon,
    ArrowExpand01Icon,
    ArrowShrink01Icon,
    Delete02Icon,
    FileUploadIcon,
    SparklesIcon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { RefObject } from 'react';

import type { WorkspaceModel } from '../hooks/use-workspace';
import type { TaskId } from '../tasks/registry';
import { sizeLabel } from '../tasks/run-task';
import type { CodeEditorHandle } from './code-editor';
import { EditorPanel, type InputStatus, PaneButton, PaneDivider, SideBadge } from './editor-panel';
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
    const statusB: InputStatus =
        !readB || readB.status === 'empty'
            ? { tone: 'idle', label: 'Waiting for the changed version' }
            : readB.status === 'error'
              ? { tone: 'err', label: `Line ${readB.error.line}: ${readB.error.hint}` }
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
                            <span id="input-heading" className="hidden sm:inline">
                                Original version
                            </span>
                        </h2>
                    </div>
                }
                actions={
                    <div className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
                        <PaneButton
                            onClick={() => ws.openInWorkspace('a', lastTask)}
                            title="Open the original (A) in the Workspace to format, convert or check it"
                        >
                            <HugeiconsIcon icon={Wrench01Icon} size={14} />
                            <span className="hidden sm:inline">Open in Workspace</span>
                        </PaneButton>
                        <PaneButton
                            onClick={() => onImport('a')}
                            title="Import from your computer or a URL (Ctrl+O)"
                        >
                            <HugeiconsIcon
                                icon={FileUploadIcon}
                                size={14}
                                className="nudge nudge-up"
                            />
                            <span>Import</span>
                        </PaneButton>
                        <PaneDivider className="hidden sm:block" />
                        <PaneButton
                            danger
                            onClick={() => ws.clear('a')}
                            disabled={!ws.text}
                            title="Clear input"
                        >
                            <HugeiconsIcon
                                icon={Delete02Icon}
                                size={14}
                                className="nudge nudge-tilt"
                            />
                            <span>Clear</span>
                        </PaneButton>
                    </div>
                }
                value={ws.text}
                onChange={ws.setText}
                placeholder='{ "paste": "the older version here" }'
                colour={ws.def.input === 'xml' || ws.def.input === 'yaml' ? ws.def.input : 'json'}
                status={inputStatus(ws)}
                meta={sizeLabel(ws.text)}
                error={ws.read.status === 'error' ? ws.read.error : null}
                marks={ws.marks.a}
            />

            {/* The middle strip between A and B: Swap, Full screen and Sample. A vertical strip from md, a bar on phones. */}
            <div
                id="cmp-middle"
                role="group"
                aria-label="Compare actions"
                className="flex shrink-0 items-center justify-center gap-2 border-y border-slate-200 bg-slate-50 px-3 py-2 md:flex-col md:border-x md:border-y-0 md:px-2 dark:border-white/10 dark:bg-white/[0.02]"
            >
                <button
                    type="button"
                    className={roundBtn}
                    onClick={ws.swap}
                    title="Swap original (A) and changed (B) — Alt+S"
                    aria-label="Swap A and B"
                >
                    <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} size={16} />
                </button>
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
                <button
                    type="button"
                    className={roundBtn}
                    onClick={ws.loadSample}
                    title="Load example versions into A and B"
                    aria-label="Load sample data"
                >
                    <HugeiconsIcon icon={SparklesIcon} size={16} className="nudge nudge-sparkle" />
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
                        Changed version
                    </h3>
                }
                actions={
                    <>
                        <PaneButton
                            onClick={() => ws.openInWorkspace('b', lastTask)}
                            title="Open the changed version (B) in the Workspace to format, convert or check it"
                        >
                            <HugeiconsIcon icon={Wrench01Icon} size={14} />
                            <span className="hidden sm:inline">Open in Workspace</span>
                        </PaneButton>
                        <PaneButton
                            onClick={() => onImport('b')}
                            title="Import the changed version (B) from your computer or a URL"
                        >
                            <HugeiconsIcon
                                icon={FileUploadIcon}
                                size={14}
                                className="nudge nudge-up"
                            />
                            <span className="hidden sm:inline">Import</span>
                        </PaneButton>
                        <PaneDivider />
                        <PaneButton
                            danger
                            onClick={() => ws.clear('b')}
                            disabled={!ws.compareB}
                            title="Clear B"
                        >
                            <HugeiconsIcon
                                icon={Delete02Icon}
                                size={14}
                                className="nudge nudge-tilt"
                            />
                            <span className="hidden sm:inline">Clear</span>
                        </PaneButton>
                    </>
                }
                value={ws.compareB}
                onChange={ws.setCompareB}
                placeholder='{ "paste": "the newer version here" }'
                colour={ws.def.input === 'xml' || ws.def.input === 'yaml' ? ws.def.input : 'json'}
                status={statusB}
                compactStatus
                meta={sizeLabel(ws.compareB)}
                marks={ws.marks.b}
                wrapTitle="Wrap long lines in the changed version"
            />
        </>
    );
}
