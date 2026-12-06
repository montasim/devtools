import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    FileUploadIcon,
    InformationCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type ComponentProps, forwardRef, type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

import type { ParseError } from '../engine';
import { AiPaneMenu } from './ai-pane-menu';
import { CodeEditor, type CodeEditorHandle, type LineMark, type EditorColour } from './code-editor';
import { UnsupportedPdf } from './result/states';

export type InputStatus = { tone: 'idle' | 'ok' | 'err'; label: string };

/** The quiet buttons in a pane header (Sample, Compare ▾, Import, Clear, Open in Workspace). */
export function PaneButton({
    danger,
    iconOnly,
    ...props
}: ComponentProps<'button'> & { danger?: boolean; iconOnly?: boolean }) {
    return (
        <Button
            variant={danger ? 'danger-ghost' : 'ghost'}
            size={iconOnly ? 'icon-sm' : 'sm'}
            {...props}
        />
    );
}

type PaneActionProps = { onClick: () => void; disabled?: boolean; label?: string; title?: string };

export function PaneImportButton({
    onClick,
    disabled,
    guide,
    label = 'Import',
    title = 'Import from your computer or a URL',
}: PaneActionProps & { guide?: string }) {
    return (
        <PaneButton
            iconOnly
            title={title}
            aria-label={label}
            disabled={disabled}
            data-guide={guide}
            onClick={onClick}
        >
            <HugeiconsIcon icon={FileUploadIcon} size={14} className="nudge nudge-up" />
        </PaneButton>
    );
}

export function PaneClearButton({
    onClick,
    disabled,
    label = 'Clear',
    title = label,
    className,
}: PaneActionProps & { className?: string }) {
    return (
        <PaneButton
            iconOnly
            danger
            title={title}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={className}
        >
            <HugeiconsIcon icon={Delete02Icon} size={14} className="nudge nudge-tilt" />
        </PaneButton>
    );
}

/** The thin divider before Clear. */
export const PaneDivider = ({ className }: { className?: string }) => (
    <span className={cn('mx-1 h-5 w-px bg-slate-200 dark:bg-white/10', className)} aria-hidden />
);

/** The A / B letter badges of Compare. */
export const SideBadge = ({ side, className }: { side: 'a' | 'b'; className?: string }) => (
    <span
        aria-hidden
        className={cn(
            'grid size-5 shrink-0 place-items-center rounded-md text-[11px] font-bold',
            side === 'a'
                ? 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200'
                : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
            className,
        )}
    >
        {side.toUpperCase()}
    </span>
);

interface EditorPanelProps {
    /** a-block (Your JSON / Original A) or b-block (Changed B). */
    block: 'a' | 'b';
    /** id of the textarea; the status line is `${id}-status`. */
    id: string;
    /** Screen-reader label of the textarea. */
    label: string;
    /** The whole heading element (h2 / h3). */
    heading: ReactNode;
    actions: ReactNode;
    wrapHeader?: boolean;
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    colour: EditorColour;
    /** Left of the status bar; none when the pane has nothing to report (a plain text pane). */
    status?: InputStatus;
    /** B's status line truncates long error hints and doesn't pop. */
    compactStatus?: boolean;
    meta: string;
    /** Shows the error explanation box under the editor (A only). */
    error?: ParseError | null;
    marks?: Map<number, LineMark>;
    onFileDrop?: (file: File) => void;
    wrapTitle?: string;
    /** Start with Wrap lines on (one long line, like a token). */
    wrapFirst?: boolean;
    aiSource?: string;
}

const STATUS_STYLE = {
    idle: ['text-slate-500 dark:text-slate-400', InformationCircleIcon],
    ok: ['text-brand-700 dark:text-brand-400', CheckmarkCircle02Icon],
    err: ['text-rose-600 dark:text-rose-400', AlertCircleIcon],
} as const;

/** Header · editor · (error) · footer — the same shape for Your JSON, Original (A) and Changed (B). */
export const EditorPanel = forwardRef<CodeEditorHandle, EditorPanelProps>(function EditorPanel(
    {
        block,
        id,
        label,
        heading,
        actions,
        wrapHeader,
        value,
        onChange,
        placeholder,
        colour,
        status,
        compactStatus,
        meta,
        error,
        marks,
        onFileDrop,
        wrapTitle,
        wrapFirst = false,
        aiSource,
    },
    ref,
) {
    const [wrap, setWrap] = useState(wrapFirst);
    const [style, icon] = STATUS_STYLE[status?.tone ?? 'idle'];
    const editorRef = ref as React.RefObject<CodeEditorHandle | null>;
    const editor = (
        <CodeEditor
            ref={ref}
            id={id}
            label={label}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            colour={colour}
            wrap={wrap}
            marks={marks}
            ariaDescribedBy={block === 'a' ? `${id}-status` : undefined}
            onFileDrop={onFileDrop}
        />
    );

    return (
        <div id={`${block}-block`} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div
                className={cn(
                    'flex shrink-0 items-center gap-2 border-b border-slate-200 pr-2 pl-4 dark:border-white/10',
                    wrapHeader ? 'min-h-11 flex-wrap py-[5px]' : 'h-11',
                )}
            >
                {heading}
                {actions}
            </div>

            {error?.kind === 'unsupported-format' ? (
                <div className="grid min-h-0 flex-1 overflow-auto">
                    <UnsupportedPdf message={error.message} />
                </div>
            ) : aiSource ? (
                <AiPaneMenu source={aiSource} kind="input" text={value}>
                    {editor}
                </AiPaneMenu>
            ) : (
                editor
            )}

            {/* Error explanation (only when the input is invalid) */}
            {error && !error.kind && (
                <div
                    id="error-box"
                    role="alert"
                    className="ws-drop-in border-t border-rose-200 bg-rose-50 px-4 py-3 text-sm dark:border-rose-500/30 dark:bg-rose-500/10"
                >
                    <div className="flex items-start gap-3">
                        <HugeiconsIcon
                            icon={AlertCircleIcon}
                            size={18}
                            className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="font-medium text-rose-800 dark:text-rose-200">
                                Line {error.line}, column {error.col}: {error.message}
                            </p>
                            {error.hint && (
                                <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-300">
                                    {error.hint}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => editorRef.current?.revealLine(error.line, error.col)}
                            className="shrink-0 rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-200 dark:hover:bg-rose-500/20"
                        >
                            Go to line
                        </button>
                    </div>
                </div>
            )}

            <div
                id={`${id}-status`}
                aria-live="polite"
                className="flex items-center gap-3 border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400"
            >
                {!status ? null : compactStatus ? (
                    <span
                        className={cn(
                            'inline-flex min-w-0 items-center gap-1.5 truncate font-medium',
                            style,
                        )}
                    >
                        <HugeiconsIcon icon={icon} size={14} className="shrink-0" />
                        <span className="truncate">{status.label}</span>
                    </span>
                ) : (
                    <span
                        key={status.tone}
                        className={cn(
                            'status-pop inline-flex items-center gap-1.5 font-medium',
                            style,
                        )}
                    >
                        <HugeiconsIcon icon={icon} size={14} />
                        {status.label}
                    </span>
                )}
                <span className="ml-auto">{meta}</span>
                <label className="flex cursor-pointer items-center gap-1.5" title={wrapTitle}>
                    <Checkbox checked={wrap} onCheckedChange={(c) => setWrap(c === true)} />
                    Wrap lines
                </label>
            </div>
        </div>
    );
});
