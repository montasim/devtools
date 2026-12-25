import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { PageNav } from '@/components/ui/page-nav';
import { Notice } from '@/components/ui/state';
import { usePdfDocument } from '@/hooks/use-pdf-document';
import { useZoom, zoomPercent } from '@/hooks/use-zoom';
import { renderWord, WORD_FRAME_CSS } from '@/lib/docx-view';
import { drawPdfPage, pdfMessage, pdfPageSize, type PdfDocument } from '@/lib/pdf-view';
import { cn } from '@/lib/utils';
import { uiZoom } from '@/lib/appearance';
import { t } from '@/lib/language';

const POINTS_TO_PIXELS = 96 / 72;
const NO_ZOOM_FIT = 75;

function useBoxWidth() {
    const [width, setWidth] = useState(0);
    const ref = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        const observer = new ResizeObserver(() => setWidth(node.clientWidth));
        observer.observe(node);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

function useZoomedWidth(base: number, box: number) {
    const zoom = useZoom();
    const percent = zoom ? zoomPercent(zoom.zoom, zoom.fit) : NO_ZOOM_FIT;
    const wanted = (base * percent) / 100;
    const fitting = !zoom || zoom.zoom === 'fit';
    return fitting && box ? Math.min(wanted, Math.max(120, box - 32)) : wanted;
}

function usePageScroll(
    scrollerRef: RefObject<HTMLElement | null>,
    pages: () => HTMLElement[],
    count: number,
    page: number,
    onPage?: (page: number) => void,
) {
    const reported = useRef(1);
    const skip = useRef(false);
    useEffect(() => {
        const box = scrollerRef.current;
        const target = pages()[page - 1];
        if (!box || !target || page === reported.current) return;
        reported.current = page;
        const before = box.scrollTop;
        box.scrollBy({
            top:
                (target.getBoundingClientRect().top - box.getBoundingClientRect().top) / uiZoom() -
                16,
        });
        if (box.scrollTop !== before) skip.current = true;
    }, [scrollerRef, pages, count, page]);
    return () => {
        const box = scrollerRef.current;
        if (!box) return;
        if (skip.current) {
            skip.current = false;
            return;
        }
        const list = pages();
        const line = box.getBoundingClientRect().top + box.clientHeight * 0.3;
        const bottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
        const index = bottom
            ? list.length - 1
            : list.findLastIndex((item) => item.getBoundingClientRect().top <= line);
        const next = Math.max(1, index + 1);
        if (next === reported.current) return;
        reported.current = next;
        onPage?.(next);
    };
}

function PageSkeleton({ width, aspect }: { width?: number; aspect: number }) {
    return (
        <div
            aria-hidden
            className="block w-full bg-white motion-safe:animate-pulse"
            style={{ aspectRatio: String(1 / aspect), width }}
        >
            <div className="grid gap-2 p-[8%]">
                {[70, 100, 85, 100, 60].map((line, index) => (
                    <i
                        key={index}
                        className="block h-2 rounded-xs bg-muted"
                        style={{ width: `${line}%` }}
                    />
                ))}
            </div>
        </div>
    );
}

function PdfCanvas({
    doc,
    number,
    width,
    aspect,
    root,
}: {
    doc: PdfDocument;
    number: number;
    width: number;
    aspect: number;
    root?: RefObject<HTMLElement | null>;
}) {
    const box = useRef<HTMLDivElement>(null);
    const holder = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    const [canvas, setCanvas] = useState<HTMLCanvasElement>();
    useEffect(() => {
        const node = box.current;
        if (!node) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                const seen = Boolean(entry?.isIntersecting);
                setVisible(seen);
                if (!seen) setCanvas(undefined);
            },
            { root: root?.current ?? null, rootMargin: '50% 0px' },
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [root]);
    useEffect(() => {
        if (!visible || width < 1) return;
        const job = drawPdfPage(doc, number, width, window.devicePixelRatio || 1);
        job.promise.then(
            (drawn) => {
                drawn.className = 'block h-auto w-full';
                setCanvas(drawn);
            },
            () => undefined,
        );
        return job.cancel;
    }, [doc, number, width, visible]);
    useEffect(() => {
        holder.current?.replaceChildren(...(canvas ? [canvas] : []));
    }, [canvas]);
    return (
        <div
            ref={box}
            role="img"
            aria-label={t('Page {{a}}', { a: number })}
            data-page={number}
            data-rendered={canvas ? 'true' : undefined}
            className="relative bg-white shadow-[0_2px_10px_rgb(0_0_0/0.15)]"
            style={{ width }}
        >
            <div ref={holder} />
            {canvas ? null : <PageSkeleton aspect={aspect} />}
        </div>
    );
}

function PageOverlay({
    base,
    width,
    children,
}: {
    base: number;
    width: number;
    children: ReactNode;
}) {
    return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
                className="flex h-full origin-top-left flex-col justify-between gap-2 p-[30px] text-[11.5px] text-[#1e293b]"
                style={{
                    width: base,
                    height: `${100 * (base / width)}%`,
                    scale: String(width / base),
                }}
            >
                {children}
            </div>
        </div>
    );
}

function PreviewError({
    title,
    detail,
    surface = 'canvas',
}: {
    title: string;
    detail: string;
    surface?: 'canvas' | 'card';
}) {
    return (
        <div
            className={cn(
                'flex flex-1 items-start justify-center p-4',
                surface === 'card' ? 'bg-card' : 'bg-canvas',
            )}
        >
            <Notice tone="error" title={title} detail={detail} />
        </div>
    );
}

function PreviewScroll({
    scrollerRef,
    measure,
    onScroll,
    nav,
    short,
    surface = 'canvas',
    children,
}: {
    short?: boolean;
    surface?: 'canvas' | 'card';
    nav?: { page: number; total: number; onPage: (page: number) => void };
    scrollerRef: RefObject<HTMLDivElement | null>;
    measure: (node: HTMLElement | null) => void;
    onScroll: () => void;
    children: ReactNode;
}) {
    const attach = useCallback(
        (node: HTMLDivElement | null) => {
            scrollerRef.current = node;
            return measure(node);
        },
        [scrollerRef, measure],
    );
    return (
        <div className={cn('relative flex min-h-0 min-w-0 flex-1', short && 'h-[440px] flex-none')}>
            <div
                ref={attach}
                data-slot="document-preview"
                onScroll={onScroll}
                className={cn(
                    'relative min-h-0 min-w-0 flex-1 overflow-auto',
                    surface === 'card' ? 'bg-card' : 'bg-canvas',
                    short && 'absolute inset-0',
                )}
            >
                <div className="flex min-w-max flex-col items-center gap-4 p-4 pb-16">
                    {children}
                </div>
            </div>
            {nav && nav.total > 1 ? (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-border bg-card p-0.5 shadow-md">
                    <PageNav {...nav} />
                </div>
            ) : null}
        </div>
    );
}

function usePageAspect(doc: PdfDocument | undefined) {
    const [size, setSize] = useState<{ doc: PdfDocument; width: number; height: number }>();
    useEffect(() => {
        if (!doc) return;
        let current = true;
        void doc.getPage(1).then((first) => {
            const viewport = first.getViewport({ scale: 1 });
            if (current) setSize({ doc, width: viewport.width, height: viewport.height });
        });
        return () => {
            current = false;
        };
    }, [doc]);
    return size && size.doc === doc ? size : { width: 595, height: 842 };
}

function PdfPages({
    file,
    page: given,
    onPage: report,
    overlay,
    layer,
    only,
    short,
    surface = 'canvas',
}: {
    short?: boolean;
    file: Blob | undefined;
    page?: number;
    onPage?: (page: number) => void;
    overlay?: (page: number) => ReactNode;
    layer?: (page: number) => ReactNode;
    only?: number;
    surface?: 'canvas' | 'card';
}) {
    const [own, setOwn] = useState(1);
    const page = given ?? own;
    const onPage = report ?? setOwn;
    const opened = usePdfDocument(file);
    const doc = opened?.doc;
    const size = usePageAspect(doc);
    const scrollerRef = useRef<HTMLDivElement | null>(null);
    const [measure, box] = useBoxWidth();
    const base = size.width * POINTS_TO_PIXELS;
    const width = useZoomedWidth(base, box);
    const pages = useCallback(
        () => [...(scrollerRef.current?.querySelectorAll<HTMLElement>('[data-page]') ?? [])],
        [],
    );
    const count = doc?.numPages ?? 0;
    const onScroll = usePageScroll(scrollerRef, pages, count, page, onPage);
    if (opened?.error) return <PreviewError {...pdfMessage(opened.error)} surface={surface} />;
    const numbers = only ? [only] : Array.from({ length: count }, (_, index) => index + 1);
    return (
        <PreviewScroll
            scrollerRef={scrollerRef}
            measure={measure}
            onScroll={onScroll}
            nav={only ? undefined : { page, total: count, onPage }}
            short={short}
            surface={surface}
        >
            {doc ? (
                numbers.map((number) => (
                    <div key={number} className="relative">
                        <PdfCanvas
                            doc={doc}
                            number={number}
                            width={width}
                            aspect={size.height / size.width}
                            root={scrollerRef}
                        />
                        {layer ? <div className="absolute inset-0">{layer(number)}</div> : null}
                        {overlay ? (
                            <PageOverlay base={base} width={width}>
                                {overlay(number)}
                            </PageOverlay>
                        ) : null}
                    </div>
                ))
            ) : (
                <PageSkeleton width={width} aspect={size.height / size.width} />
            )}
        </PreviewScroll>
    );
}

function PdfThumb({ file, number }: { file: Blob | undefined; number: number }) {
    const doc = usePdfDocument(file)?.doc;
    const size = usePageAspect(doc);
    const [measure, box] = useBoxWidth();
    const aspect = size.height / size.width;
    return (
        <div ref={measure} className="w-full">
            {doc && number <= doc.numPages && box ? (
                <PdfCanvas doc={doc} number={number} width={box} aspect={aspect} />
            ) : (
                <PageSkeleton aspect={aspect} />
            )}
        </div>
    );
}

function PdfLayers({
    files,
    page,
    mode,
    opacity = 50,
    surface = 'canvas',
}: {
    files: [Blob, Blob];
    page: number;
    mode: 'overlay' | 'difference';
    opacity?: number;
    surface?: 'canvas' | 'card';
}) {
    const first = usePdfDocument(files[0])?.doc;
    const second = usePdfDocument(files[1])?.doc;
    const size = usePageAspect(first);
    const [measure, box] = useBoxWidth();
    const width = useZoomedWidth(size.width * POINTS_TO_PIXELS, box);
    const aspect = size.height / size.width;
    const layer = (doc: PdfDocument | undefined) =>
        doc && page <= doc.numPages ? (
            <PdfCanvas doc={doc} number={page} width={width} aspect={aspect} />
        ) : (
            <div className="bg-white" style={{ width, aspectRatio: String(1 / aspect) }} />
        );
    return (
        <div
            ref={measure}
            className={cn(
                'flex min-h-0 flex-1 justify-center overflow-auto p-5',
                surface === 'card' ? 'bg-card' : 'bg-canvas',
            )}
        >
            <div className="isolate grid h-max *:col-start-1 *:row-start-1">
                {layer(first)}
                <div
                    className={cn(mode === 'difference' && 'mix-blend-difference')}
                    style={{
                        opacity: mode === 'overlay' ? Math.min(1, Math.max(0, opacity / 100)) : 1,
                    }}
                >
                    {layer(second)}
                </div>
            </div>
        </div>
    );
}

type WordState = { file: Blob; count?: number; width?: number; error?: boolean };

function WordPages({
    file,
    page: given,
    onPage: report,
    onCount,
}: {
    file: Blob;
    page?: number;
    onPage?: (page: number) => void;
    onCount?: (count: number) => void;
}) {
    const [own, setOwn] = useState(1);
    const page = given ?? own;
    const onPage = report ?? setOwn;
    const host = useRef<HTMLDivElement>(null);
    const scrollerRef = useRef<HTMLDivElement | null>(null);
    const [measure, box] = useBoxWidth();
    const [state, setState] = useState<WordState>();
    const count = useRef(onCount);
    useEffect(() => {
        count.current = onCount;
    });
    useEffect(() => {
        const node = host.current;
        if (!node) return;
        const shadow = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
        const style = document.createElement('style');
        style.textContent = WORD_FRAME_CSS;
        const styles = document.createElement('div');
        const body = document.createElement('div');
        shadow.replaceChildren(style, styles, body);
        let current = true;
        renderWord(file, body, styles).then(
            (sections) => {
                if (!current) return;
                setState({ file, count: sections.length, width: sections[0]?.offsetWidth });
                count.current?.(sections.length);
            },
            () => current && setState({ file, error: true }),
        );
        return () => {
            current = false;
        };
    }, [file]);
    const shown = state?.file === file ? state : undefined;
    const natural = shown?.width ?? 816;
    const width = useZoomedWidth(natural, box);
    useEffect(() => {
        const wrapper = host.current?.shadowRoot?.querySelector<HTMLElement>('.docx-wrapper');
        if (wrapper) wrapper.style.zoom = String(width / natural);
    }, [width, natural, shown]);
    const pages = useCallback(
        () => [...(host.current?.shadowRoot?.querySelectorAll<HTMLElement>('section.docx') ?? [])],
        [],
    );
    const onScroll = usePageScroll(scrollerRef, pages, shown?.count ?? 0, page, onPage);
    if (shown?.error)
        return (
            <PreviewError
                title="This Word file can’t be opened"
                detail="It may be damaged, or it’s an older .doc file. Save it as .docx and open the new copy."
            />
        );
    return (
        <PreviewScroll
            scrollerRef={scrollerRef}
            measure={measure}
            onScroll={onScroll}
            nav={{ page, total: shown?.count ?? 0, onPage }}
        >
            <div
                ref={host}
                data-slot="word-pages"
                className={cn(!shown && 'h-0 overflow-hidden')}
            />
            {shown ? null : <PageSkeleton width={width} aspect={1.294} />}
        </PreviewScroll>
    );
}

function PdfSlides({
    file,
    page,
    total,
    onPage,
    onClose,
}: {
    file: Blob;
    page: number;
    total: number;
    onPage: (page: number) => void;
    onClose: () => void;
}) {
    const doc = usePdfDocument(file)?.doc;
    const stage = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    const [room, setRoom] = useState({ width: 0, height: 0 });
    const [slide, setSlide] = useState<{ page: number; width: number; height: number }>();
    useEffect(() => {
        close.current = onClose;
    });
    useEffect(() => {
        const node = stage.current;
        if (!node) return;
        node.focus();
        const measure = () => setRoom({ width: node.clientWidth, height: node.clientHeight });
        const watcher = new ResizeObserver(measure);
        watcher.observe(node);
        let full = false;
        const changed = () => {
            if (document.fullscreenElement) full = true;
            else if (full) close.current();
        };
        document.addEventListener('fullscreenchange', changed);
        void node.requestFullscreen?.().catch(() => undefined);
        return () => {
            watcher.disconnect();
            document.removeEventListener('fullscreenchange', changed);
            if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
        };
    }, []);
    useEffect(() => {
        if (!doc) return;
        let current = true;
        void pdfPageSize(doc, page).then((size) => current && setSlide({ page, ...size }));
        return () => {
            current = false;
        };
    }, [doc, page]);
    const go = (to: number) => onPage(Math.min(total, Math.max(1, to)));
    const keys: Record<string, () => void> = {
        ArrowRight: () => go(page + 1),
        ArrowDown: () => go(page + 1),
        PageDown: () => go(page + 1),
        ' ': () => go(page + 1),
        ArrowLeft: () => go(page - 1),
        ArrowUp: () => go(page - 1),
        PageUp: () => go(page - 1),
        Home: () => go(1),
        End: () => go(total),
        Escape: onClose,
    };
    const scale = slide ? Math.min(room.width / slide.width, room.height / slide.height) : 0;
    return (
        <div
            ref={stage}
            role="dialog"
            aria-label={t('Slide {{a}} of {{b}}', { a: page, b: total })}
            tabIndex={-1}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black outline-none"
            onKeyDown={(event) => {
                const run = keys[event.key];
                if (!run) return;
                event.preventDefault();
                event.stopPropagation();
                run();
            }}
            onClick={() => go(page + 1)}
        >
            {doc && slide && scale ? (
                <PdfCanvas
                    key={page}
                    doc={doc}
                    number={page}
                    width={Math.floor(slide.width * scale)}
                    aspect={slide.height / slide.width}
                />
            ) : null}
            <div
                className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-border bg-card p-0.5 opacity-0 shadow-md transition-opacity focus-within:opacity-100 hover:opacity-100"
                onClick={(event) => event.stopPropagation()}
            >
                <PageNav page={page} total={total} onPage={onPage} />
                <Button size="sm" variant="ghost" onClick={onClose}>
                    {t('Stop')}
                </Button>
            </div>
        </div>
    );
}

export { PdfLayers, PdfPages, PdfSlides, PdfThumb, WordPages };
