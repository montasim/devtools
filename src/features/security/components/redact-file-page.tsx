import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NoMatches } from '@/features/json/components/result/states';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { readPicture, type Picture } from '@/features/image/image';
import { openPdf, renderPdfPage } from '@/features/pdf/pdf-render';
import { findPdfRegions, flattenRedactedPdf } from '@/features/pdf/pdf-redaction';
import { NumberField } from '@/features/utilities/components/kit';
import { coverRegions, type Region } from '../file-redaction';
import { downloadFile, LocalFileInput } from './local-file-page';
import { findFaces } from '@/features/ai/face-model';
import { FindFaces } from './find-faces';
import { RegionPicker } from './region-picker';
import { ToolError } from './security-results';
import { Bar, BarSelect, Empty, Motion, Panel, SecretBox, SplitDownload } from './security-ui';
import { WorkSkeleton } from './skeletons';
import { FILE_WORKSPACE } from './layout';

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
    const renderPreview = (importButton: ReactNode, source: ReactNode) => (
        <Panel
            fill
            title="Preview"
            guide="privacy-result"
            settings={
                picture &&
                !pdf && (
                    <BarSelect
                        label="Redaction"
                        value={mode}
                        options={modes}
                        onChange={setMode}
                        guide="privacy-options"
                    />
                )
            }
            actions={
                <>
                    {importButton}
                    <SplitDownload formats={formats} disabled={!ready} />
                </>
            }
            footer={
                preview ? (
                    <span>
                        {count} marked {count === 1 ? 'region' : 'regions'}
                    </span>
                ) : undefined
            }
        >
            {source}
            {preview && (
                <Bar
                    actions={
                        <Button
                            variant="outline"
                            size="sm"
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
                    }
                >
                    {document && (
                        <NumberField
                            label="Page"
                            value={page}
                            min={1}
                            max={document.numPages}
                            onChange={(value) => {
                                if (
                                    !Number.isInteger(value) ||
                                    value < 1 ||
                                    value > document.numPages ||
                                    value === page
                                )
                                    return;
                                setSource('');
                                setPage(value);
                            }}
                        />
                    )}
                </Bar>
            )}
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
                                Open a file to mark areas to redact.
                            </Empty>
                        )
                    )}
                </Motion>
            )}
        </Panel>
    );
    return (
        <div className={FILE_WORKSPACE} data-enter-group>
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
                            {document && (
                                <form
                                    className="flex items-end gap-2"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        void lookup();
                                    }}
                                >
                                    <label className="grid min-w-0 flex-1 gap-1.5 text-sm">
                                        Find text
                                        <Input
                                            value={query}
                                            onChange={(event) => setQuery(event.target.value)}
                                            maxLength={250}
                                        />
                                    </label>
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={!query.trim() || searching}
                                    >
                                        Find
                                    </Button>
                                </form>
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
                {preview && (
                    <p className="px-4 py-3 text-sm text-slate-500">
                        Drag a rectangle over an area you want to{' '}
                        {mode === 'blur' ? 'blur' : 'cover'}.
                    </p>
                )}
            </LocalFileInput>
        </div>
    );
}
