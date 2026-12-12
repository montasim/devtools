import { Link01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { useCopy } from '@/hooks/use-copy';

import type { LegalSectionData } from '../types';

/** One numbered section: heading with a link to copy, the "In short" line, then the prose. */
export function LegalSection({ section, number }: { section: LegalSectionData; number: number }) {
    const { copy } = useCopy();
    return (
        <section
            id={section.id}
            data-reveal
            className="legal-section group scroll-mt-6 border-b border-line pb-8 last:border-b-0"
        >
            <h2 className="flex items-baseline gap-3 text-lg font-semibold text-ink">
                <span className="text-sm font-medium text-subtle tabular-nums">{`${number}.`}</span>
                {section.title}
                <button
                    type="button"
                    aria-label={`Copy the link to ${section.title}`}
                    title="Copy the link to this section"
                    onClick={() =>
                        copy(
                            `${location.origin}${location.pathname}#${section.id}`,
                            'Link to the section copied',
                        )
                    }
                    className="self-center text-subtle opacity-0 group-hover:opacity-100 hover:text-ink focus-visible:opacity-100 print:hidden"
                >
                    <HugeiconsIcon icon={Link01Icon} size={15} />
                </button>
            </h2>
            <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink">
                <b className="font-semibold">In short: </b>
                {section.summary}
            </p>
            <div className="legal mt-4">{section.body}</div>
        </section>
    );
}
