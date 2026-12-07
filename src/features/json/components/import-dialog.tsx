import {
    AlertCircleIcon,
    Cancel01Icon,
    File01Icon,
    FileUploadIcon,
    LaptopIcon,
    Link01Icon,
    Loading03Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import type { TaskId } from '@/features/json/tasks/registry';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { detectFileFormat } from '@/features/library/file-format';
import { cn } from '@/lib/utils';

import { formatBytes } from '../engine';
import {
    FileDestinationLink,
    useFileDestination,
    useFileRouting,
    useOpenFileInTool,
} from '@/features/library/file-routing';
import { urlError } from '@/lib/validate';
import { FieldError } from '@/features/utilities/components/kit';

const MAX_BYTES = 5 * 1024 * 1024;
const EXAMPLE_URL = 'https://jsonplaceholder.typicode.com/users/1';

interface ImportDialogCommon {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** "Import JSON", "Import original version (A)" or "Import changed version (B)". */
    title: string;
    /** Where it goes, e.g. "your input" or "the changed version". */
    into: string;
    /** Filename extensions accepted for local files. Without a list, accept UTF-8 text files. */
    accept?: string;
    /** Read the file as a data: URL (Base64 From file) instead of text. */
    binary?: boolean;
}

type ImportDialogProps = ImportDialogCommon &
    (
        | {
              onImport: (text: string, from: string) => void;
              onFiles?: never;
              maxBytes?: never;
              multiple?: never;
              fileLabel?: never;
              destinationTask?: never;
              stayInTool?: never;
          }
        | {
              onImport?: never;
              onFiles: (files: File[]) => void | Promise<void>;
              /** Null keeps local selection uncapped and limits URL downloads to 5 MB. */
              maxBytes: number | null;
              multiple?: boolean;
              fileLabel?: string;
              /** The file is being selected for a tool other than the current workspace. */
              destinationTask?: TaskId;
              /** This tool intentionally accepts the selected files without automatic routing. */
              stayInTool?: boolean;
          }
    );

/** A file's contents: text, or a data: URL for binary tools. */
export async function readFileAs(file: Blob, binary = false): Promise<string> {
    if (!binary) return file.text();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Couldn’t read that file.'));
        reader.readAsDataURL(file);
    });
}

export async function readUtf8File(file: File): Promise<string> {
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        if (!text.includes('\0')) return text;
    } catch {
        // A text import needs decodable text.
    }
    throw new Error('Choose a UTF-8 text file.');
}

type Source = 'file' | 'url';

/** Import from your computer or a CORS-enabled HTTP URL. */
export function ImportDialog({
    open,
    onOpenChange,
    title,
    into,
    onImport,
    onFiles,
    maxBytes = MAX_BYTES,
    multiple = false,
    fileLabel,
    destinationTask,
    stayInTool = false,
    accept,
    binary = false,
}: ImportDialogProps) {
    const redirectFile = useFileRouting();
    const findDestination = useFileDestination(destinationTask);
    const openFile = useOpenFileInTool();
    const [source, setSource] = useState<Source>('file');
    const [selection, setSelection] = useState<{ files: File[]; text?: string } | null>(null);
    const urlMaxBytes = maxBytes ?? MAX_BYTES;
    const maxSize = formatImportLimit(urlMaxBytes);
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');
    const [suggestion, setSuggestion] = useState<Awaited<ReturnType<typeof findDestination>>>();
    const [busy, setBusy] = useState(false);
    const [wasOpen, setWasOpen] = useState(open);
    const fileInput = useRef<HTMLInputElement>(null);
    const fileId = useId();
    const urlInput = useRef<HTMLInputElement>(null);
    const goBtn = useRef<HTMLButtonElement>(null);
    const request = useRef<AbortController>(null);
    const filters = (accept ?? '')
        .toLowerCase()
        .split(',')
        .map((type) => type.trim())
        .filter((type) => type.startsWith('.') || (onFiles && type.includes('/')));
    const extensions = filters.filter((type) => type.startsWith('.'));
    const fileTypes = extensions.join(', ');
    const restrictTypes = !binary && filters.length > 0;
    const acceptedTypes = restrictTypes ? filters.join(',') : undefined;
    const accepts = (file: File) =>
        !restrictTypes ||
        filters.some((filter) => {
            if (filter.startsWith('.')) return file.name.toLowerCase().endsWith(filter);
            return filter.endsWith('/*')
                ? file.type.startsWith(filter.slice(0, -1))
                : file.type === filter;
        });
    const typeError = fileLabel
        ? `Choose a supported file. This tool accepts ${fileLabel}.`
        : `Allowed file types are ${fileTypes || filters.join(', ')}.`;
    const checkDestination = async (file: File) => {
        if (!destinationTask) return false;
        const format = await detectFileFormat(file);
        if (format?.task === destinationTask) return false;
        setError(`Choose a supported file. This import accepts ${fileLabel ?? fileTypes}.`);
        if (format) setSuggestion({ file, format });
        return true;
    };

    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setSource('file');
            setSelection(null);
            setUrl('');
            setError('');
            setSuggestion(undefined);
            setBusy(false);
        }
    }
    useEffect(() => () => request.current?.abort(), [open]);

    const pickSource = (s: Source) => {
        setSource(s);
        setError('');
        setSuggestion(undefined);
        if (s === 'url') requestAnimationFrame(() => urlInput.current?.focus());
    };

    const choose = async (files: File[]) => {
        const f = files[0];
        if (!f || busy) return;
        setError('');
        setSelection(null);
        setSuggestion(undefined);
        const rejected = files.find((file) => !accepts(file));
        if (rejected) {
            setError(typeError);
            if (!stayInTool) setSuggestion(await findDestination(rejected));
            return;
        }
        for (const picked of files) {
            if (destinationTask && (await checkDestination(picked))) return;
            if (!stayInTool && !destinationTask && (await redirectFile(picked))) {
                onOpenChange(false);
                return;
            }
            if (maxBytes !== null && picked.size > maxBytes)
                return setError(`“${picked.name}” is over the ${maxSize} limit.`);
        }
        try {
            const text = !onFiles && !binary && !restrictTypes ? await readUtf8File(f) : undefined;
            setSelection({ files, text });
            requestAnimationFrame(() => goBtn.current?.focus());
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Couldn’t read that file.');
        }
    };

    const removeFile = () => {
        setSelection(null);
        if (fileInput.current) fileInput.current.value = '';
    };

    const run = async () => {
        setError('');
        if (source === 'file') {
            if (!selection) return;
            setBusy(true);
            try {
                if (onFiles) await onFiles(selection.files);
                else {
                    const file = selection.files[0];
                    onImport?.(selection.text ?? (await readFileAs(file, binary)), file.name);
                }
                onOpenChange(false);
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Couldn’t read that file.');
            } finally {
                setBusy(false);
            }
            return;
        }
        let target: URL;
        try {
            target = new URL(url.trim());
            if (!/^https?:$/.test(target.protocol)) throw new Error('protocol');
        } catch {
            return setError('Enter a full web address that starts with https:// or http://');
        }
        setBusy(true);
        const controller = new AbortController();
        request.current = controller;
        try {
            const res = await fetch(target, {
                signal: controller.signal,
                headers: {
                    Accept: onFiles ? '*/*' : 'application/json, text/plain;q=0.9, */*;q=0.5',
                },
            });
            if (!res.ok)
                throw new Error(
                    `${`The site answered with ${res.status} ${res.statusText || ''}`.trim()}. Check the address.`,
                );
            const name = new URL(res.url || target.href).pathname.split('/').pop() || 'download';
            const reader = res.body?.getReader();
            const chunks: Uint8Array<ArrayBuffer>[] = [];
            let bytes = 0;
            while (reader) {
                const { done, value } = await reader.read();
                if (done) break;
                bytes += value.byteLength;
                if (bytes > urlMaxBytes) {
                    void reader.cancel().catch(() => undefined);
                    throw new Error(`That response is over the ${maxSize} limit.`);
                }
                chunks.push(value);
            }
            const downloaded = new File(chunks, name, {
                type: res.headers.get('content-type')?.split(';')[0] ?? '',
            });
            if (controller.signal.aborted) return;
            if (stayInTool && !accepts(downloaded)) return setError(typeError);
            if (destinationTask && (await checkDestination(downloaded))) return;
            if (!stayInTool && !destinationTask && (await redirectFile(downloaded))) {
                onOpenChange(false);
                return;
            }
            if (onFiles) await onFiles([downloaded]);
            else
                onImport?.(await readFileAs(downloaded, binary), target.hostname + target.pathname);
            onOpenChange(false);
        } catch (e) {
            if (controller.signal.aborted) return;
            setError(
                e instanceof TypeError
                    ? 'Couldn’t load that address. The site may not allow loading from other websites, or it’s offline. Try downloading the file and importing it from your computer.'
                    : (e as Error).message,
            );
        } finally {
            if (request.current === controller) {
                request.current = null;
                if (!controller.signal.aborted) setBusy(false);
            }
        }
    };

    const ready = source === 'file' ? !!selection : !urlError(url);
    const openSuggestion = async () => {
        if (!suggestion || busy) return;
        setBusy(true);
        try {
            await openFile(suggestion);
            onOpenChange(false);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Couldn’t open that file.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,550px)]">
                <DialogHeader icon={<HugeiconsIcon icon={FileUploadIcon} size={20} />}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>Into {into}.</DialogDescription>
                </DialogHeader>

                <Segmented
                    variant="tabs"
                    className="mt-5"
                    ariaLabel="Import from"
                    items={[
                        {
                            value: 'file',
                            label: 'Your computer',
                            icon: <HugeiconsIcon icon={LaptopIcon} size={14} />,
                        },
                        {
                            value: 'url',
                            label: 'From a URL',
                            icon: <HugeiconsIcon icon={Link01Icon} size={14} />,
                        },
                    ]}
                    value={source}
                    onChange={pickSource}
                />

                {source === 'file' ? (
                    <div key="file" className="ws-rise mt-4">
                        <FileDropZone
                            htmlFor={fileId}
                            accept={acceptedTypes}
                            prompt={multiple ? 'Drop files here' : 'Drop a file here'}
                            onDropFiles={(files) =>
                                void choose(Array.from(files).slice(0, multiple ? undefined : 1))
                            }
                            hint={
                                <>
                                    {fileLabel ||
                                        (binary || onFiles
                                            ? fileTypes ||
                                              (acceptedTypes === 'image/*'
                                                  ? 'Image files'
                                                  : 'Any file')
                                            : fileTypes || 'UTF-8 text files')}
                                    {maxBytes !== null && ` · up to ${maxSize}`}
                                </>
                            }
                        />
                        <input
                            ref={fileInput}
                            id={fileId}
                            type="file"
                            className="sr-only"
                            multiple={multiple}
                            accept={acceptedTypes}
                            onChange={(event) => {
                                const picked = Array.from(event.currentTarget.files ?? []);
                                event.currentTarget.value = '';
                                void choose(picked);
                            }}
                        />
                        {/* Chosen file */}
                        {selection && (
                            <div className="ws-pop mt-3 flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-white/10">
                                <HugeiconsIcon
                                    icon={File01Icon}
                                    size={18}
                                    className="text-brand-600 dark:text-brand-400"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium">
                                        {selection.files.length === 1
                                            ? selection.files[0].name
                                            : `${selection.files.length} files`}
                                    </span>
                                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                                        {formatBytes(
                                            selection.files.reduce(
                                                (total, file) => total + file.size,
                                                0,
                                            ),
                                        )}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={removeFile}
                                    aria-label="Remove file"
                                    className="grid size-7 place-items-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
                                >
                                    <HugeiconsIcon icon={Cancel01Icon} size={14} />
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div key="url" className="ws-rise mt-4 text-sm">
                        <label htmlFor="imp-url" className="font-medium">
                            Web address
                        </label>
                        <Input
                            ref={urlInput}
                            id="imp-url"
                            className="mt-1.5"
                            type="url"
                            inputMode="url"
                            autoComplete="url"
                            placeholder={
                                onFiles
                                    ? 'https://example.com/file'
                                    : 'https://example.com/data.json'
                            }
                            aria-describedby="imp-url-hint"
                            value={url}
                            onChange={(e) => {
                                setUrl(e.target.value);
                                setError('');
                            }}
                            onKeyDown={(e) => {
                                if (e.key !== 'Enter') return;
                                e.preventDefault();
                                if (ready && !busy) run();
                            }}
                        />
                        <FieldError
                            className="mt-1.5"
                            message={url.trim() ? urlError(url) || undefined : undefined}
                        />
                        <p
                            id="imp-url-hint"
                            className="mt-1.5 text-xs text-slate-500 dark:text-slate-400"
                        >
                            Must allow cross-site requests (CORS).{' '}
                            {maxBytes === null && `Up to ${maxSize} from a URL.`}
                            {!onFiles && (
                                <button
                                    type="button"
                                    className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                                    onClick={() => {
                                        setUrl(EXAMPLE_URL);
                                        goBtn.current?.focus();
                                    }}
                                >
                                    Try an example
                                </button>
                            )}
                        </p>
                    </div>
                )}

                {error && (
                    <p
                        role="alert"
                        className="ws-drop-in mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                    >
                        <HugeiconsIcon
                            icon={AlertCircleIcon}
                            size={14}
                            className="mt-px shrink-0"
                        />
                        <span>
                            {error}
                            {suggestion && (
                                <>
                                    {' '}
                                    <FileDestinationLink
                                        task={suggestion.format.task}
                                        className="rounded-sm font-semibold underline underline-offset-2 focus-visible:outline-2"
                                        onOpen={() => void openSuggestion()}
                                        busy={busy}
                                    />
                                </>
                            )}
                        </span>
                    </p>
                )}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="ghost">Cancel</Button>
                    </DialogClose>
                    <Button ref={goBtn} variant="primary" onClick={run} disabled={!ready || busy}>
                        <HugeiconsIcon
                            icon={busy ? Loading03Icon : FileUploadIcon}
                            size={14}
                            className={cn(busy ? 'animate-spin' : 'nudge nudge-up')}
                        />
                        <span>{busy ? 'Loading…' : 'Import'}</span>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
