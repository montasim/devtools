import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

type Children = { children: ReactNode };

function ToolPageScroll({ children }: Children) {
    return (
        <div
            data-slot="tool-page-scroll"
            className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
        >
            {children}
        </div>
    );
}

function ToolPageFill({ children }: Children) {
    return <div className="flex h-full min-h-[560px] flex-none flex-col">{children}</div>;
}

function AboutColumn({ label, children }: { label: string } & Children) {
    return (
        <section
            aria-label={label}
            data-enter-group
            className="grid flex-none gap-5 border-t border-border bg-card px-5 pb-12 text-foreground"
        >
            {children}
        </section>
    );
}

function AboutBlock({ children }: Children) {
    return (
        <div data-enter className="grid gap-3.5">
            {children}
        </div>
    );
}

function AboutLead({ children }: Children) {
    return (
        <p className="m-0 max-w-[72ch] text-[14px] leading-[1.6] text-muted-foreground">
            {children}
        </p>
    );
}

function AboutSteps({ children }: Children) {
    return <div className="grid max-w-[80ch] gap-2.5 text-[13.5px] leading-[1.55]">{children}</div>;
}

function AboutFacts({ facts }: { facts: [string, string][] }) {
    return (
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
            {facts.map(([term, detail]) => (
                <div
                    key={term}
                    className="grid content-start gap-1 rounded-2xl border border-border bg-secondary px-4 py-3.5"
                >
                    <dt className="text-[13.5px] font-semibold">{term}</dt>
                    <dd className="m-0 text-xs leading-[1.5] text-muted-foreground">{detail}</dd>
                </div>
            ))}
        </dl>
    );
}

function AboutFaq({ items }: { items: [string, string][] }) {
    return (
        <div className="grid max-w-[80ch] divide-y divide-border rounded-2xl border border-border">
            {items.map(([question, answer]) => (
                <Collapsible key={question} className="group/faq">
                    <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-[13.5px] font-semibold outline-offset-[-2px] hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
                        <span className="min-w-0 flex-1">{question}</span>
                        <HugeiconsIcon
                            icon={ArrowDown01Icon}
                            className="size-4 flex-none text-muted-foreground group-data-[state=open]/faq:rotate-180 motion-safe:transition-transform"
                        />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="px-4 pb-3.5 text-[13px] leading-[1.6] text-muted-foreground">
                        {answer}
                    </CollapsibleContent>
                </Collapsible>
            ))}
        </div>
    );
}

export {
    AboutBlock,
    AboutColumn,
    AboutFacts,
    AboutFaq,
    AboutLead,
    AboutSteps,
    ToolPageFill,
    ToolPageScroll,
};
