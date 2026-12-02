import type { LegalSectionData } from '../types';

/** One numbered card: heading, summary line, then the prose. Revealed as it scrolls into view. */
export function LegalSection({ section, number }: { section: LegalSectionData; number: number }) {
    return (
        <section
            id={section.id}
            data-reveal
            className="legal-section scroll-mt-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-zinc-900"
        >
            <h2 className="flex items-baseline gap-3 text-lg font-semibold text-slate-900 dark:text-white">
                <span className="text-sm font-medium text-slate-400 tabular-nums">{`${number}.`}</span>
                {section.title}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{section.summary}</p>
            <div className="legal mt-4">{section.body}</div>
        </section>
    );
}
