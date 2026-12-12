import {
    ArrowRight01Icon,
    File01Icon,
    FileUploadIcon,
    TextIcon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { readSetting } from '@/features/settings/app-settings';
import { handFilesToWorkspace } from '@/features/ai/workspace/handoff';

import { Button } from '@/components/ui/button';
import { Segmented, type SegmentedItem } from '@/components/ui/segmented';
import { takesRequests } from '@/features/ai/file-commands/plan';
import { isSecurityTask, taskLink } from '@/features/json/tasks/registry';
import { detectFileFormat } from '@/features/library/file-format';
import { fileDestinationName, useOpenFileInTool } from '@/features/library/file-routing';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { suggestPastedTask, usePastedInput } from '@/features/library/paste-input';
import { cn } from '@/lib/utils';

import { FileRequest } from './file-request';

type DetectedFormat = NonNullable<Awaited<ReturnType<typeof detectFileFormat>>>;
const TEXT_FILE: DetectedFormat = { name: 'Plain text', task: 'text-clean', extensions: /\.txt$/i };
const MAX_TEXT = 1_000_000;
type InputMode = 'file' | 'text';

const INPUT_MODES: SegmentedItem<InputMode>[] = [
    { value: 'file', label: 'File', icon: <HugeiconsIcon icon={FileUploadIcon} /> },
    { value: 'text', label: 'Paste text', icon: <HugeiconsIcon icon={TextIcon} /> },
];

export function ToolIntake() {
    const navigate = useNavigate();
    const openFile = useOpenFileInTool();
    const replacement = useRef<HTMLInputElement>(null);
    const [mode, setMode] = useState<InputMode>('file');
    const [text, setText] = useState('');
    const [selection, setSelection] = useState<{ file: File; format: DetectedFormat }>();
    const [busy, setBusy] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState('');
    const selectedFile = mode === 'file' ? selection : undefined;
    const task =
        mode === 'file'
            ? selectedFile?.format.task
            : text.trim()
              ? (suggestPastedTask(text) ?? 'text-clean')
              : undefined;

    // A file dropped or text pasted anywhere on Home opens here
    const handlers = useRef({ choose, paste: (_: string) => {} });
    useEffect(() => {
        handlers.current = {
            choose,
            paste: (pasted: string) => {
                if (busy) return;
                changeMode('text');
                setText(pasted.slice(0, MAX_TEXT));
            },
        };
    });
    useEffect(() => {
        const over = (event: DragEvent) => {
            if (!event.dataTransfer?.types.includes('Files')) return;
            event.preventDefault();
            setDragging(true);
        };
        const leave = (event: DragEvent) => {
            if (!event.relatedTarget) setDragging(false);
        };
        const drop = (event: DragEvent) => {
            if (!event.dataTransfer?.files.length) return;
            event.preventDefault();
            setDragging(false);
            // Settings → A file dropped on Home → AI workspace: hand the files over instead
            if (readSetting('home-drop') === 'ai') {
                handFilesToWorkspace([...event.dataTransfer.files]);
                void navigate({ to: '/ai-workspace' });
                return;
            }
            void handlers.current.choose(event.dataTransfer.files);
        };
        const paste = (event: ClipboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('input, textarea, [contenteditable="true"]')) return;
            const pasted = event.clipboardData?.getData('text/plain');
            if (!pasted) return;
            event.preventDefault();
            handlers.current.paste(pasted);
        };
        window.addEventListener('dragover', over);
        window.addEventListener('dragleave', leave);
        window.addEventListener('drop', drop);
        window.addEventListener('paste', paste);
        return () => {
            window.removeEventListener('dragover', over);
            window.removeEventListener('dragleave', leave);
            window.removeEventListener('drop', drop);
            window.removeEventListener('paste', paste);
        };
    }, [navigate]);

    const picker = (
        <input
            ref={replacement}
            hidden
            type="file"
            onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = '';
                void choose(files);
            }}
        />
    );
    const overlay = dragging && (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-2xl border-2 border-dashed border-brand bg-brand-soft/80 text-base font-medium text-brand-ink backdrop-blur-sm"
        >
            Drop to find the tool for this file
        </div>
    );

    // Nothing chosen yet: one line under the search box
    if (mode === 'file' && !selection && !error)
        return (
            <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[13px] text-subtle">
                {picker}
                {overlay}
                <HugeiconsIcon icon={Upload04Icon} size={14} />
                Or drop a file anywhere on this page, and we’ll suggest the tool ·
                <button
                    type="button"
                    className="font-medium text-ink underline-offset-2 hover:underline"
                    onClick={() => replacement.current?.click()}
                >
                    choose a file
                </button>
                ·
                <button
                    type="button"
                    className="font-medium text-ink underline-offset-2 hover:underline"
                    onClick={() => changeMode('text')}
                >
                    paste text
                </button>
            </p>
        );

    function changeMode(next: InputMode) {
        if (busy) return;
        setMode(next);
        setError('');
    }

    async function choose(files: ArrayLike<File>) {
        if (busy || !files.length) return;
        setMode('file');
        setError('');
        if (files.length > 1) {
            setError('Choose one file at a time.');
            return;
        }
        const file = files[0];
        setBusy(true);
        try {
            const format =
                (await detectFileFormat(file)) ??
                (TEXT_FILE.extensions.test(file.name) || file.type === 'text/plain'
                    ? TEXT_FILE
                    : undefined);
            if (!format) {
                setError('No tool was found for this file type.');
            } else if (!format.file && file.size > 5 * 1024 * 1024) {
                setError('Choose a text file up to 5 MB.');
            } else {
                setSelection({ file, format });
            }
        } catch {
            setError('Couldn’t read this file.');
        } finally {
            setBusy(false);
        }
    }

    async function open() {
        if (!task || busy) return;
        setBusy(true);
        setError('');
        try {
            if (selectedFile) {
                await openFile(selectedFile);
            } else {
                if (isSecurityTask(task)) usePastedInput.getState().open(task, text);
                else loadIntoWorkspace({ task, content: text });
                await navigate(taskLink(task));
            }
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Couldn’t open this input.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <form
            aria-labelledby="home-open-title"
            className={cn(
                'flex w-full max-w-[640px] min-w-0 flex-col justify-center gap-3 rounded-xl border border-line bg-surface p-4 text-left',
            )}
            onSubmit={(event) => {
                event.preventDefault();
                void open();
            }}
        >
            {picker}
            {overlay}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <h2 id="home-open-title" className="font-semibold text-slate-900 dark:text-white">
                    Open with a tool
                </h2>
                <Segmented
                    items={INPUT_MODES}
                    value={mode}
                    onChange={changeMode}
                    ariaLabel="Input source"
                    variant="mode"
                    className="min-h-8"
                />
            </div>
            {mode === 'text' ? (
                <textarea
                    aria-label="Paste text to find a tool"
                    placeholder="Paste JSON, XML, or plain text…"
                    value={text}
                    disabled={busy}
                    rows={3}
                    maxLength={MAX_TEXT}
                    onChange={(event) => {
                        setText(event.target.value);
                        setError('');
                    }}
                    className="min-h-28 w-full min-w-0 resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-sm outline-hidden placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 dark:border-white/15 dark:bg-white/5 dark:placeholder:text-slate-400"
                />
            ) : selectedFile ? (
                <div className="flex min-h-28 min-w-0 items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 dark:border-brand-500/25 dark:bg-brand-500/10">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-brand-700 dark:bg-zinc-900 dark:text-brand-300">
                        <HugeiconsIcon icon={File01Icon} size={21} />
                    </span>
                    <div className="min-w-0" role="status">
                        <p className="truncate text-sm font-medium" title={selectedFile.file.name}>
                            {selectedFile.file.name}
                        </p>
                        <p className="mt-0.5 text-xs text-brand-700 dark:text-brand-300">
                            {selectedFile.format.name}
                        </p>
                    </div>
                </div>
            ) : (
                <Button size="sm" onClick={() => replacement.current?.click()} disabled={busy}>
                    <HugeiconsIcon icon={FileUploadIcon} />
                    Choose a file
                </Button>
            )}
            {selectedFile && takesRequests(selectedFile.file) && (
                <FileRequest
                    key={`${selectedFile.file.name}:${selectedFile.file.size}:${selectedFile.file.lastModified}`}
                    file={selectedFile.file}
                />
            )}
            {error && (
                <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
                    {error}
                </p>
            )}
            {task && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    {selectedFile && (
                        <div className="flex flex-wrap gap-2">
                            <Button
                                size="sm"
                                onClick={() => replacement.current?.click()}
                                disabled={busy}
                            >
                                Choose another file
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setSelection(undefined);
                                    setError('');
                                }}
                                disabled={busy}
                            >
                                Clear
                            </Button>
                        </div>
                    )}
                    <Button
                        type="submit"
                        size="sm"
                        variant="primary"
                        disabled={busy}
                        className="btn-accent ml-auto"
                    >
                        Open in {fileDestinationName(task)}
                        <HugeiconsIcon icon={ArrowRight01Icon} />
                    </Button>
                </div>
            )}
        </form>
    );
}
