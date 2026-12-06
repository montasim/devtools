import {
    Exchange01Icon,
    GithubIcon,
    GridViewIcon,
    Message01Icon,
    Shield01Icon,
    SourceCodeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { CATALOG, type CatalogTool, TOOL_COUNT } from '@/features/catalog/tools';
import { useScrollReveal } from '@/hooks/use-scroll-reveal';
import { cn } from '@/lib/utils';

import { openShortcuts } from '@/stores/ui-store';
import { Logo } from './logo';

const linkClass =
    'text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white';
const iconLinkClass =
    'grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white';

/** Three catalogue groups (first five tools each) + Product, like the prototype (app.js → renderFooter). */
const GROUP_COLUMNS: { group: string; icon: IconSvgElement }[] = [
    { group: 'Data & formats', icon: SourceCodeIcon },
    { group: 'Encode & decode', icon: Exchange01Icon },
    { group: 'Security', icon: Shield01Icon },
];

const LEGAL = [
    { label: 'Privacy', to: '/privacy' },
    { label: 'Terms', to: '/terms' },
    { label: 'Cookies', to: '/cookies' },
    { label: 'Disclaimer', to: '/disclaimer' },
] as const;

const PROJECT_LINKS = [
    {
        label: 'GitHub',
        title: 'Source on GitHub',
        href: 'https://github.com/montasim/devtools',
        icon: GithubIcon,
    },
    {
        label: 'Feedback',
        title: 'Send feedback',
        href: 'https://montasim.dev/projects/devtools/contact',
        icon: Message01Icon,
    },
];

function ProjectLinks() {
    return (
        <div className="flex items-center gap-2">
            {PROJECT_LINKS.map(({ label, title, href, icon }) => (
                <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener"
                    className={iconLinkClass}
                    title={title}
                >
                    <HugeiconsIcon icon={icon} size={18} />
                    <span className="sr-only">{label}</span>
                </a>
            ))}
        </div>
    );
}

/** Space above the footer, per page as in the prototype: none on Home, 4rem on My library, 2rem on the legal pages. */
function useTopSpace() {
    const path = useRouterState({ select: (s) => s.location.pathname });
    if (path === '/') return '';
    if (path.startsWith('/library')) return 'mt-16';
    return 'mt-8';
}

function Column({
    title,
    icon,
    children,
}: {
    title: string;
    icon: IconSvgElement;
    children: ReactNode;
}) {
    return (
        <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <HugeiconsIcon
                    icon={icon}
                    size={14}
                    className="text-brand-600 dark:text-brand-400"
                />
                {title}
            </h3>
            <ul className="space-y-2">{children}</ul>
        </div>
    );
}

/** A tool in the footer: its page when built, otherwise the full list on Home. */
function FooterToolLink({ tool }: { tool: CatalogTool }) {
    return tool.route ? (
        <Link {...tool.route} className={linkClass}>
            {tool.name}
        </Link>
    ) : (
        <Link
            to="/"
            hash="tools"
            activeOptions={{ exact: true, includeHash: true }}
            className={linkClass}
        >
            {tool.name}
        </Link>
    );
}

/** The compact footer keeps project and legal links close to the app's navigation. */
export function SiteFooter({
    className,
    compact = false,
}: {
    className?: string;
    compact?: boolean;
}) {
    const ref = useScrollReveal<HTMLElement>();
    const topSpace = useTopSpace();

    return (
        <footer
            ref={ref}
            data-site-footer
            data-motion={compact ? undefined : true}
            className={cn(
                // A card like the header: 12px (16px from sm) from the sides and the bottom
                'relative px-3 pb-3 sm:px-4',
                compact ? 'shrink-0' : topSpace,
                className,
            )}
        >
            <div className="rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
                <div
                    data-reveal={compact ? undefined : true}
                    className={cn('mx-auto px-4 sm:px-6', !compact && 'max-w-6xl')}
                >
                    {!compact && (
                        <div className="grid gap-10 py-12 lg:grid-cols-12">
                            <div className="lg:col-span-4">
                                <Logo alwaysShowName className="inline-flex" />
                                <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                                    {TOOL_COUNT} free developer tools that run in your browser. No
                                    installs, no sign-ups.
                                </p>
                                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30">
                                    <HugeiconsIcon icon={Shield01Icon} size={12} />
                                    Your data never leaves your device
                                </p>
                                <div className="mt-5">
                                    <ProjectLinks />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
                                {GROUP_COLUMNS.map((c) => (
                                    <Column key={c.group} title={c.group} icon={c.icon}>
                                        {(CATALOG.find((g) => g.group === c.group)?.items ?? [])
                                            .slice(0, 5)
                                            .map((t) => (
                                                <li key={t.name}>
                                                    <FooterToolLink tool={t} />
                                                </li>
                                            ))}
                                    </Column>
                                ))}
                                <Column title="Product" icon={GridViewIcon}>
                                    <li>
                                        <Link to="/" hash="tools" className={linkClass}>
                                            Browse categories
                                        </Link>
                                    </li>
                                    <li>
                                        <Link
                                            to="/tools/$tool/$task"
                                            params={{ tool: 'json', task: 'format' }}
                                            className={linkClass}
                                        >
                                            JSON workspace
                                        </Link>
                                    </li>
                                    <li>
                                        <Link
                                            to="/tools/$tool/$task"
                                            params={{ tool: 'json', task: 'compare' }}
                                            className={linkClass}
                                        >
                                            Compare JSON
                                        </Link>
                                    </li>
                                    <li>
                                        <Link to="/library" className={linkClass}>
                                            Library
                                        </Link>
                                    </li>
                                    <li>
                                        <a
                                            href="#"
                                            className={linkClass}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                openShortcuts();
                                            }}
                                        >
                                            Keyboard shortcuts
                                        </a>
                                    </li>
                                </Column>
                            </div>
                        </div>
                    )}
                    <div
                        className={cn(
                            'flex flex-wrap items-center justify-between gap-x-5 gap-y-3 text-sm text-slate-500 dark:text-slate-400',
                            compact
                                ? 'py-3'
                                : 'flex-col gap-3 border-t border-slate-200 py-6 sm:flex-row dark:border-white/10',
                        )}
                    >
                        <p>© {new Date().getFullYear()} DevTools. Free and open source.</p>
                        <div className="flex flex-wrap items-center gap-3">
                            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                {LEGAL.map((l) => (
                                    <li key={l.to}>
                                        <Link
                                            to={l.to}
                                            className="hover:text-slate-900 dark:hover:text-white"
                                        >
                                            {l.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            {compact && <ProjectLinks />}
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
}
