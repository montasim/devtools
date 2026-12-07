import { LockPasswordIcon, ViewIcon, ViewOffSlashIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { EditorColour } from '@/features/json/components/code-editor';
import {
    EditorPanel,
    PaneClearButton,
    PaneImportButton,
} from '@/features/json/components/editor-panel';
import { BOX, FIELD } from '@/features/json/components/quick-input';
import { Centered } from '@/features/json/components/result/states';
import { ResultTransition } from '@/features/json/components/result-transition';
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { DownloadButton } from '@/features/json/components/download-button';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import type { DownloadFormat } from '@/features/json/download/formats';
import { useDownload } from '@/features/json/download/use-download';
import { sizeLabel } from '@/features/json/tasks/run-task';
import { cn } from '@/lib/utils';

import { PANEL_FOOTER, PaneControls } from './layout';
import type { Report } from './security-workspace';
import { textFormats } from './text-formats';

export const muted = 'text-sm text-slate-500 dark:text-slate-400';

export { Bar, SPLIT } from './layout';

/** One card that fills the window (generators, lists), like Emoji or Fancy text. Starts with a Bar. */
export function Card({ label, children }: { label: string; children: ReactNode }) {
    return (
        <section
            aria-label={label}
            data-enter
            className="relative flex h-full min-h-[360px] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900"
        >
            {children}
        </section>
    );
}

/** The result area: a new result crossfades in over the old one, like the other tools' results. */
export function Motion({
    motionKey,
    className,
    children,
}: {
    motionKey: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <ResultTransition motionKey={motionKey} dir={0} className={className}>
            {children}
        </ResultTransition>
    );
}

/** A changes-when-the-result-changes key for Motion. */
export const reportKey = (report?: Report) =>
    report ? report.cards.map((card) => card.text).join('|') : '';

/** A labelled dropdown sized for a Bar. */
export function BarSelect<T extends string>({
    label,
    value,
    onChange,
    options,
    disabled,
    hideLabel,
    guide,
}: {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: readonly { value: T; label: string }[];
    disabled?: boolean;
    /** Name it for screen readers only (a panel header, where the value says enough). */
    hideLabel?: boolean;
    guide?: string;
}) {
    return (
        <div
            data-guide={guide}
            className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
        >
            {!hideLabel && (
                <span aria-hidden className="whitespace-nowrap">
                    {label}
                </span>
            )}
            <Select
                value={value}
                disabled={disabled}
                onValueChange={(next) => {
                    const option = options.find((item) => item.value === next);
                    if (option) onChange(option.value);
                }}
            >
                <SelectTrigger
                    aria-label={label}
                    className="h-8 pr-9 pl-3 text-xs text-slate-800 dark:text-slate-100"
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {options.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

/** A password box for a Bar: masked until Show, never autofilled or spell-checked. */
export function SecretBox({
    label,
    value,
    onChange,
    placeholder,
    className,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    className?: string;
}) {
    const [visible, setVisible] = useState(false);
    return (
        <label className={cn(BOX, 'items-center sm:max-w-xl', className)}>
            <HugeiconsIcon icon={LockPasswordIcon} size={16} className="shrink-0 text-slate-400" />
            <input
                aria-label={label}
                className={cn(FIELD, 'h-[30px] font-mono')}
                type={visible ? 'text' : 'password'}
                value={value}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
            />
            <button
                type="button"
                aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
                title={visible ? 'Hide' : 'Show'}
                onClick={() => setVisible(!visible)}
                className="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
            >
                <HugeiconsIcon icon={visible ? ViewOffSlashIcon : ViewIcon} size={16} />
            </button>
        </label>
    );
}

/** The result area before there is a result: the task's icon, what will show, and how to get it. */
export function Empty({
    task,
    title,
    children,
}: {
    task: TaskId;
    title: string;
    children: ReactNode;
}) {
    return (
        <Centered icon={TASKS[task].icon} tone="brand" art title={title}>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{children}</p>
        </Centered>
    );
}

export function Panel({
    title,
    actions,
    settings,
    footer,
    children,
    className,
    fill,
    flush,
    fullScreen,
    guide,
}: {
    title: string;
    actions?: ReactNode;
    /** Settings shown with the result actions at the right of the header. */
    settings?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
    className?: string;
    fill?: boolean;
    /** Edge-to-edge rows that scroll themselves: no reserved scrollbar strip on the right. */
    flush?: boolean;
    fullScreen?: boolean;
    /** Marks the panel for the page's guided tour (`data-guide`). */
    guide?: string;
}) {
    return (
        <section
            data-workspace-panel
            data-guide={guide}
            className={cn(
                'flex min-w-0 flex-col overflow-hidden bg-white dark:bg-zinc-900',
                fullScreen
                    ? 'fixed inset-0 z-40'
                    : 'rounded-xl border border-slate-200 shadow-soft dark:border-white/10',
                fill && 'min-h-0 flex-1',
            )}
        >
            <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-[5px] dark:border-white/10">
                <h2 className="shrink-0 text-sm font-semibold">{title}</h2>
                {(settings || actions) && (
                    <PaneControls>
                        {settings}
                        {actions}
                    </PaneControls>
                )}
            </header>
            <div
                className={cn(
                    'min-w-0',
                    fill &&
                        (flush
                            ? 'relative flex min-h-0 flex-1 flex-col'
                            : 'panel-scroll relative flex min-h-0 flex-1 flex-col overflow-y-auto'),
                    className,
                )}
            >
                {children}
            </div>
            {footer && <footer className={PANEL_FOOTER}>{footer}</footer>}
        </section>
    );
}

export function WorkForm({
    run,
    children,
    disabled,
    busy,
    action,
    className,
}: {
    run: () => void;
    children?: ReactNode;
    disabled?: boolean;
    busy?: boolean;
    action: string;
    className?: string;
}) {
    return (
        <form
            className={cn('flex flex-col items-start gap-4 p-4', className)}
            onSubmit={(event) => {
                event.preventDefault();
                run();
            }}
        >
            {children}
            <Button type="submit" variant="primary" disabled={disabled || busy}>
                {busy ? 'Working…' : action}
            </Button>
        </form>
    );
}

export function Choice<T extends string>({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: readonly { value: T; label: string }[];
}) {
    const id = useId();
    return (
        <div className="grid w-full gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            <Select
                value={value}
                onValueChange={(next) => {
                    const option = options.find((item) => item.value === next);
                    if (option) onChange(option.value);
                }}
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {options.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

/** A password field in a form: its label above the same box as every other password field. */
export function SecretField({
    label,
    value,
    onChange,
    placeholder = `Enter the ${label.toLowerCase()}`,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}) {
    return (
        <div className="grid w-full gap-1.5">
            <span aria-hidden className="text-sm font-medium">
                {label}
            </span>
            <SecretBox
                label={label}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className="w-full sm:max-w-none sm:basis-full"
            />
        </div>
    );
}

export function TextField({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
    const id = useId();
    return (
        <div className="grid w-full gap-1.5">
            <label className="text-sm font-medium" htmlFor={id}>
                {label}
            </label>
            <Input id={id} {...props} />
        </div>
    );
}

export function TextPane({
    title,
    text,
    setText,
    placeholder,
    onImport,
    onImportFile,
    onFileDrop,
    settings,
    footer,
    meta,
    colour,
    heading,
    action,
    wrapHeader,
    wrap,
    className,
}: {
    title: string;
    text: string;
    setText: (value: string) => void;
    placeholder: string;
    /** The pane's main button (Send, Run…), last in its header. */
    action?: ReactNode;
    onImport?: () => void;
    onImportFile?: () => void;
    onFileDrop?: (file: File) => void;
    /** Controls shown with Import and Clear at the right of the header. */
    settings?: ReactNode;
    footer?: ReactNode;
    /** The status bar's right-hand text, in place of lines and size. */
    meta?: string;
    /** Syntax colours for the text (plain by default). */
    colour?: EditorColour;
    /** In place of the title in the header (a field for the title, say); the title still names the pane. */
    heading?: ReactNode;
    /** Allow the header controls to wrap when the title and actions need more room. */
    wrapHeader?: boolean;
    /** Start with Wrap lines on. */
    wrap?: boolean;
    className?: string;
}) {
    const id = useId();
    const compact = !!(settings || onImportFile);
    const actions = (
        <>
            {onImportFile && <PaneImportButton onClick={onImportFile} />}
            {onImport && <PaneImportButton onClick={onImport} />}
            <PaneClearButton onClick={() => setText('')} disabled={!text} />

            {action && (
                <span className={cn('mr-2 flex items-center', wrapHeader && 'ml-auto')}>
                    {action}
                </span>
            )}
        </>
    );
    return (
        <div
            className={cn(
                'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900',
                className,
            )}
        >
            <EditorPanel
                block="a"
                id={id}
                label={title}
                heading={
                    heading ?? <h2 className="mr-auto shrink-0 text-sm font-semibold">{title}</h2>
                }
                wrapHeader={wrapHeader || compact}
                actions={
                    compact ? (
                        <PaneControls>
                            {settings}
                            <div className="flex shrink-0 items-center gap-2">{actions}</div>
                        </PaneControls>
                    ) : (
                        actions
                    )
                }
                value={text}
                onChange={setText}
                placeholder={placeholder}
                colour={colour ?? false}
                meta={meta ?? sizeLabel(text)}
                onFileDrop={onFileDrop}
                wrapFirst={wrap}
            />
            {footer && (
                <div className="shrink-0 border-t border-slate-200 dark:border-white/10">
                    {footer}
                </div>
            )}
        </div>
    );
}

/**
 * Download (the file itself) + ▾ for Markdown, HTML, PDF, Word and images of it: the same split
 * button as every other result. `json` adds the content as JSON.
 */
export function DownloadAction({
    text,
    file,
    mime,
    label,
    title,
    disabled,
    build,
    json,
    lines,
}: {
    text?: string;
    file: string;
    mime?: string;
    /** The first entry's name ("Text file", "PEM key"…). */
    label?: string;
    /** The heading of the documents (defaults to the file name). */
    title?: string;
    disabled?: boolean;
    /** Make the text only when a download is picked (long lists). */
    build?: () => string;
    json?: () => string;
    /** Lines in what `build` makes (images are offered for short texts only). */
    lines?: number;
}) {
    const off = disabled ?? (!text && !build);
    return (
        <SplitDownload
            disabled={off}
            formats={
                off
                    ? []
                    : textFormats({
                          text: build ?? text ?? '',
                          file,
                          mime,
                          label,
                          title: title ?? file,
                          json,
                          lines,
                      })
            }
        />
    );
}

/** The split Download for any list of formats (images, pages…), with the file-name step. */
export function SplitDownload({
    formats,
    disabled = false,
}: {
    formats: DownloadFormat[];
    disabled?: boolean;
}) {
    const download = useDownload();
    return (
        <>
            <DownloadButton formats={formats} disabled={disabled} onPick={download.start} />
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </>
    );
}
