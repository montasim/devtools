import { CAPPED_WIDTH } from '@/components/layout/page-width';
import { Calendar03Icon, Clock01Icon, ListViewIcon, PrinterIcon } from '@hugeicons/core-free-icons';

import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { PageHero } from '@/features/api/components/page-art';

import { useReadingTime } from '../hooks/use-reading-time';
import { useReveal } from '../hooks/use-reveal';
import { useScrollSpy, useSectionJump } from '../hooks/use-scroll-spy';
import type { LegalDocument } from '../types';
import { LegalSection } from './legal-section';
import { LegalToc } from './legal-toc';

function ReadingProgress({
    mainRef,
    contentRef,
}: {
    mainRef: RefObject<HTMLElement | null>;
    contentRef: RefObject<HTMLDivElement | null>;
}) {
    const [reading, setReading] = useState<{ target: HTMLElement; percent: number }>();

    useEffect(() => {
        const main = mainRef.current;
        const content = contentRef.current;
        const target = document.querySelector<HTMLElement>('[data-reading-progress]');
        if (!main || !content || !target) return;

        const update = () => {
            const viewportBottom = main.getBoundingClientRect().top + main.clientHeight;
            const remaining = content.getBoundingClientRect().bottom - viewportBottom;
            const distanceToEnd = main.scrollTop + remaining;
            const progress =
                remaining <= 1
                    ? 100
                    : Math.floor((100 * Math.max(0, main.scrollTop)) / distanceToEnd);
            setReading((previous) =>
                previous?.target === target && previous.percent === progress
                    ? previous
                    : { target, percent: progress },
            );
        };
        const observer = new ResizeObserver(update);
        observer.observe(main);
        observer.observe(content);
        if (content.parentElement) observer.observe(content.parentElement);
        main.addEventListener('scroll', update, { passive: true });
        return () => {
            main.removeEventListener('scroll', update);
            observer.disconnect();
        };
    }, [mainRef, contentRef]);

    if (!reading) return null;

    return createPortal(
        <div
            role="progressbar"
            aria-label="Reading progress"
            aria-valuenow={reading.percent}
            className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-(--logo)"
            style={{ transform: `scaleX(${reading.percent / 100})` }}
        />,
        reading.target,
    );
}

function LegalHeading({ doc, readMinutes }: { doc: LegalDocument; readMinutes: number | null }) {
    return (
        <PageHero
            title={doc.title}
            lede={doc.description}
            ledeClassName="text-[13px] leading-5"
            className="mb-0"
            eyebrow={
                <Button
                    size="sm"
                    onClick={() => window.print()}
                    className="float-right print:hidden"
                >
                    <HugeiconsIcon icon={PrinterIcon} />
                    Print or save as PDF
                </Button>
            }
            details={
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                        <HugeiconsIcon icon={Calendar03Icon} size={12} />
                        Last updated {doc.lastUpdated}
                    </span>
                    {readMinutes !== null && (
                        <span className="inline-flex items-center gap-1">
                            <HugeiconsIcon icon={Clock01Icon} size={12} />
                            {readMinutes} min read
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                        <HugeiconsIcon icon={ListViewIcon} size={12} />
                        {doc.sections.length} sections
                    </span>
                    {doc.changes && (
                        <details className="group basis-full print:hidden">
                            <summary className="w-fit cursor-pointer font-medium text-brand-ink hover:underline">
                                What changed on {doc.lastUpdated}
                            </summary>
                            <ul className="mt-1.5 grid list-disc gap-1 pl-4 text-[12px] text-ink">
                                {doc.changes.map((c) => (
                                    <li key={c}>{c}</li>
                                ))}
                            </ul>
                        </details>
                    )}
                </div>
            }
        />
    );
}

/**
 * Shared layout for Privacy and Terms: heading block, "On this page" (sticky
 * on wide screens, a dropdown on small ones) with scroll-spy, the numbered sections, then the footer.
 * Only this area scrolls, so the scrollbar starts below the header.
 */
export function LegalPage({ doc }: { doc: LegalDocument }) {
    const mainRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const { minutes: readMinutes, measure: measureReading } = useReadingTime();
    const activeId = useScrollSpy(mainRef, contentRef, doc.sections[0]?.id ?? '');
    const onJump = useSectionJump(mainRef);
    useReveal(mainRef);

    return (
        <main id="main" ref={mainRef} className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <ReadingProgress mainRef={mainRef} contentRef={contentRef} />
            <div className={CAPPED_WIDTH}>
                <LegalHeading doc={doc} readMinutes={readMinutes} />
                {doc.glance && (
                    <section
                        aria-label="At a glance"
                        className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                    >
                        {doc.glance.map((point) => (
                            <a
                                key={point.section}
                                href={`#${point.section}`}
                                onClick={(e) => onJump(e, point.section)}
                                className="grid gap-1 rounded-xl border border-line bg-surface p-3.5 hover:border-line-strong"
                            >
                                <b className="text-sm font-semibold text-ink">{point.title}</b>
                                <span className="text-[13px] text-subtle">{point.text}</span>
                            </a>
                        ))}
                    </section>
                )}
                <div className="grid grid-cols-1 gap-8 py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <LegalToc
                        kind={doc.kind}
                        sections={doc.sections}
                        activeId={activeId}
                        onJump={onJump}
                    />
                    <div
                        id="content"
                        ref={(el) => {
                            contentRef.current = el;
                            measureReading(el);
                        }}
                        className="min-w-0 space-y-8"
                    >
                        {doc.sections.map((s, i) => (
                            <LegalSection key={s.id} section={s} number={i + 1} />
                        ))}
                    </div>
                </div>
            </div>
        </main>
    );
}
