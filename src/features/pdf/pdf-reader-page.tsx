import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useImageUrl } from '@/features/image/image-viewer';
import { NoMatches } from '@/features/json/components/result/states';
import { downloadFile } from '@/features/security/components/local-file-page';
import { RegionPicker } from '@/features/security/components/region-picker';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Motion,
    SecretBox,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import type { Region } from '@/features/security/file-redaction';
import { NumberField } from '@/features/utilities/components/kit';
import { useFullScreen } from '@/hooks/use-full-screen';

import { PDF_MAX_BYTES } from './limits';
import { captureRegion, renderComparison, scorePages, type PdfCompareMode } from './pdf-reading';
import { openPdf, renderPdfPage } from './pdf-render';
import { PdfWorkspace } from './pdf-source-panel';
import { textFile } from './pdf-workflow-io';
import { pdfWorkflowSlug, type PdfWorkflowTask } from './pdf-workflows';

type Open = { files: File[]; password: string; id: string };
type Picture = { main: Blob; second?: Blob; percentage?: number };
const modes = (['Side by side', 'Overlay', 'Blink', 'Difference'] as const).map((value) => ({
    value,
    label: value,
}));

export function PdfReaderPage({ task }: { task: PdfWorkflowTask }) {
    const slug = pdfWorkflowSlug(task);
    const compare = slug === 'compare';
    const screen = slug === 'screenshot';
    const [files, setFiles] = useState<File[]>([]);
    const [password, setPassword] = useState('');
    const [request, setRequest] = useState<Open>();
    const [loaded, setLoaded] = useState<{
        request: Open;
        docs?: PDFDocumentProxy[];
        error?: string;
    }>();
    const [index, setIndex] = useState(0);
    const [zoom, setZoom] = useState('Fit');
    const [mode, setMode] = useState<PdfCompareMode>('Side by side');
    const [opacity, setOpacity] = useState(50);
    const { full, toggle: togglePresentation, exit: exitPresentation } = useFullScreen();
    const [blink, setBlink] = useState(false);
    const [query, setQuery] = useState('');
    const [search, setSearch] = useState<{ pages: number[]; term: string }>();
    const [scores, setScores] = useState<number[]>();
    const [running, setRunning] = useState('');
    const [error, setError] = useState('');
    const [region, setRegion] = useState<Region>();
    const [dpi, setDpi] = useState(144);
    const [captured, setCaptured] = useState<File>();
    const [image, setImage] = useState<{
        key: string;
        main?: File;
        second?: File;
        score?: number;
        error?: string;
    }>();
    const work = useRef<AbortController>(null);
    const docs = loaded?.request === request ? loaded?.docs : undefined;
    const total = docs ? Math.max(...docs.map((doc) => doc.numPages)) : 0;
    const page = Math.max(0, Math.min(index, total - 1));

    useEffect(() => {
        if (!request) return;
        let active = true;
        const opened: PDFDocumentProxy[] = [];
        void (async () => {
            try {
                for (const file of request.files) {
                    const doc = await openPdf(
                        new Uint8Array(await file.arrayBuffer()),
                        request.password || undefined,
                    );
                    if (!active) {
                        await doc.loadingTask.destroy();
                        return;
                    }
                    opened.push(doc);
                }
                if (active) setLoaded({ request, docs: [...opened] });
            } catch (cause) {
                if (active) setLoaded({ request, error: (cause as Error).message });
            }
        })();
        return () => {
            active = false;
            void Promise.allSettled(opened.map((doc) => doc.loadingTask.destroy()));
        };
    }, [request]);
    useEffect(() => () => work.current?.abort(), []);
    const key = request && docs ? request.id + '-' + page + '-' + mode + '-' + opacity : '';
    useEffect(() => {
        if (!docs || !key) return;
        let active = true;
        const render = async (): Promise<Picture> =>
            compare
                ? renderComparison(docs, page, mode, opacity)
                : { main: await renderPdfPage(docs[0], page, 'png', 118, 1450) };
        void render().then(
            (result) => {
                if (active)
                    setImage({
                        key,
                        main: new File([result.main], 'preview.png', { type: 'image/png' }),
                        second: result.second
                            ? new File([result.second], 'other.png', { type: 'image/png' })
                            : undefined,
                        score: result.percentage,
                    });
            },
            (cause: Error) => {
                if (active) setImage({ key, error: cause.message });
            },
        );
        return () => {
            active = false;
        };
    }, [docs, key, page, compare, mode, opacity]);
    useEffect(() => {
        if (mode !== 'Blink') return;
        const interval = window.setInterval(() => setBlink((value) => !value), 650);
        return () => window.clearInterval(interval);
    }, [mode]);
    const shown = image?.key === key ? image : undefined;
    const firstUrl = useImageUrl(shown?.main);
    const otherUrl = useImageUrl(shown?.second);
    const url = mode === 'Blink' && blink ? otherUrl || firstUrl : firstUrl;
    function reset() {
        work.current?.abort();
        setRequest(undefined);
        setSearch(undefined);
        setScores(undefined);
        setRunning('');
        setRegion(undefined);
        setCaptured(undefined);
        setError('');
        exitPresentation();
    }
    function pick(incoming: File[]) {
        if (!incoming.length) return;
        const selected = compare ? [...files, ...incoming].slice(0, 2) : incoming.slice(0, 1);
        if (selected.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES) {
            setError('Choose PDF files totaling 100 MB or less.');
            return;
        }
        reset();
        setFiles(selected);
    }
    function goto(next: number) {
        setIndex(Math.max(0, Math.min(total - 1, next)));
        setCaptured(undefined);
        setRegion(undefined);
    }
    function run(label: string, fn: (signal: AbortSignal) => Promise<void>) {
        const action = new AbortController();
        work.current?.abort();
        work.current = action;
        setError('');
        setRunning(label);
        void fn(action.signal)
            .catch((cause: Error) => {
                if (!action.signal.aborted) setError(cause.message);
            })
            .finally(() => {
                if (!action.signal.aborted) setRunning('');
            });
    }
    function find() {
        if (!docs || !query.trim()) return;
        const term = query.trim();
        run('Searching PDF text', async (signal) => {
            if (total > 250) throw new Error('Search PDFs with up to 250 pages.');
            const matches = [];
            for (let i = 0; i < total; i++) {
                signal.throwIfAborted();
                const source = await docs[0].getPage(i + 1);
                const items = (await source.getTextContent()).items;
                const text = items
                    .flatMap((item) => ('str' in item ? [item.str + (item.hasEOL ? ' ' : '')] : []))
                    .join('')
                    .toLocaleLowerCase();
                if (text.includes(term.toLocaleLowerCase())) matches.push(i);
            }
            if (!signal.aborted) {
                setSearch({ pages: matches, term });
                if (matches.length) goto(matches[0]);
            }
        });
    }
    const formats = captured
        ? [downloadFile(captured)]
        : scores
          ? [
                downloadFile(
                    textFile(
                        'Page,Changed pixels (%)\n' +
                            scores.map((score, i) => i + 1 + ',' + score.toFixed(2)).join('\n'),
                        'pdf-comparison.csv',
                        'text/csv',
                    ),
                ),
            ]
          : [];
    const isOpening = request && loaded?.request !== request;
    const ready = files.length === (compare ? 2 : 1);
    const openButton = (
        <Button
            variant="primary"
            className="btn-accent"
            size="sm"
            disabled={Boolean(isOpening)}
            onClick={() => {
                reset();
                setIndex(0);
                setRequest({ files, password, id: crypto.randomUUID() });
            }}
        >
            Open {compare ? 'PDFs' : 'PDF'}
        </Button>
    );
    return (
        <PdfWorkspace
            task={task}
            files={files}
            pick={pick}
            remove={(i) => {
                reset();
                setFiles(files.filter((_, index) => index !== i));
            }}
            needsUpload={files.length < (compare ? 2 : 1)}
            compactSource={!docs && !isOpening}
            title={compare ? 'Comparison' : 'Page preview'}
            fullScreen={full}
            settings={
                <>
                    {ready && !full && (
                        <div data-guide="pdf-settings" className="max-w-full">
                            <SecretBox
                                label="PDF password"
                                className="w-48 max-w-full"
                                value={password}
                                placeholder="PDF password (optional)"
                                onChange={(value) => {
                                    reset();
                                    setPassword(value);
                                }}
                            />
                        </div>
                    )}
                    {docs && (
                        <>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={!page}
                                onClick={() => goto(page - 1)}
                            >
                                Previous
                            </Button>
                            <NumberField
                                label={'Page of ' + total}
                                min={1}
                                max={total}
                                value={page + 1}
                                onChange={(value) => goto(Math.floor(value || 1) - 1)}
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={page + 1 === total}
                                onClick={() => goto(page + 1)}
                            >
                                Next
                            </Button>
                            {compare ? (
                                <>
                                    <BarSelect
                                        label="Comparison view"
                                        options={modes}
                                        value={mode}
                                        onChange={setMode}
                                    />
                                    {mode === 'Overlay' && (
                                        <label className="flex items-center gap-2 text-xs">
                                            Opacity (%)
                                            <input
                                                type="range"
                                                min={0}
                                                max={100}
                                                value={opacity}
                                                onChange={(e) => setOpacity(e.target.valueAsNumber)}
                                            />
                                        </label>
                                    )}
                                </>
                            ) : !screen ? (
                                <BarSelect
                                    label="Zoom"
                                    options={['Fit', '100%', '150%', '200%'].map((value) => ({
                                        value,
                                        label: value,
                                    }))}
                                    value={zoom}
                                    onChange={setZoom}
                                />
                            ) : null}
                            {screen && (
                                <>
                                    <NumberField
                                        label="Capture DPI"
                                        min={72}
                                        max={600}
                                        value={dpi}
                                        onChange={(value) =>
                                            setDpi(Math.min(600, Math.max(72, value || 72)))
                                        }
                                    />
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={Boolean(running)}
                                        onClick={() =>
                                            run('Capturing page region', async (signal) => {
                                                const result = await captureRegion(
                                                    docs[0],
                                                    page,
                                                    region ?? { x: 0, y: 0, width: 1, height: 1 },
                                                    dpi,
                                                );
                                                if (!signal.aborted) setCaptured(result);
                                            })
                                        }
                                    >
                                        Capture {region ? 'area' : 'page'}
                                    </Button>
                                </>
                            )}
                        </>
                    )}
                </>
            }
            actions={
                <>
                    {ready && !docs && !isOpening && openButton}
                    {!!formats.length && <SplitDownload formats={formats} />}
                    {docs && (
                        <Button variant="outline" size="sm" onClick={togglePresentation}>
                            {slug === 'presentation'
                                ? full
                                    ? 'Exit presentation'
                                    : 'Present'
                                : full
                                  ? 'Exit full screen'
                                  : 'Full screen'}
                        </Button>
                    )}
                </>
            }
            options={
                <>
                    {docs && !compare && !screen && (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                find();
                            }}
                        >
                            <Bar
                                actions={
                                    <Button
                                        type="submit"
                                        size="sm"
                                        variant="outline"
                                        disabled={!query.trim() || Boolean(running)}
                                    >
                                        Find
                                    </Button>
                                }
                            >
                                <Input
                                    value={query}
                                    onChange={(event) => {
                                        setQuery(event.target.value);
                                        setSearch(undefined);
                                    }}
                                    aria-label="Find text"
                                    placeholder="Find text in PDF"
                                />
                            </Bar>
                        </form>
                    )}
                    {search &&
                        (search.pages.length ? (
                            <ul className="sec-cascade max-h-40 overflow-y-auto p-3">
                                {search.pages.map((index) => (
                                    <li key={index}>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => goto(index)}
                                        >
                                            Page {index + 1}
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <NoMatches title="No pages match">
                                Try a different phrase. Scanned text may require OCR.
                            </NoMatches>
                        ))}
                    {error && <ToolError message={error} />}
                    {compare && docs && (
                        <div className="p-4">
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={Boolean(running)}
                                onClick={() =>
                                    run('Scoring pages', async (signal) => {
                                        const data = await scorePages(docs, signal);
                                        if (!signal.aborted) setScores(data);
                                    })
                                }
                            >
                                Score all pages
                            </Button>
                            {scores && (
                                <ul className="sec-cascade mt-2 max-h-40 overflow-y-auto">
                                    {scores.map((score, i) => (
                                        <li key={i}>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => goto(i)}
                                            >
                                                Page {i + 1} · {score.toFixed(1)}% changed
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                    {running && <WorkSkeleton kind="files" label={running} />}
                </>
            }
        >
            {isOpening ? (
                <WorkSkeleton kind="report" label="Opening PDF" />
            ) : !docs ? (
                <>
                    {loaded?.request === request && loaded?.error && (
                        <ToolError message={loaded.error} />
                    )}
                </>
            ) : (
                <>
                    {shown?.error ? (
                        <ToolError message={shown.error} />
                    ) : !url ? (
                        <WorkSkeleton kind="image" label="Rendering PDF page" />
                    ) : (
                        <Motion motionKey={key} className="flex min-h-0 flex-1 flex-col">
                            {shown?.score !== undefined && (
                                <p className="px-4 py-2 text-xs text-slate-500">
                                    {shown.score.toFixed(1)}% of preview pixels changed
                                </p>
                            )}
                            <div
                                tabIndex={0}
                                aria-label="PDF pages, use arrow keys to move between pages"
                                className="min-h-0 flex-1 overflow-auto p-4"
                                onKeyDown={(event) => {
                                    if (
                                        ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(
                                            event.key,
                                        )
                                    ) {
                                        event.preventDefault();
                                        goto(
                                            page +
                                                (['ArrowLeft', 'PageUp'].includes(event.key)
                                                    ? -1
                                                    : 1),
                                        );
                                    }
                                }}
                            >
                                {screen ? (
                                    <div className="grid justify-items-center">
                                        <RegionPicker
                                            source={url}
                                            regions={region ? [region] : []}
                                            add={(value) => {
                                                setRegion(value);
                                                setCaptured(undefined);
                                            }}
                                            outline
                                            alt="PDF page for choosing a screenshot area"
                                        />
                                    </div>
                                ) : (
                                    <img
                                        src={url}
                                        alt={'Page ' + (page + 1)}
                                        className={
                                            'mx-auto shadow-soft ' +
                                            (zoom === 'Fit'
                                                ? full
                                                    ? 'max-h-[80vh] max-w-full object-contain'
                                                    : 'max-h-[62vh] max-w-full object-contain'
                                                : 'max-w-none')
                                        }
                                        style={zoom === 'Fit' ? undefined : { width: zoom }}
                                    />
                                )}
                            </div>
                        </Motion>
                    )}
                </>
            )}
        </PdfWorkspace>
    );
}
