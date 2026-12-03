import {
    AlertCircleIcon,
    Cancel01Icon,
    CloudDownloadIcon,
    File01Icon,
    FileUploadIcon,
    LaptopIcon,
    Link01Icon,
    Loading03Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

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
import { cn } from '@/lib/utils';

import { formatBytes } from '../engine';
import { urlError } from '@/lib/validate';
import { FieldError } from '@/features/utilities/components/kit';

const MAX_BYTES = 5 * 1024 * 1024;
const EXAMPLE_URL = 'https://jsonplaceholder.typicode.com/users/1';

interface ImportDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** "Import JSON", "Import original version (A)" or "Import changed version (B)". */
    title: string;
    /** Where it goes, e.g. "your input" or "the changed version". */
    into: string;
    onImport: (text: string, from: string) => void;
    /** File types the picker offers (default: text files). */
    accept?: string;
    /** Read the file as a data: URL (Base64 From file) instead of text. */
    binary?: boolean;
}

/** A file's contents: text, or a data: URL for binary tools. */
export const readFileAs = (file: Blob, binary = false): Promise<string> =>
    binary
        ? new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(new Error('Couldn’t read that file.'));
              reader.readAsDataURL(file);
          })
        : file.text();

type Source = 'file' | 'url';

/** Bring JSON in from your computer or from a URL (CORS permitting). 5 MB limit. */
export function ImportDialog({
    open,
    onOpenChange,
    title,
    into,
    onImport,
    accept = '.txt,text/plain',
    binary = false,
}: ImportDialogProps) {
    const [source, setSource] = useState<Source>('file');
    const [file, setFile] = useState<File | null>(null);
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [over, setOver] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const urlInput = useRef<HTMLInputElement>(null);
    const goBtn = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        setSource('file');
        setFile(null);
        setUrl('');
        setError('');
        setBusy(false);
    }, [open]);

    const pickSource = (s: Source) => {
        setSource(s);
        setError('');
        if (s === 'url') requestAnimationFrame(() => urlInput.current?.focus());
    };

    const choose = (f: File | undefined) => {
        setError('');
        if (!f) return;
        if (f.size > MAX_BYTES) {
            setFile(null);
            return setError(`“${f.name}” is over the 5 MB limit. Try a smaller file.`);
        }
        setFile(f);
        requestAnimationFrame(() => goBtn.current?.focus());
    };

    const removeFile = () => {
        setFile(null);
        if (fileInput.current) fileInput.current.value = '';
    };

    const run = async () => {
        setError('');
        if (source === 'file') {
            if (!file) return;
            onImport(await readFileAs(file, binary), file.name);
            return onOpenChange(false);
        }
        let target: URL;
        try {
            target = new URL(url.trim());
            if (!/^https?:$/.test(target.protocol)) throw new Error('protocol');
        } catch {
            return setError('Enter a full web address that starts with https:// or http://');
        }
        setBusy(true);
        try {
            const res = await fetch(target, {
                headers: { Accept: 'application/json, text/plain;q=0.9, */*;q=0.5' },
            });
            if (!res.ok)
                throw new Error(
                    `${`The site answered with ${res.status} ${res.statusText || ''}`.trim()}. Check the address.`,
                );
            const text = binary ? await readFileAs(await res.blob(), true) : await res.text();
            if (text.length > MAX_BYTES)
                throw new Error('That response is over 5 MB — try a smaller one.');
            onImport(text, target.hostname + target.pathname);
            onOpenChange(false);
        } catch (e) {
            setError(
                e instanceof TypeError
                    ? 'Couldn’t load that address. The site may not allow loading from other websites, or it’s offline. Try downloading the file and importing it from your computer.'
                    : (e as Error).message,
            );
        } finally {
            setBusy(false);
        }
    };

    const ready = source === 'file' ? !!file : !urlError(url);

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
                        <label
                            htmlFor="imp-file"
                            data-over={over}
                            onDragEnter={(e) => {
                                e.preventDefault();
                                setOver(true);
                            }}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setOver(true);
                            }}
                            onDragLeave={(e) => {
                                e.preventDefault();
                                setOver(false);
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                setOver(false);
                                choose(e.dataTransfer.files[0]);
                            }}
                            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-8 text-center text-sm transition-colors hover:border-brand-400 hover:bg-brand-50/40 data-[over=true]:border-brand-500 data-[over=true]:bg-brand-50 dark:border-white/15 dark:hover:bg-brand-500/5 dark:data-[over=true]:bg-brand-500/10"
                        >
                            <HugeiconsIcon
                                icon={CloudDownloadIcon}
                                size={30}
                                className="text-slate-400"
                            />
                            <span>
                                <span className="font-medium text-slate-900 dark:text-white">
                                    Drop a file here
                                </span>{' '}
                                or{' '}
                                <span className="font-medium text-brand-600 underline underline-offset-2 dark:text-brand-400">
                                    browse
                                </span>
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                {binary
                                    ? 'Any file'
                                    : accept
                                          .split(',')
                                          .filter((a) => a.startsWith('.'))
                                          .join(', ')}{' '}
                                · up to 5 MB
                            </span>
                        </label>
                        <input
                            ref={fileInput}
                            id="imp-file"
                            type="file"
                            className="sr-only"
                            accept={binary ? undefined : accept}
                            onChange={(e) => choose(e.target.files?.[0])}
                        />
                        {/* Chosen file */}
                        {file && (
                            <div className="ws-pop mt-3 flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-white/10">
                                <HugeiconsIcon
                                    icon={File01Icon}
                                    size={18}
                                    className="text-brand-600 dark:text-brand-400"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium">{file.name}</span>
                                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                                        {formatBytes(file.size)}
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
                            placeholder="https://example.com/data.json"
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
                        <span>{error}</span>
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
