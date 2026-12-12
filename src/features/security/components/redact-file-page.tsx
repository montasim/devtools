import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NoMatches } from '@/features/json/components/result/states';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { readPicture, type Picture } from '@/features/image/image';
import { openPdf, renderPdfPage } from '@/features/pdf/pdf-render';
import { findPdfRegions, flattenRedactedPdf } from '@/features/pdf/pdf-redaction';
import { PageThumbnails } from '@/features/pdf/page-thumbnails';
import { formatBytes } from '@/features/json/engine/inspect';
import { InspectorSection, KeyValue, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { StatusNote } from './split-mode';
import { coverRegions, type Region } from '../file-redaction';
import { downloadFile, LocalFileInput } from './local-file-page';
import { findFaces } from '@/features/ai/face-model';
import { FindFaces } from './find-faces';
import { RegionPicker } from './region-picker';
import { ToolError } from './security-results';
import { BarSelect, Empty, Motion, SecretBox, SplitDownload } from './security-ui';
import { WorkSkeleton } from './skeletons';

const modes = [
    { value: 'cover', label: 'Solid black' },
    { value: 'blur', label: 'Blur' },
] as const;
type Layers = Record<number, Region[]>;

async function flattenImage(picture: Picture, areas: Region[], mode: 'cover' | 'blur') {
    const { canvas, context } = canvasAt(picture.width, picture.height);
    try {
        context.drawImage(picture.bitmap, 0, 0);
        if (mode === 'cover') coverRegions(context, areas);
        else
            for (const area of areas) {
                const x = Math.floor(area.x * picture.width);
                const y = Math.floor(area.y * picture.height);
                const w = Math.ceil((area.x + area.width) * picture.width) - x;
                const h = Math.ceil((area.y + area.height) * picture.height) - y;
                context.save();
                context.beginPath();
                context.rect(x, y, w, h);
                context.clip();
                context.filter = 'blur(' + Math.max(8, Math.round(Math.min(w, h) * 0.15)) + 'px)';
                context.drawImage(picture.bitmap, 0, 0);
                context.restore();
            }
        return await encodeCanvas(canvas, 'image/png');
    } finally {
        canvas.width = 0;
    }
}

export default function RedactFilePage({ task }: { task: 'pdf-redact' | 'image-redact' }) {
    const pdf = task === 'pdf-redact';
    const [file, setFile] = useState<File>();
    const [picture, setPicture] = useState<Picture>();
    const [document, setDocument] = useState<PDFDocumentProxy>();
    const [password, setPassword] = useState('');
    const [source, setSource] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [searching, setSearching] = useState(false);
    const [page, setPage] = useState(1);
    const [manual, setManual] = useState<Layers>({});
    const [matches, setMatches] = useState<Layers>();
    const [faces, setFaces] = useState<Layers>();
    const [query, setQuery] = useState('');
    const [mode, setMode] = useState<(typeof modes)[number]['value']>('cover');
    const revision = useRef(0);
    const searchRevision = useRef(0);

    function select(next?: File) {
        setSource('');
        revision.current++;
        searchRevision.current++;
        setSearching(false);
        setLoading(false);
        setError('');
        setManual({});
        setMatches(undefined);
        setFaces(undefined);
        setPage(1);
        setPicture(undefined);
        setDocument(undefined);
        if (next && next.size > 50 * 1024 * 1024) {
            setFile(undefined);
            setError('Choose a file below 50 MB.');
        } else {
            setFile(next);
            if (next && !pdf) void open(next);
        }
    }

    async function open(next: File) {
        setSource('');
        setPicture(undefined);
        setDocument(undefined);
        setPage(1);
        setManual({});
        setMatches(undefined);
        setFaces(undefined);
        searchRevision.current++;
        setSearching(false);
        const request = ++revision.current;
        setLoading(true);
        setError('');
        try {
            if (pdf) {
                const doc = await openPdf(new Uint8Array(await next.arrayBuffer()), password);
                if (request === revision.current) {
                    if (doc.numPages > 100) {
                        await doc.loadingTask.destroy();
                        throw new Error('Choose a PDF with at most 100 pages.');
                    }
                    setDocument(doc);
                } else await doc.loadingTask.destroy();
            } else {
                const image = await readPicture(next);
                if (request === revision.current) setPicture(image);
                else {
                    URL.revokeObjectURL(image.url);
                    image.bitmap.close();
                }
            }
        } catch (failure) {
            if (request === revision.current) setError((failure as Error).message);
        } finally {
            if (request === revision.current) setLoading(false);
        }
    }

    useEffect(
        () => () => {
            revision.current++;
            searchRevision.current++;
        },
        [],
    );
    useEffect(
        () => () => {
            if (picture) {
                URL.revokeObjectURL(picture.url);
                picture.bitmap.close();
            }
        },
        [picture],
    );
    useEffect(
        () => () => {
            if (document) void document.loadingTask.destroy();
        },
        [document],
    );

    useEffect(() => {
        if (!document) return;
        let active = true;
        let url = '';
        void renderPdfPage(document, page - 1, 'png', 96, 1300).then(
            (file) => {
                if (!active) return;
                url = URL.createObjectURL(file);
                setSource(url);
            },
            (failure: Error) => {
                if (active) setError(failure.message);
            },
        );
        return () => {
            active = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [document, page]);

    async function lookup() {
        if (!document || !query.trim() || searching) return;
        const request = ++searchRevision.current;
        setSearching(true);
        setError('');
        try {
            const update: Layers = {};
            for (let index = 1; index <= document.numPages; index++) {
                if (request !== searchRevision.current) return;
                const pdfPage = await document.getPage(index);
                update[index] = await findPdfRegions(pdfPage, query.trim());
            }
            if (request === searchRevision.current) setMatches(update);
        } catch (error) {
            if (request === searchRevision.current) setError((error as Error).message);
        } finally {
            if (request === searchRevision.current) setSearching(false);
        }
    }

    const regions = useMemo(() => {
        const combined = { ...manual };
        for (const layer of [matches, faces])
            for (const [index, areas] of Object.entries(layer ?? {}))
                combined[Number(index)] = [...(combined[Number(index)] ?? []), ...areas];
        return combined;
    }, [manual, matches, faces]);
    const count = Object.values(regions).reduce((total, areas) => total + areas.length, 0);
    const matchCount = Object.values(matches ?? {}).reduce(
        (total, areas) => total + areas.length,
        0,
    );
    const preview = pdf ? document && source : picture?.url;
    const pageAreas = regions[page] ?? [];
    const ext = pdf ? 'pdf' : 'png';
    const mime = pdf ? 'application/pdf' : 'image/png';
    const ready = !!file && count > 0 && !!(document || picture) && !loading && !searching;
    const outputFile = file?.name.replace(/\.[^.]+$/, '') + '-redacted.' + ext;
    const formats = ready
        ? [
              {
                  ...downloadFile(new File([], outputFile, { type: mime })),
                  build: async () => ({
                      data:
                          pdf && document
                              ? new Blob(
                                    [Uint8Array.from(await flattenRedactedPdf(document, regions))],
                                    { type: mime },
                                )
                              : await flattenImage(picture!, pageAreas, mode),
                      mime,
                  }),
              },
          ]
        : [];
    const pages = document?.numPages ?? 1;
    const markedPages = Object.values(regions).filter((areas) => areas.length).length;
    const goTo = (next: number) => {
        if (!document || next < 1 || next > document.numPages || next === page) return;
        setSource('');
        setPage(next);
    };
    // The spec's PDF reader: find and pages in the strip, the page on the canvas, Redact and
    // Document in the inspector, the page and the marked areas in the status bar
    const renderPreview = (importButton: ReactNode, source: ReactNode) => (
        <ModeLayout
            sheet="Redact"
            options={
                <>
                    {pdf && document && (
                        <form
                            className="flex items-center gap-2"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void lookup();
                            }}
                        >
                            <Input
                                aria-label="Find text"
                                placeholder="Find text, e.g. Account no."
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                maxLength={250}
                                className="h-8 w-56"
                            />
                            <Button
                                type="submit"
                                variant="outline"
                                size="sm"
                                disabled={!query.trim() || searching}
                            >
                                Find all
                            </Button>
                        </form>
                    )}
                    {picture && !pdf && (
                        <BarSelect
                            label="Redaction"
                            value={mode}
                            options={modes}
                            onChange={setMode}
                            guide="privacy-options"
                        />
                    )}
                    {preview && (
                        <span className="truncate text-subtle">
                            Drag over {pdf ? 'text or an area' : 'an area'} to{' '}
                            {mode === 'blur' ? 'blur' : 'remove'} it
                        </span>
                    )}
                    <span className="ml-auto flex items-center gap-2">
                        {document && pages > 1 && (
                            <span className="flex items-center gap-1">
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Previous page"
                                    disabled={page <= 1}
                                    onClick={() => goTo(page - 1)}
                                >
                                    <HugeiconsIcon icon={ArrowLeft01Icon} />
                                </Button>
                                <span className="tabular-nums">
                                    {page} / {pages}
                                </span>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Next page"
                                    disabled={page >= pages}
                                    onClick={() => goTo(page + 1)}
                                >
                                    <HugeiconsIcon icon={ArrowRight01Icon} />
                                </Button>
                            </span>
                        )}
                        {importButton}
                        <SplitDownload formats={formats} disabled={!ready} />
                    </span>
                </>
            }
            inspector={
                file && (
                    <>
                        <InspectorSection title="Redact">
                            <KeyValue name="Marked">
                                {count} {count === 1 ? 'area' : 'areas'}
                                {pdf &&
                                    count > 0 &&
                                    ' on ' + markedPages + (markedPages === 1 ? ' page' : ' pages')}
                            </KeyValue>
                            {preview && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-fit"
                                    disabled={!manual[page]?.length}
                                    onClick={() =>
                                        setManual((previous) => ({
                                            ...previous,
                                            [page]: (previous[page] ?? []).slice(0, -1),
                                        }))
                                    }
                                >
                                    Undo mark
                                </Button>
                            )}
                            <div className="-mx-3.5">{source}</div>
                        </InspectorSection>
                        {(document || picture) && (
                            <InspectorSection title={pdf ? 'Document' : 'Image'}>
                                {document && <KeyValue name="Pages">{document.numPages}</KeyValue>}
                                {picture && (
                                    <KeyValue name="Pixels">
                                        {picture.width} × {picture.height}
                                    </KeyValue>
                                )}
                                <KeyValue name="Size">{formatBytes(file.size)}</KeyValue>
                            </InspectorSection>
                        )}
                    </>
                )
            }
            status={
                <>
                    {error ? (
                        <StatusNote tone="err">{error}</StatusNote>
                    ) : searching ? (
                        <StatusNote>Finding text</StatusNote>
                    ) : loading ? (
                        <StatusNote>Opening the file</StatusNote>
                    ) : count ? (
                        <StatusNote tone="ok">
                            {count} {count === 1 ? 'area' : 'areas'} marked
                        </StatusNote>
                    ) : (
                        <StatusNote>
                            {file ? 'Mark what to remove' : 'Choose a file; nothing is uploaded'}
                        </StatusNote>
                    )}
                    {document && (
                        <span>
                            Page {page} of {pages}
                        </span>
                    )}
                    <StatusSpacer />
                    {file && <span>{formatBytes(file.size)}</span>}
                </>
            }
        >
            <div className="flex min-h-0 flex-1">
                {pdf && document && (
                    <PageThumbnails
                        document={document}
                        page={page}
                        onPage={goTo}
                        marks={Object.fromEntries(
                            Object.entries(regions).map(([key, areas]) => [key, areas.length]),
                        )}
                    />
                )}
                <section
                    data-guide="privacy-result"
                    aria-label="Preview"
                    className="panel-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-auto"
                >
                    {!file && source}
                    {(file || error) && (
                        <Motion
                            motionKey={preview || (loading ? 'loading' : 'empty')}
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            {error && (
                                <div className="p-4">
                                    <ToolError message={error} />
                                </div>
                            )}
                            {loading || searching || (pdf && document && !source && !error) ? (
                                <WorkSkeleton
                                    kind="image"
                                    label={searching ? 'Finding text' : 'Preparing the preview'}
                                />
                            ) : preview ? (
                                <div className="grid flex-1 place-items-center p-4">
                                    <RegionPicker
                                        key={preview}
                                        source={preview}
                                        regions={pageAreas}
                                        blur={!pdf && mode === 'blur'}
                                        add={(region) =>
                                            setManual((previous) => ({
                                                ...previous,
                                                [page]: [...(previous[page] ?? []), region],
                                            }))
                                        }
                                    />
                                </div>
                            ) : (
                                !error && (
                                    <Empty task={task} title="The preview will appear here">
                                        {pdf && !document
                                            ? 'Open the PDF on the right; add its password first if it has one.'
                                            : 'Open a file to mark areas to redact.'}
                                    </Empty>
                                )
                            )}
                        </Motion>
                    )}
                </section>
            </div>
        </ModeLayout>
    );
    return (
        <div className="flex h-full min-h-[420px] flex-col" data-enter-group>
            <LocalFileInput
                task={task}
                file={file}
                onSelect={select}
                render={renderPreview}
                accept={pdf ? '.pdf,application/pdf' : 'image/*'}
            >
                {pdf && file ? (
                    <>
                        <div className="grid gap-3 p-4" data-guide="privacy-options">
                            {!document && (
                                <SecretBox
                                    label="PDF password"
                                    placeholder="PDF password, if needed"
                                    value={password}
                                    onChange={setPassword}
                                />
                            )}
                            {file && !document && (
                                <Button
                                    className="w-fit"
                                    size="sm"
                                    onClick={() => void open(file)}
                                    disabled={loading}
                                >
                                    Open PDF
                                </Button>
                            )}
                            {matches &&
                                (matchCount ? (
                                    <p className="text-sm">
                                        {matchCount} text {matchCount === 1 ? 'region' : 'regions'}{' '}
                                        marked.
                                    </p>
                                ) : (
                                    <NoMatches>
                                        Try a shorter search or draw a rectangle on the page.
                                    </NoMatches>
                                ))}
                            {matches && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-fit"
                                    onClick={() => setMatches(undefined)}
                                >
                                    Clear search marks
                                </Button>
                            )}
                        </div>
                    </>
                ) : null}
                {(picture || document) && (
                    <div className="p-4 pb-0" data-guide={pdf ? undefined : 'privacy-options'}>
                        <FindFaces
                            find={async (onPage) => {
                                if (picture) return { 1: await findFaces(picture.bitmap) };
                                const doc = document!;
                                const found: Layers = {};
                                for (let index = 1; index <= doc.numPages; index++) {
                                    onPage(index, doc.numPages);
                                    // 150 dpi finds faces down to ~1 cm on the page
                                    const bitmap = await createImageBitmap(
                                        await renderPdfPage(doc, index - 1, 'png', 150, 2000),
                                    );
                                    try {
                                        found[index] = await findFaces(bitmap);
                                    } finally {
                                        bitmap.close();
                                    }
                                }
                                return found;
                            }}
                            found={faces}
                            onFound={(next) => {
                                setFaces(next);
                                // PDFs are always covered in black; images switch to Blur for faces
                                if (!pdf && Object.values(next).some((f) => f.length))
                                    setMode('blur');
                            }}
                            onClear={() => setFaces(undefined)}
                        />
                    </div>
                )}
            </LocalFileInput>
        </div>
    );
}
