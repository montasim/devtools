import { useEffect, useRef, useState } from 'react';

import type { Sheet } from '@/lib/resume/build';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

function ResumeSheets({
    sheet,
    onPages,
    onProblem,
}: {
    sheet: Sheet;
    onPages: (pages: number) => void;
    onProblem: (problem: string) => void;
}) {
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [loaded, setLoaded] = useState(false);
    const [html, setHtml] = useState<string>();
    const [height, setHeight] = useState(sheet.size.height);
    const [scale, setScale] = useState(1);
    const { width } = sheet.size;
    const tell = useRef({ onPages, onProblem });
    useEffect(() => {
        tell.current = { onPages, onProblem };
    });
    useEffect(() => {
        let isCurrent = true;
        void import('@/lib/resume/layout').then(async ({ drawResume, FRAME_HTML }) => {
            if (!isCurrent) return;
            setHtml(FRAME_HTML);
            const doc = frame.current?.contentDocument;
            if (!loaded || !doc) return;
            try {
                const drawn = await drawResume(doc, sheet, () => isCurrent);
                if (!drawn) return;
                setHeight(doc.body.offsetHeight);
                tell.current.onPages(drawn.pages.length);
            } catch {
                if (isCurrent)
                    tell.current.onProblem('A font didn’t load. Check the connection and reload.');
            }
        });
        return () => {
            isCurrent = false;
        };
    }, [sheet, loaded]);
    useEffect(() => {
        const element = box.current;
        if (!element) return;
        const fit = () => setScale(Math.min(1, element.clientWidth / width) || 1);
        const observer = new ResizeObserver(fit);
        observer.observe(element);
        fit();
        return () => observer.disconnect();
    }, [width]);
    return (
        <div
            ref={box}
            data-slot="resume-sheets"
            className="w-full motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0"
            style={{ maxWidth: width, height: height * scale }}
        >
            {html ? (
                <iframe
                    ref={frame}
                    title={t('Resume preview')}
                    sandbox="allow-same-origin"
                    tabIndex={-1}
                    srcDoc={html}
                    onLoad={() => setLoaded(true)}
                    className="origin-top-left border-0 [color-scheme:light]"
                    style={{ width, height, transform: `scale(${scale})` }}
                />
            ) : null}
        </div>
    );
}

function ResumeTile({
    name,
    detail,
    image,
    selected,
    order,
    onClick,
}: {
    name: string;
    detail: string;
    image: string;
    selected: boolean;
    order: number;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={onClick}
            style={{ animationDelay: `${Math.min(order, 12) * 35}ms` }}
            className={cn(
                'grid w-full min-w-0 cursor-pointer overflow-hidden rounded-lg border border-border bg-card text-start hover:border-border-strong hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:transition-[translate,box-shadow,border-color] motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-2 motion-safe:hover:-translate-y-0.5',
                selected && 'border-primary hover:border-primary',
            )}
        >
            <span className="block bg-canvas p-3">
                <img
                    src={image}
                    alt=""
                    loading="lazy"
                    width={476}
                    height={560}
                    className="block h-auto w-full bg-white shadow-sm"
                />
            </span>
            <span
                className={cn(
                    'grid content-start gap-0.5 border-t border-border px-3 py-2 text-xs',
                    selected && 'bg-primary-soft',
                )}
            >
                <b className="truncate font-semibold text-foreground">{t(name)}</b>
                <span className="text-muted-foreground">{t(detail)}</span>
            </span>
        </button>
    );
}

export { ResumeSheets, ResumeTile };
