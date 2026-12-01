import {
    ArrowDown01Icon,
    Delete02Icon,
    FileUploadIcon,
    GitCompareIcon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { RefObject } from 'react';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import type { WorkspaceModel } from '../hooks/use-workspace';
import { INPUT_COPY, TASKS } from '../tasks/registry';
import { sizeLabel } from '../tasks/run-task';
import { type CodeEditorHandle, editorColour } from './code-editor';
import { EditorPanel, type InputStatus, PaneButton, PaneDivider, SideBadge } from './editor-panel';

interface InputPaneProps {
    ws: WorkspaceModel;
    editorRef: RefObject<CodeEditorHandle | null>;
    onImport: () => void;
    onFileDrop: (file: File) => void;
}

export function inputStatus(ws: WorkspaceModel): InputStatus {
    if (ws.read.status === 'empty')
        return {
            tone: 'idle',
            label: ws.def.browse ? 'Showing everything — type to search' : 'Waiting for input',
        };
    if (ws.read.status === 'error')
        return { tone: 'err', label: `Problem on line ${ws.read.error.line}` };
    // Only languages that are actually checked say "Valid …"; text-like inputs are just ready
    return {
        tone: 'ok',
        label: editorColour(ws.read.kind) ? `Valid ${INPUT_COPY[ws.read.kind].noun}` : 'Ready',
    };
}

const compareItem =
    'gap-2.5 px-3 py-2 data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-white/5';

/** Workspace only: send this input to Compare as the original (A) or the changed version (B). */
function ToCompareMenu({ noun, onPick }: { noun: string; onPick: (as: 'a' | 'b') => void }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <PaneButton title={`Compare this ${noun} with another version`}>
                    <HugeiconsIcon icon={GitCompareIcon} size={14} className="nudge nudge-spin" />
                    <span>Compare</span>
                    <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="text-slate-400" />
                </PaneButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                id="to-compare-menu"
                align="end"
                sideOffset={4}
                aria-label={`Compare this ${noun}`}
                className="w-72 min-w-0 border-slate-200 bg-white p-1 text-sm dark:border-white/10 dark:bg-zinc-900"
            >
                <DropdownMenuLabel className="px-3 pt-2 pb-1 text-slate-400 dark:text-slate-500">
                    Compare this {noun} as…
                </DropdownMenuLabel>
                <DropdownMenuItem
                    onSelect={() => onPick('a')}
                    title="Then paste the newer version as B"
                    className={compareItem}
                >
                    <SideBadge side="a" />
                    <span>
                        <span className="block">The original</span>
                    </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onSelect={() => onPick('b')}
                    title="Then paste the older version as A"
                    className={compareItem}
                >
                    <SideBadge side="b" />
                    <span>
                        <span className="block">The changed version</span>
                    </span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** Workspace input: your JSON (or TOON / text for the tasks that take them). */
export function InputPane({ ws, editorRef, onImport, onFileDrop }: InputPaneProps) {
    const copy = INPUT_COPY[ws.def.input];
    return (
        <EditorPanel
            ref={editorRef}
            block="a"
            id="input"
            label={`${copy.noun} input`}
            heading={
                <div className="mr-auto flex min-w-0 items-baseline gap-2">
                    <h2 className="flex shrink-0 items-center gap-2 self-center text-sm font-semibold text-slate-900 dark:text-white">
                        <HugeiconsIcon
                            id="input-icon"
                            icon={copy.icon}
                            size={16}
                            className="text-brand-600 dark:text-brand-400"
                        />
                        <span id="input-heading" className="hidden sm:inline">
                            {copy.title}
                        </span>
                    </h2>
                </div>
            }
            actions={
                <div className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
                    <PaneButton onClick={ws.loadSample} title="Load example data">
                        <HugeiconsIcon
                            icon={SparklesIcon}
                            size={14}
                            className="nudge nudge-sparkle"
                        />
                        <span>Sample</span>
                    </PaneButton>
                    {/* Only when Compare reads the same language (not on YAML / CSV "From JSON") */}
                    {ws.tool.compareTask && ws.def.input === TASKS[ws.tool.compareTask].input && (
                        <ToCompareMenu noun={ws.tool.name} onPick={ws.sendToCompare} />
                    )}
                    <PaneButton
                        onClick={onImport}
                        title="Import from your computer or a URL (Ctrl+O)"
                    >
                        <HugeiconsIcon icon={FileUploadIcon} size={14} className="nudge nudge-up" />
                        <span>Import</span>
                    </PaneButton>
                    <PaneDivider className="hidden sm:block" />
                    <PaneButton
                        danger
                        onClick={() => ws.clear('a')}
                        disabled={!ws.text}
                        title="Clear input"
                    >
                        <HugeiconsIcon icon={Delete02Icon} size={14} className="nudge nudge-tilt" />
                        <span>Clear</span>
                    </PaneButton>
                </div>
            }
            value={ws.text}
            onChange={ws.setText}
            placeholder={copy.placeholder}
            colour={editorColour(ws.def.input)}
            status={inputStatus(ws)}
            meta={sizeLabel(ws.text)}
            error={ws.read.status === 'error' ? ws.read.error : null}
            marks={ws.marks.a}
            onFileDrop={onFileDrop}
        />
    );
}
