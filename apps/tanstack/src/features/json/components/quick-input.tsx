import {
    Cancel01Icon,
    Delete02Icon,
    File02Icon,
    FileUploadIcon,
    Search01Icon,
    SparklesIcon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type DragEvent, useMemo, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import { formatBytes } from '../engine';
import { mediaInfo } from '../engine/encode';
import type { WorkspaceModel } from '../hooks/use-workspace';
import { INPUT_COPY, type TaskDef } from '../tasks/registry';
import { PaneButton, PaneDivider } from './editor-panel';
import { hasTaskOptions, TaskOptionsBar } from './task-options';

/** Filters (category, style group, skin tone) sit in the bar next to what they narrow. Not for files. */
export const optionsInBar = (def: TaskDef) =>
    !!def.stacked && def.input !== 'file' && hasTaskOptions(def.id);

interface QuickInputProps {
    ws: WorkspaceModel;
    onImport: () => void;
    onFile: (file: File) => void;
    /** The result's actions (Copy, Download, full screen), at the end of the row. */
    actions?: React.ReactNode;
}

/** The card's header row: the same height and border as the other result headers, wrapping on phones. */
export const BAR =
    'flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 sm:flex-nowrap dark:border-white/10';
/** A real field: tinted, bordered, with a focus ring — like the app's other search boxes (tools menu, ⌘K). */
export const BOX =
    'flex min-w-0 flex-1 basis-full gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 transition-colors focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500/30 sm:basis-auto dark:border-white/10 dark:bg-white/5 dark:focus-within:bg-zinc-900';
export const FIELD =
    'min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100';

/**
 * The short input of stacked tasks (Unicode lookup, emoji, style generators, Base64 From file):
 * a search field, a text box that grows to a few lines, or a file drop zone — above a full-width result.
 */
export function QuickInput({ ws, onImport, onFile, actions }: QuickInputProps) {
    const kind = ws.def.input;
    if (kind === 'file') return <FileDrop ws={ws} onFile={onFile} actions={actions} />;
    const copy = INPUT_COPY[kind];
    const search = kind === 'search';
    const sample = (
        <PaneButton onClick={ws.loadSample} title="Load an example">
            <HugeiconsIcon icon={SparklesIcon} size={14} className="nudge nudge-sparkle" />
            <span className="hidden sm:inline">Sample</span>
        </PaneButton>
    );
    return (
        <div className={cn(BAR, !search && 'sm:items-start')}>
            {/* Sized for what people type: a search is a few words, generator text a sentence */}
            <label
                className={cn(
                    BOX,
                    search ? 'items-center sm:max-w-xl' : 'items-start sm:max-w-[45rem]',
                )}
            >
                <HugeiconsIcon
                    icon={search ? Search01Icon : copy.icon}
                    size={16}
                    className={cn('shrink-0 text-slate-400', search ? '' : 'mt-2.5')}
                />
                {search ? (
                    <input
                        type="search"
                        aria-label={`${ws.tool.name} search`}
                        value={ws.text}
                        onChange={(e) => ws.setText(e.target.value)}
                        placeholder={SEARCH_HINT[ws.task] ?? copy.placeholder}
                        className={cn(FIELD, 'h-9 [&::-webkit-search-cancel-button]:hidden')}
                    />
                ) : (
                    // Grows with the text (one line to about four), then scrolls
                    <textarea
                        aria-label={copy.title}
                        value={ws.text}
                        onChange={(e) => ws.setText(e.target.value)}
                        placeholder="Type your text here"
                        rows={1}
                        className={cn(
                            FIELD,
                            'field-sizing-content max-h-28 min-h-9 resize-none py-2 leading-5',
                        )}
                    />
                )}
                {/* Clear sits inside the search field, where people expect it */}
                {search && ws.text && (
                    <button
                        type="button"
                        onClick={() => ws.setText('')}
                        title="Clear the search"
                        className="grid size-6 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} />
                        <span className="sr-only">Clear the search</span>
                    </button>
                )}
            </label>
            {optionsInBar(ws.def) && (
                <div className="order-last flex min-h-[38px] items-center gap-2 text-xs sm:order-none">
                    <TaskOptionsBar task={ws.task} options={ws.options} setOption={ws.setOption} />
                </div>
            )}
            {!search && (
                <div className="flex min-h-[38px] shrink-0 items-center gap-0.5 sm:gap-1">
                    <>
                        {sample}
                        <PaneButton
                            onClick={onImport}
                            title="Import from your computer or a URL (Ctrl+O)"
                        >
                            <HugeiconsIcon
                                icon={FileUploadIcon}
                                size={14}
                                className="nudge nudge-up"
                            />
                            <span className="sr-only">Import</span>
                        </PaneButton>
                        <PaneDivider className="hidden sm:block" />
                        <PaneButton
                            danger
                            onClick={() => ws.clear('a')}
                            disabled={!ws.text}
                            title="Clear"
                        >
                            <HugeiconsIcon
                                icon={Delete02Icon}
                                size={14}
                                className="nudge nudge-tilt"
                            />
                            <span className="hidden sm:inline">Clear</span>
                        </PaneButton>
                    </>
                </div>
            )}
            <ResultCount ws={ws} />
            <Actions>{actions}</Actions>
        </div>
    );
}

/** How many results (“138 characters”, “111 styles”), at the right end of the bar, updating as you type. */
function ResultCount({ ws }: { ws: WorkspaceModel }) {
    const meta = ws.outcome.status === 'ok' ? ws.outcome.result.meta : undefined;
    return (
        <p
            aria-live="polite"
            className="ml-auto hidden min-h-[38px] shrink-0 items-center text-xs whitespace-nowrap text-slate-500 sm:flex dark:text-slate-400"
        >
            {meta}
        </p>
    );
}

/** The result's actions after a thin divider (they move under the input on phones). Every group in the bar is
 * as tall as the field (38px), so all of them line up with its first line, even when the text box grows. */
function Actions({ children }: { children: React.ReactNode }) {
    if (!children) return null;
    return (
        <div className="order-last flex min-h-[38px] shrink-0 items-center gap-2 sm:order-none sm:ml-auto">
            <PaneDivider className="mx-0 hidden sm:block" />
            {children}
        </div>
    );
}

/** What each search looks for. */
const SEARCH_HINT: Partial<Record<string, string>> = {
    'uni-lookup': 'Search characters — “arrow”, “©” or U+2192',
    'emoji-browse': 'Search emoji — “heart”, “cat”, “party”…',
    'fancy-chars': 'Search styles — “bold”, “script”, “circled”…',
    'leet-chars': 'Search levels — “basic”, “advanced”…',
    'art-styles': 'Search styles — “banner”, “box”, “braille”…',
};

/** Base64 From file: drop or pick a file; once chosen, show what it is instead of its data: URL. */
function FileDrop({
    ws,
    onFile,
    actions,
}: {
    ws: WorkspaceModel;
    onFile: (file: File) => void;
    actions?: React.ReactNode;
}) {
    const picker = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    const info = useMemo(() => {
        if (!ws.text.trim()) return null;
        try {
            return mediaInfo(ws.text);
        } catch {
            return null;
        }
    }, [ws.text]);

    const drop = {
        onDragOver: (e: DragEvent) => {
            e.preventDefault();
            setOver(true);
        },
        onDragLeave: () => setOver(false),
        onDrop: (e: DragEvent) => {
            e.preventDefault();
            setOver(false);
            const f = e.dataTransfer.files[0];
            if (f) onFile(f);
        },
    };
    const browse = () => picker.current?.click();

    return (
        <div className={BAR}>
            <input
                ref={picker}
                type="file"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onFile(f);
                    e.target.value = '';
                }}
            />
            {/* The drop target: dashed while empty (or while a file is dragged over), solid once a file is in */}
            <div
                {...drop}
                className={cn(
                    BOX,
                    'min-h-9 items-center py-1 sm:max-w-[45rem]',
                    !info && 'border-dashed bg-transparent',
                    over && 'border-solid border-brand-500 bg-brand-50/60 dark:bg-brand-500/10',
                )}
            >
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                    <HugeiconsIcon icon={info ? File02Icon : Upload04Icon} size={16} />
                </span>
                {info ? (
                    <p className="min-w-0 flex-1 truncate text-sm">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                            {info.mime}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                            {' '}
                            · {formatBytes(info.bytes)} · drop another file to replace it
                        </span>
                    </p>
                ) : (
                    <p className="min-w-0 flex-1 text-sm text-slate-600 dark:text-slate-300">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                            Drop a file here
                        </span>{' '}
                        or{' '}
                        <button
                            type="button"
                            onClick={browse}
                            className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                        >
                            browse
                        </button>
                        <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
                            {' '}
                            — images, PDF, audio, video… up to 5 MB
                        </span>
                    </p>
                )}
            </div>
            <div className="flex min-h-[38px] shrink-0 items-center gap-0.5 sm:gap-1">
                <PaneButton onClick={ws.loadSample} title="Load an example file">
                    <HugeiconsIcon icon={SparklesIcon} size={14} className="nudge nudge-sparkle" />
                    <span className="hidden sm:inline">Sample</span>
                </PaneButton>
                {info && (
                    <PaneButton onClick={browse} title="Choose another file">
                        <HugeiconsIcon icon={FileUploadIcon} size={14} className="nudge nudge-up" />
                        <span className="hidden sm:inline">Replace</span>
                    </PaneButton>
                )}
                <PaneDivider className="hidden sm:block" />
                <PaneButton
                    danger
                    onClick={() => ws.clear('a')}
                    disabled={!ws.text}
                    title="Remove the file"
                >
                    <HugeiconsIcon icon={Delete02Icon} size={14} className="nudge nudge-tilt" />
                    <span className="hidden sm:inline">Clear</span>
                </PaneButton>
            </div>
            <Actions>{actions}</Actions>
        </div>
    );
}
