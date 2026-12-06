import { Link } from '@tanstack/react-router';

import { cn } from '@/lib/utils';

import { version } from '../../../package.json';

export function LogoMark({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <path
                className="logo-prompt"
                d="m9 10.5 5.5 5.5L9 21.5"
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                className="logo-cursor"
                d="M17.5 21.5H23"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
            />
        </svg>
    );
}

/**
 * App mark (prototype `.logo`): green tile with a `>` prompt and a blinking cursor, plus the shimmering
 * wordmark. The tile tilts slightly on hover. The header hides the wordmark on phones.
 */
export function Logo({
    className,
    alwaysShowName = false,
    markOnly = false,
    showVersion = false,
}: {
    className?: string;
    alwaysShowName?: boolean;
    markOnly?: boolean;
    showVersion?: boolean;
}) {
    return (
        <Link
            to="/"
            activeOptions={{ exact: true, includeHash: false }}
            className={cn('logo flex shrink-0 items-center gap-2', className)}
            aria-label="DevTools home"
        >
            <LogoMark className="logo-mark size-8" />
            {!markOnly && (
                <span
                    className={cn(
                        'inline-flex items-baseline gap-1.5',
                        !alwaysShowName && 'hidden sm:inline-flex',
                    )}
                >
                    <span className="logo-text text-lg font-semibold tracking-tight">DevTools</span>
                    {showVersion && (
                        <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                            v{version}
                        </span>
                    )}
                </span>
            )}
        </Link>
    );
}
