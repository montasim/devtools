import { GithubIcon, Message01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { cn } from '@/lib/utils';

import { SUPPORT_URL } from './support-link';

const PAGE_LINKS = [
    { label: 'Privacy', to: '/privacy' },
    { label: 'Terms', to: '/terms' },
    { label: 'MCP', to: '/mcp' },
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

/** Project and legal links shared by every page that renders a footer. */
export function SiteFooter({
    className,
    withinPage = false,
}: {
    className?: string;
    withinPage?: boolean;
}) {
    return (
        <footer
            data-site-footer
            className={cn(
                'relative shrink-0',
                !withinPage && 'px-(--page-gutter) pb-(--page-gutter)',
                className,
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 sm:px-6 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-400">
                <p>
                    © {new Date().getFullYear()} DevTools. Free and open source. Built by{' '}
                    <a
                        href="http://montasim.dev"
                        className="underline underline-offset-2 hover:text-slate-900 dark:hover:text-white"
                    >
                        Montasim
                    </a>
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        {PAGE_LINKS.map(({ label, to }) => (
                            <li key={to}>
                                <Link
                                    to={to}
                                    className="hover:text-slate-900 dark:hover:text-white"
                                >
                                    {label}
                                </Link>
                            </li>
                        ))}
                        <li>
                            <a
                                href={SUPPORT_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Support DevTools (opens in a new tab)"
                                className="hover:text-slate-900 dark:hover:text-white"
                            >
                                Support
                            </a>
                        </li>
                    </ul>
                    <div className="flex items-center gap-2">
                        {PROJECT_LINKS.map(({ label, title, href, icon }) => (
                            <a
                                key={label}
                                href={href}
                                target="_blank"
                                rel="noopener"
                                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                                title={title}
                            >
                                <HugeiconsIcon icon={icon} size={18} />
                                <span className="sr-only">{label}</span>
                            </a>
                        ))}
                    </div>
                </div>
            </div>
        </footer>
    );
}
