import { ImportDialog } from '@/features/json/components/import-dialog';
import { formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import {
    Add01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    Delete02Icon,
    File01Icon,
    RotateRight01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DownloadButton } from '@/features/json/components/download-button';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import type { DownloadFormat } from '@/features/json/download/formats';
import { useDownload } from '@/features/json/download/use-download';
import { zip } from '@/features/image/image';
import { BarSelect } from '@/features/security/components/security-ui';
import { Skeleton } from '@/components/ui/feedback';
import { VDivider } from '@/components/ui/surface';
import {
    Banner,
    Canvas,
    DropArea,
    InspectorSection,
    KeyValue,
    ModeLayout,
    StatusSpacer,
    WorkCard,
} from '@/components/workspace/mode';
import { cn } from '@/lib/utils';

import { buildPdf, pdfPages, readPdfSource, type PdfPage } from './pdf';
import { PDF_MAX_BYTES, PDF_MAX_PAGES } from './limits';
import { openPdf, renderPdfPage } from './pdf-render';

/** The spec's colours that tell each source file's pages apart. */
const SOURCE_COLOURS = ['#378add', '#1d9e75', '#d85a30'];
const DPI = ['72', '150', '300'].map((value) => ({ value, label: value + ' DPI' }));
const message = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));
const pageFile = (index: number, extension: string) =>
    'page-' + String(index + 1).padStart(3, '0') + '.' + extension;

/** A page's thumbnail, drawn once it scrolls into view. */
function PageThumb({ page }: { page: PdfPage }) {
    const box = useRef<HTMLDivElement>(null);
    const [seen, setSeen] = useState(false);
    const [preview, setPreview] = useState<{ url?: string; error?: string }>();
    useEffect(() => {
        const el = box.current;
        if (!el) return;
        const watch = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setSeen(true);
                watch.disconnect();
            }
        });
        watch.observe(el);
        return () => watch.disconnect();
    }, []);
    useEffect(() => {
        if (!seen) return;
        let cancelled = false;
        let url: string | undefined;
        const draw = async () => {
            const doc = await openPdf(await buildPdf([page]));
            try {
                if (cancelled) return;
                const blob = await renderPdfPage(doc, 0, 'png', 72, 320);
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
    }, [page, seen]);
    return (
        <div
            ref={box}
            className="grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-[3px] border border-line-strong bg-white"
        >
            {preview?.url ? (
                <img alt="" src={preview.url} className="max-h-full max-w-full object-contain" />
            ) : preview?.error ? (
                <span className="p-2 text-center text-[11px] text-danger">
                    Can’t draw this page
                </span>
            ) : (
                <Skeleton className="size-full rounded-none" />
            )}
        </div>
    );
}

export default function PdfPage() {
    const [importOpen, setImportOpen] = useState(false);
    const redirectFile = useFileRouting();
    const [pages, setPages] = useState<PdfPage[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [dpi, setDpi] = useState('150');
    const draggedPage = useRef<string>(null);
    const download = useDownload();
    // Every page goes into the download, in the grid's order; the checkboxes pick pages to act on
    const selected = pages;
    const picked = pages.filter((page) => page.selected);
    const pickAll = (on: boolean) =>
        setPages((all) => all.map((page) => ({ ...page, selected: on })));
    const rotatePicked = () =>
        setPages((all) =>
            all.map((page) => (page.selected ? { ...page, turn: (page.turn + 1) % 4 } : page)),
        );
    const deletePicked = () => setPages((all) => all.filter((page) => !page.selected));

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
            setPages((current) => [
                ...current,
                ...added.map((page) => ({ ...page, selected: false })),
            ]);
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

    const sources = [...new Map(pages.map(({ source }) => [source.id, source])).values()];
    const colourOf = (id: string) => SOURCE_COLOURS[sources.findIndex((x) => x.id === id) % 3];
    return (
        <div
            data-enter-group
            className="flex h-full min-h-[420px] flex-col"
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                void add(Array.from(event.dataTransfer.files));
            }}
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
            <ModeLayout
                sheet="Files and output"
                options={
                    pages.length > 0 && (
                        <>
                            <Button
                                size="sm"
                                disabled={loading}
                                data-guide="pdf-open"
                                onClick={() => setImportOpen(true)}
                            >
                                <HugeiconsIcon icon={Add01Icon} />
                                Add PDFs
                            </Button>
                            <VDivider />
                            {picked.length ? (
                                <>
                                    <span className="text-ink">{picked.length} selected</span>
                                    <Button size="sm" onClick={rotatePicked}>
                                        <HugeiconsIcon icon={RotateRight01Icon} />
                                        Rotate
                                    </Button>
                                    <Button size="sm" onClick={deletePicked}>
                                        <HugeiconsIcon icon={Delete02Icon} />
                                        Delete {picked.length}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => pickAll(false)}
                                    >
                                        Clear selection
                                    </Button>
                                </>
                            ) : (
                                <Button size="sm" onClick={() => pickAll(true)}>
                                    Select all
                                </Button>
                            )}
                        </>
                    )
                }
                inspector={
                    pages.length > 0 && (
                        <>
                            <InspectorSection title="Files, in order">
                                <ul className="grid gap-1.5">
                                    {sources.map((source) => (
                                        <li
                                            key={source.id}
                                            className="flex min-w-0 items-center gap-2"
                                        >
                                            <span
                                                className="size-2.5 shrink-0 rounded-[2px]"
                                                style={{ background: colourOf(source.id) }}
                                            />
                                            <span
                                                className="min-w-0 flex-1 truncate text-ink"
                                                title={source.name}
                                            >
                                                {source.name}
                                            </span>
                                            <span className="shrink-0 text-subtle">
                                                {
                                                    pages.filter(
                                                        (page) => page.source.id === source.id,
                                                    ).length
                                                }{' '}
                                                pages
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </InspectorSection>
                            <InspectorSection title="Output">
                                <KeyValue name="Result">
                                    {selected.length} {selected.length === 1 ? 'page' : 'pages'}
                                </KeyValue>
                                <BarSelect
                                    label="Image resolution"
                                    value={dpi}
                                    onChange={setDpi}
                                    options={DPI}
                                />
                                <span data-guide="pdf-export">
                                    <DownloadButton
                                        formats={formats}
                                        disabled={loading || !selected.length}
                                        onPick={download.start}
                                    />
                                </span>
                            </InspectorSection>
                        </>
                    )
                }
                status={
                    pages.length > 0 && (
                        <>
                            <span>
                                {pages.length} pages from {sources.length}{' '}
                                {sources.length === 1 ? 'file' : 'files'}
                                {picked.length ? ` · ${picked.length} selected` : ''}
                            </span>
                            <StatusSpacer />
                            <span>Drag pages to reorder</span>
                        </>
                    )
                }
            >
                {error && (
                    <Banner tone="error" title="Couldn’t add those files">
                        {error}
                    </Banner>
                )}
                {loading && !pages.length ? (
                    <Canvas>
                        <WorkCard title="Reading files" />
                    </Canvas>
                ) : !pages.length ? (
                    <div data-guide="pdf-arrange" className="flex min-h-0 flex-1 flex-col">
                        <DropArea
                            icon={File01Icon}
                            title="Drop PDFs or images"
                            hint={`Up to ${formatImportLimit(PDF_MAX_BYTES)} in total. Drag pages to reorder once they open.`}
                            button="Choose PDFs"
                            accept=".pdf,application/pdf,image/*"
                            multiple
                            paste={false}
                            onFiles={(files) => void add(files)}
                        />
                    </div>
                ) : (
                    <Canvas className="items-start p-4">
                        <ol
                            data-guide="pdf-arrange"
                            className="sec-cascade grid w-full grid-cols-3 gap-3.5 md:grid-cols-5 lg:grid-cols-7"
                        >
                            {pages.map((page, index) => (
                                <li
                                    key={page.id}
                                    draggable
                                    onDragStart={(event) => {
                                        draggedPage.current = page.id;
                                        event.dataTransfer.effectAllowed = 'move';
                                        event.dataTransfer.setData(
                                            'text/x-devtools-pdf-page',
                                            page.id,
                                        );
                                    }}
                                    onDragOver={(event) => {
                                        if (draggedPage.current) event.preventDefault();
                                    }}
                                    onDrop={(event) => {
                                        if (!draggedPage.current) return;
                                        event.preventDefault();
                                        event.stopPropagation();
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
                                    className="group/page sec-row grid min-w-0 justify-items-center gap-1 text-[11px] text-subtle"
                                >
                                    <div
                                        className={cn(
                                            'relative w-full rounded-[3px] border-t-4',
                                            page.selected &&
                                                'outline-2 outline-offset-2 outline-brand',
                                        )}
                                        style={{ borderTopColor: colourOf(page.source.id) }}
                                    >
                                        <div style={{ transform: `rotate(${page.turn * 90}deg)` }}>
                                            <PageThumb page={page} />
                                        </div>
                                        <span className="absolute top-1 left-1">
                                            <Checkbox
                                                aria-label={'Select page ' + (index + 1)}
                                                checked={page.selected}
                                                onCheckedChange={(value) =>
                                                    update(page.id, { selected: value === true })
                                                }
                                                className="bg-surface"
                                            />
                                        </span>
                                        <span className="absolute right-1 bottom-1 flex gap-1 opacity-0 transition-opacity group-focus-within/page:opacity-100 group-hover/page:opacity-100">
                                            <Button
                                                variant="glass"
                                                size="icon-sm"
                                                aria-label={'Move page ' + (index + 1) + ' earlier'}
                                                disabled={!index}
                                                onClick={() => move(index, -1)}
                                            >
                                                <HugeiconsIcon icon={ArrowLeft01Icon} />
                                            </Button>
                                            <Button
                                                variant="glass"
                                                size="icon-sm"
                                                aria-label={'Move page ' + (index + 1) + ' later'}
                                                disabled={index === pages.length - 1}
                                                onClick={() => move(index, 1)}
                                            >
                                                <HugeiconsIcon icon={ArrowRight01Icon} />
                                            </Button>
                                            <Button
                                                variant="glass"
                                                size="icon-sm"
                                                aria-label={'Rotate page ' + (index + 1)}
                                                onClick={() =>
                                                    update(page.id, { turn: (page.turn + 1) % 4 })
                                                }
                                            >
                                                <HugeiconsIcon icon={RotateRight01Icon} />
                                            </Button>
                                            <Button
                                                variant="glass"
                                                size="icon-sm"
                                                aria-label={'Delete page ' + (index + 1)}
                                                onClick={() =>
                                                    setPages((current) =>
                                                        current.filter(
                                                            (item) => item.id !== page.id,
                                                        ),
                                                    )
                                                }
                                            >
                                                <HugeiconsIcon icon={Delete02Icon} />
                                            </Button>
                                        </span>
                                    </div>
                                    <span
                                        className="max-w-full truncate"
                                        title={page.source.name + ' · page ' + (page.index + 1)}
                                    >
                                        {index + 1}
                                    </span>
                                </li>
                            ))}
                        </ol>
                        {loading && <WorkCard title="Reading files" />}
                    </Canvas>
                )}
            </ModeLayout>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}
