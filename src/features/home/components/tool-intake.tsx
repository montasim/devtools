import { ArrowRight01Icon, File01Icon, FileUploadIcon, TextIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Segmented, type SegmentedItem } from '@/components/ui/segmented';
import { isSecurityTask, taskLink } from '@/features/json/tasks/registry';
import { detectFileFormat } from '@/features/library/file-format';
import { fileDestinationName, useOpenFileInTool } from '@/features/library/file-routing';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { suggestPastedTask, usePastedInput } from '@/features/library/paste-input';
import { cn } from '@/lib/utils';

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
    const picker = useRef<HTMLInputElement>(null);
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

    function changeMode(next: InputMode) {
        if (busy) return;
        setMode(next);
        setError('');
    }

    async function choose(files: FileList) {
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
                'flex min-w-0 flex-col justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-zinc-900',
                dragging && 'border-brand-500 ring-2 ring-brand-500/30 dark:border-brand-400',
            )}
            onSubmit={(event) => {
                event.preventDefault();
                void open();
            }}
            onDragOver={(event) => {
                if (!event.dataTransfer.types.includes('Files')) return;
                event.preventDefault();
                setDragging(true);
            }}
            onDragLeave={(event) => {
                if (
                    !(event.relatedTarget instanceof Node) ||
                    !event.currentTarget.contains(event.relatedTarget)
                )
                    setDragging(false);
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                setDragging(false);
                void choose(event.dataTransfer.files);
            }}
            onPaste={(event) => {
                if (busy || event.target instanceof HTMLTextAreaElement) return;
                const pasted = event.clipboardData.getData('text/plain');
                if (!pasted) return;
                event.preventDefault();
                changeMode('text');
                setText(pasted.slice(0, MAX_TEXT));
            }}
        >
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
            <input
                ref={picker}
                type="file"
                hidden
                onChange={(event) => {
                    if (event.currentTarget.files) void choose(event.currentTarget.files);
                    event.currentTarget.value = '';
                }}
            />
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
                <Button
                    variant="ghost"
                    aria-label="Choose file"
                    onClick={() => picker.current?.click()}
                    disabled={busy}
                    className={cn(
                        'group h-auto min-h-28 flex-wrap justify-start gap-x-3 gap-y-2 whitespace-normal rounded-xl border border-dashed border-brand-300 bg-brand-50/50 px-3 py-3 text-left text-brand-900 hover:bg-brand-50 sm:px-4 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-100 dark:hover:bg-brand-500/15',
                        dragging && 'border-brand-500 bg-brand-100 dark:bg-brand-500/20',
                    )}
                >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand-200 bg-white text-brand-700 shadow-xs dark:border-brand-500/30 dark:bg-zinc-900 dark:text-brand-300">
                        <HugeiconsIcon icon={FileUploadIcon} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1 basis-24">
                        <span className="block font-semibold">
                            {dragging ? 'Release to detect format' : 'Drop a file here'}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug font-normal text-slate-600 dark:text-slate-300">
                            PDFs, images, data, and text.
                        </span>
                    </span>
                    <span className="rounded-lg border border-brand-200 bg-white px-2.5 py-1.5 text-xs font-medium text-brand-800 shadow-xs group-hover:border-brand-300 dark:border-brand-500/30 dark:bg-zinc-900 dark:text-brand-200">
                        Choose file
                    </span>
                </Button>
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
                                onClick={() => picker.current?.click()}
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
