import { Calendar03Icon, Clock01Icon, ListViewIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type CSSProperties, useRef } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';

import { useReadingTime } from '../hooks/use-reading-time';
import { useReveal } from '../hooks/use-reveal';
import { useScrollSpy, useSectionJump } from '../hooks/use-scroll-spy';
import type { LegalDocument } from '../types';
import { LegalSection } from './legal-section';
import { LegalToc } from './legal-toc';

const enterVar = (name: '--i' | '--g', value: number) => ({ [name]: value }) as CSSProperties;

function LegalHeading({ doc, readMinutes }: { doc: LegalDocument; readMinutes: number | null }) {
    return (
        <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto max-w-6xl px-4 pt-8 pb-6 sm:px-6">
                <div className="flex items-start gap-4">
                    <span
                        data-enter
                        style={enterVar('--i', 0)}
                        className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/30"
                    >
                        <HugeiconsIcon icon={doc.icon} size={24} />
                    </span>
                    <div data-enter-group style={enterVar('--g', 1)}>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                            {doc.title}
                        </h1>
                        <p className="mt-1 text-slate-600 dark:text-slate-300">{doc.description}</p>
                        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                                <HugeiconsIcon icon={Calendar03Icon} size={12} />
                                Last updated {doc.lastUpdated}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <HugeiconsIcon icon={Clock01Icon} size={12} />
                                <span data-read>{readMinutes}</span> min read
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <HugeiconsIcon icon={ListViewIcon} size={12} />
                                {doc.sections.length} sections
                            </span>
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}

/**
 * Shared layout for Privacy, Terms, Cookies and Disclaimer: heading block, "On this page" (sticky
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
        <main id="main" ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
            <LegalHeading doc={doc} readMinutes={readMinutes} />

            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)]">
                <LegalToc sections={doc.sections} activeId={activeId} onJump={onJump} />
                <div
                    id="content"
                    ref={(el) => {
                        contentRef.current = el;
                        measureReading(el);
                    }}
                    className="min-w-0 space-y-4"
                >
                    {doc.sections.map((s, i) => (
                        <LegalSection key={s.id} section={s} number={i + 1} />
                    ))}
                </div>
            </div>

            <SiteFooter />
        </main>
    );
}
