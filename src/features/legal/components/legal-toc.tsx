import { ArrowDown01Icon, Message01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import type { CSSProperties, MouseEvent } from 'react';

import type { LegalSectionData } from '../types';

const CONTACT_URL = 'https://montasim.dev/projects/devtools/contact';

const linkClass =
    'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 aria-[current=true]:bg-brand-50 aria-[current=true]:font-medium aria-[current=true]:text-brand-700 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white dark:aria-[current=true]:bg-brand-500/10 dark:aria-[current=true]:text-brand-300';

interface TocProps {
    kind: 'privacy' | 'terms';
    sections: LegalSectionData[];
    activeId: string;
    onJump: (e: MouseEvent<HTMLAnchorElement>, id: string) => void;
}

function TocList({ sections, activeId, onJump, className }: TocProps & { className?: string }) {
    const active = sections.findIndex((s) => s.id === activeId);
    return (
        <ol className={className}>
            {sections.map((s, i) => (
                <li key={s.id}>
                    <a
                        href={`#${s.id}`}
                        data-toc={s.id}
                        aria-current={s.id === activeId}
                        onClick={(e) => onJump(e, s.id)}
                        className={linkClass}
                    >
                        {/* Sections already read are ticked off */}
                        <span className="w-4 text-right text-xs text-slate-400 tabular-nums">
                            {i < active ? (
                                <HugeiconsIcon
                                    icon={Tick02Icon}
                                    size={13}
                                    className="inline text-brand"
                                />
                            ) : (
                                i + 1
                            )}
                        </span>
                        {s.title}
                    </a>
                </li>
            ))}
        </ol>
    );
}

/** "On this page": a `<details>` dropdown on small screens, a sticky list with a contact card on wide ones. */
/** Privacy | Terms at the top of the contents: moving between them keeps the app's look. */
function DocSwitch({ kind }: { kind: TocProps['kind'] }) {
    const tab =
        'flex h-8 flex-1 items-center justify-center rounded-md text-[13px] text-subtle hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:shadow-xs';
    return (
        <nav
            aria-label="Documents"
            className="mb-3 flex gap-1 rounded-lg bg-surface-2 p-1 print:hidden"
        >
            <Link
                to="/privacy"
                aria-current={kind === 'privacy' ? 'page' : undefined}
                className={tab}
            >
                Privacy
            </Link>
            <Link to="/terms" aria-current={kind === 'terms' ? 'page' : undefined} className={tab}>
                Terms
            </Link>
        </nav>
    );
}

export function LegalToc(props: TocProps) {
    return (
        <aside
            data-enter
            style={{ '--i': 4 } as CSSProperties}
            className="lg:sticky lg:top-6 lg:self-start print:hidden"
        >
            <DocSwitch kind={props.kind} />
            <details className="group rounded-xl border border-slate-200 bg-white lg:hidden dark:border-white/10 dark:bg-zinc-900">
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
                    On this page
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={14}
                        className="transition-transform group-open:rotate-180"
                    />
                </summary>
                <TocList
                    {...props}
                    className="space-y-0.5 border-t border-slate-200 p-2 dark:border-white/10"
                />
            </details>
            <div className="hidden lg:block">
                <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    On this page
                </p>
                <TocList {...props} className="space-y-0.5" />
                <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-white/10 dark:bg-zinc-900">
                    <HugeiconsIcon
                        icon={Message01Icon}
                        size={18}
                        className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-400"
                    />
                    <span className="min-w-0">
                        <span className="block font-medium text-slate-900 dark:text-white">
                            Questions?
                        </span>
                        <span className="block text-slate-500 dark:text-slate-400">
                            Get in touch{' '}
                            <a
                                href={CONTACT_URL}
                                target="_blank"
                                rel="noopener"
                                aria-label="Get in touch here"
                                className="text-brand-700 underline underline-offset-2 hover:text-brand-900 dark:text-brand-300 dark:hover:text-brand-200"
                            >
                                here
                            </a>
                        </span>
                    </span>
                </div>
            </div>
        </aside>
    );
}
