import { ImportDialog } from '@/features/json/components/import-dialog';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { FILE_WORKSPACE, WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    Delete02Icon,
    File01Icon,
    RotateRight01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { Checkbox } from '@/components/ui/checkbox';
import { DownloadButton } from '@/features/json/components/download-button';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import type { DownloadFormat } from '@/features/json/download/formats';
import { useDownload } from '@/features/json/download/use-download';
import { zip } from '@/features/image/image';
import { NoMatches } from '@/features/json/components/result/states';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Motion, Panel } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { buildPdf, pdfPages, readPdfSource, type PdfPage } from './pdf';
import { PDF_MAX_BYTES, PDF_MAX_PAGES } from './limits';
import { openPdf, renderPdfPage } from './pdf-render';

const DPI = ['72', '150', '300'].map((value) => ({ value, label: value + ' DPI' }));
const message = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));
const pageFile = (index: number, extension: string) =>
    'page-' + String(index + 1).padStart(3, '0') + '.' + extension;

function PagePreview({ page }: { page: PdfPage }) {
    const [preview, setPreview] = useState<{ url?: string; error?: string }>();
    useEffect(() => {
        let cancelled = false;
        let url: string | undefined;
        const draw = async () => {
            const doc = await openPdf(await buildPdf([page]));
            try {
                if (cancelled) return;
                const blob = await renderPdfPage(doc, 0, 'png', 96, 950);
                if (!cancelled) {
                    url = URL.createObjectURL(blob);
                    setPreview({ url });
                }
            } finally {
                await doc.loadingTask.destroy();
            }
        };
        void draw().catch((error: unknown) => {
            if (!cancelled) setPreview({ error: message(error) });
        });
        return () => {
            cancelled = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [page]);

    return (
        <Motion
            motionKey={preview?.url ?? preview?.error ?? 'rendering'}
            className="flex min-h-0 flex-1 flex-col"
        >
            {preview?.error ? (
                <div className="p-4">
                    <ToolError message={preview.error} />
                </div>
            ) : preview?.url ? (
                <figure className="grid flex-1 content-center justify-items-center gap-2 p-4">
                    <img
                        alt="Selected PDF page"
                        src={preview.url}
                        className="max-h-[52vh] max-w-full object-contain shadow-soft"
                    />
                    <figcaption className="max-w-full truncate text-xs">
                        {page.source.name} · Page {page.index + 1}
                    </figcaption>
                </figure>
            ) : (
                <WorkSkeleton kind="report" label="Rendering the page" />
            )}
        </Motion>
    );
}

export default function PdfPage() {
    const [importOpen, setImportOpen] = useState(false);
    const redirectFile = useFileRouting();
    const [pages, setPages] = useState<PdfPage[]>([]);
    const [focused, setFocused] = useState<string>();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [dpi, setDpi] = useState('150');
    const draggedPage = useRef<string>(null);
    const download = useDownload();
    const selected = pages.filter((page) => page.selected);
    const preview = pages.find(({ id }) => id === focused) ?? pages[0];

    const add = async (files: File[]) => {
        if (!files.length) return;
        for (const file of files) {
            if (await redirectFile(file)) return;
        }
        const sizes = new Map(pages.map(({ source }) => [source.id, source.size]));
        const size = [...sizes.values(), ...files.map((file) => file.size)].reduce(
            (total, file) => total + file,
            0,
        );
        setLoading(true);
        setError('');
        try {
            if (size > PDF_MAX_BYTES) throw new Error('Use at most 100 MB of files at a time.');
            const added: PdfPage[] = [];
            for (const file of files) {
                added.push(...pdfPages(await readPdfSource(file)));
                if (pages.length + added.length > PDF_MAX_PAGES)
                    throw new Error('Use at most 250 pages at a time.');
            }
            setPages((current) => [...current, ...added]);
            setFocused(added[0]?.id);
        } catch (cause) {
            setError(message(cause));
        } finally {
            setLoading(false);
        }
    };

    useIncomingFile('pdf-pages', (file) => void add([file]));

    const update = (id: string, changes: Partial<PdfPage>) =>
        setPages((current) =>
            current.map((page) => (page.id === id ? { ...page, ...changes } : page)),
        );
    const move = (index: number, step: number) =>
        setPages((current) => {
            const next = [...current];
            const to = index + step;
            if (!next[to] || !next[index]) return current;
            [next[index], next[to]] = [next[to], next[index]];
            return next;
        });

    const format = (
        id: string,
        label: string,
        file: string,
        build: NonNullable<DownloadFormat['build']>,
    ): DownloadFormat => ({ id, label, file, build, group: 'Data', icon: File01Icon, hint: label });
    const formats: DownloadFormat[] = [
        format('pdf', 'Selected pages as PDF', 'pages.pdf', async () => ({
            data: new Blob([(await buildPdf(selected)).slice()], { type: 'application/pdf' }),
            mime: 'application/pdf',
        })),
        format('split', 'Split into individual PDFs', 'split-pages.zip', async () => {
            const entries = [];
            for (const [index, page] of selected.entries())
                entries.push({ name: pageFile(index, 'pdf'), data: await buildPdf([page]) });
            return { data: await zip(entries), mime: 'application/zip' };
        }),
    ];
    for (const type of ['png', 'jpeg'] as const) {
        const ext = type === 'jpeg' ? 'jpg' : 'png';
        const output = selected.length === 1 ? 'page.' + ext : 'page-images-' + ext + '.zip';
        formats.push(
            format(type, 'Selected pages as ' + ext.toUpperCase(), output, async () => {
                if (selected.length > 40)
                    throw new Error('Select up to 40 pages to export as images.');
                const doc = await openPdf(await buildPdf(selected));
                try {
                    const entries = [];
                    for (let index = 0; index < selected.length; index++) {
                        const blob = await renderPdfPage(doc, index, type, Number(dpi));
                        if (selected.length === 1) return { data: blob, mime: blob.type };
                        entries.push({
                            name: pageFile(index, ext),
                            data: new Uint8Array(await blob.arrayBuffer()),
                        });
                    }
                    return { data: await zip(entries), mime: 'application/zip' };
                } finally {
                    await doc.loadingTask.destroy();
                }
            }),
        );
    }

    return (
        <div
            data-enter-group
            className={FILE_WORKSPACE}
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                void add(Array.from(event.dataTransfer.files));
            }}
        >
            <Panel
                fill
                title="Preview"
                guide="pdf-export"
                actions={
                    <>
                        <PaneImportButton
                            disabled={loading}
                            guide="pdf-open"
                            onClick={() => setImportOpen(true)}
                        />
                        {selected.length > 0 && (
                            <DownloadButton
                                formats={formats}
                                disabled={loading}
                                onPick={download.start}
                            />
                        )}
                    </>
                }
                settings={
                    selected.length > 0 && (
                        <BarSelect
                            label="Image resolution"
                            value={dpi}
                            onChange={setDpi}
                            options={DPI}
                        />
                    )
                }
            >
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    title="Import PDFs or images"
                    into="the page list"
                    maxBytes={PDF_MAX_BYTES}
                    fileLabel="PDF and image files"
                    accept=".pdf,application/pdf,image/*"
                    multiple
                    onFiles={(files) => void add(files)}
                />
                {error && (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                )}
                {loading ? (
                    <WorkSkeleton kind="report" label="Reading files" />
                ) : !pages.length ? (
                    <div data-guide="pdf-arrange" className="flex min-h-64 flex-1 items-center">
                        <FileDropZone
                            className={WORKSPACE_DROP_ZONE}
                            accept=".pdf,application/pdf,image/*"
                            multiple
                            onChooseFiles={(files) => void add(files)}
                            prompt="Drop PDFs or images here"
                            hint={`Up to ${formatImportLimit(PDF_MAX_BYTES)} total`}
                        />
                    </div>
                ) : (
                    <div
                        data-guide="pdf-arrange"
                        className="sec-cascade max-h-52 shrink-0 overflow-y-auto border-b border-slate-200 divide-y divide-slate-200 dark:divide-white/10"
                    >
                        {pages.map((page, index) => (
                            <div
                                key={page.id}
                                draggable
                                onDragStart={(event) => {
                                    draggedPage.current = page.id;
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData('text/x-devtools-pdf-page', page.id);
                                }}
                                onDragOver={(event) => {
                                    if (draggedPage.current) event.preventDefault();
                                }}
                                onDrop={(event) => {
                                    if (!draggedPage.current) return;
                                    event.preventDefault();
                                    const from = draggedPage.current;
                                    draggedPage.current = null;
                                    setPages((current) => {
                                        const source = current.findIndex(
                                            (item) => item.id === from,
                                        );
                                        const target = current.findIndex(
                                            (item) => item.id === page.id,
                                        );
                                        if (source < 0 || target < 0 || source === target)
                                            return current;
                                        const next = current.slice();
                                        next.splice(target, 0, next.splice(source, 1)[0]);
                                        return next;
                                    });
                                }}
                                onDragEnd={() => {
                                    draggedPage.current = null;
                                }}
                                className="flex flex-wrap items-center gap-2 px-3 py-2"
                            >
                                <Checkbox
                                    aria-label={'Include page ' + (index + 1)}
                                    checked={page.selected}
                                    onCheckedChange={(value) =>
                                        update(page.id, { selected: value === true })
                                    }
                                />
                                <button
                                    type="button"
                                    aria-pressed={preview?.id === page.id}
                                    onClick={() => setFocused(page.id)}
                                    className="min-w-0 flex-1 basis-28 truncate rounded p-1 text-left text-xs aria-pressed:bg-brand-50 dark:aria-pressed:bg-brand-500/15"
                                    title={page.source.name}
                                >
                                    {index + 1}. {page.source.name} · {page.index + 1}
                                </button>
                                <div className="ml-auto flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={'Move page ' + (index + 1) + ' up'}
                                        disabled={!index}
                                        onClick={() => move(index, -1)}
                                    >
                                        <HugeiconsIcon icon={ArrowUp01Icon} />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={'Move page ' + (index + 1) + ' down'}
                                        disabled={index === pages.length - 1}
                                        onClick={() => move(index, 1)}
                                    >
                                        <HugeiconsIcon icon={ArrowDown01Icon} />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={'Rotate page ' + (index + 1)}
                                        onClick={() => {
                                            update(page.id, { turn: (page.turn + 1) % 4 });
                                            setFocused(page.id);
                                        }}
                                    >
                                        <HugeiconsIcon icon={RotateRight01Icon} />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={'Remove page ' + (index + 1)}
                                        onClick={() =>
                                            setPages((current) =>
                                                current.filter((item) => item.id !== page.id),
                                            )
                                        }
                                    >
                                        <HugeiconsIcon icon={Delete02Icon} />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {loading || !preview ? null : !selected.length ? (
                    <NoMatches title="No pages selected">
                        Select a page to enable downloads.
                    </NoMatches>
                ) : (
                    <PagePreview key={preview.id + '-' + preview.turn} page={preview} />
                )}
            </Panel>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}
