import {
    ArrowReloadHorizontalIcon,
    DashboardSquare01Icon,
    Home01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useLocation, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { openSearch } from '@/stores/ui-store';

/** A whole page with nothing else on it: the state, centred, with ways forward under it. */
function PageState({ children }: { children: ReactNode }) {
    return (
        <main
            id="main"
            data-enter
            className="page-scroll grid min-h-0 flex-1 place-items-center overflow-y-auto"
        >
            {children}
        </main>
    );
}

const Actions = ({ children }: { children: ReactNode }) => (
    <div className="mx-auto mt-6 flex w-max max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-2 sm:-mx-24 sm:w-auto">
        {children}
    </div>
);

/**
 * 4 · 0 · 4, where the 0 is a magnifying glass sweeping back and forth looking for the page, its
 * shadow following it. The digits rise in; everything holds still with reduced motion (app.css).
 */
function LostIllustration({
    digits = ['4', '4'],
    mark = '?',
}: {
    /** The numbers either side of the glass: 4 · 4, or 5 · 0. */
    digits?: [string, string];
    /** What the glass shows: ? (not found) or ! (broke). */
    mark?: string;
}) {
    return (
        <svg
            viewBox="0 0 320 150"
            aria-hidden="true"
            className="nf-art mx-auto h-auto w-64 overflow-visible sm:w-80"
        >
            <text
                x="58"
                y="122"
                textAnchor="middle"
                className="nf-digit fill-slate-300 text-[124px] font-extrabold dark:fill-white/20"
            >
                {digits[0]}
            </text>
            <text
                x="262"
                y="122"
                textAnchor="middle"
                className="nf-digit nf-digit-2 fill-slate-300 text-[124px] font-extrabold dark:fill-white/20"
            >
                {digits[1]}
            </text>
            <ellipse
                cx="160"
                cy="138"
                rx="34"
                ry="5"
                className="nf-shadow fill-slate-200 dark:fill-white/[0.06]"
            />
            <g className="nf-lens">
                <line
                    x1="186"
                    y1="96"
                    x2="210"
                    y2="120"
                    strokeWidth="11"
                    strokeLinecap="round"
                    className="stroke-slate-400 dark:stroke-slate-500"
                />
                <circle
                    cx="160"
                    cy="70"
                    r="36"
                    strokeWidth="8"
                    className="fill-brand-50 stroke-brand-500 dark:fill-brand-500/10 dark:stroke-brand-400"
                />
                {/* A glint on the glass */}
                <path
                    d="M140 56a24 24 0 0 1 14-12"
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="stroke-white/80 dark:stroke-white/30"
                />
                <text
                    x="160"
                    y="84"
                    textAnchor="middle"
                    className="nf-q fill-brand-600 text-[40px] font-bold dark:fill-brand-300"
                >
                    {mark}
                </text>
            </g>
        </svg>
    );
}

/** An address that doesn't exist: say so, show the address, and offer search, the tools and home. */
export function NotFoundPage() {
    const { pathname } = useLocation();
    useEffect(() => {
        document.title = 'Page not found · DevTools';
    }, [pathname]);
    return (
        <PageState>
            <div className="max-w-sm text-center">
                <LostIllustration />
                <h1 className="mt-6 text-xl font-semibold text-slate-900 dark:text-white">
                    Page not found
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Nothing lives at{' '}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs break-all dark:bg-white/10">
                        {pathname}
                    </code>
                    . It may have moved, or the address has a typo.
                </p>
                <Actions>
                    <Button variant="primary" className="h-9 px-3.5" onClick={openSearch}>
                        <HugeiconsIcon icon={Search01Icon} size={14} />
                        Search tools
                        <kbd className="ml-1 rounded border border-slate-200 px-1 font-mono text-[10px] text-slate-500 dark:border-white/15">
                            Ctrl K
                        </kbd>
                    </Button>
                    <Button asChild variant="primary" className="h-9 px-3.5">
                        <Link to="/" hash="tools">
                            <HugeiconsIcon icon={DashboardSquare01Icon} size={14} />
                            Browse categories
                        </Link>
                    </Button>
                    <Button asChild variant="ghost" className="h-9 px-3.5">
                        <Link to="/">
                            <HugeiconsIcon icon={Home01Icon} size={14} />
                            Go home
                        </Link>
                    </Button>
                </Actions>
            </div>
        </PageState>
    );
}

/**
 * Something broke while showing a page. Nothing is lost (your work is saved on this device), so the
 * state says so and offers to try again or go home; the error itself is shown small, for reports.
 */
/**
 * The page's code couldn't be fetched: a new version was deployed (or the dev server re-bundled) since
 * this tab loaded. The browser keeps the failed import, so only a fresh page load gets it.
 */
const STALE_CODE =
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;
const RELOADED = 'devtools:stale-reload';

export function ErrorPage({ error, reset }: ErrorComponentProps) {
    const router = useRouter();
    const message = error instanceof Error ? error.message : String(error ?? '');
    const stale = STALE_CODE.test(message);
    useEffect(() => {
        document.title = 'Something went wrong · DevTools';
        // Reload once on its own; a second failure within 10 s stays on this page, so it can't loop
        if (!stale) return;
        const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
        if (Date.now() - last < 10_000) return;
        sessionStorage.setItem(RELOADED, String(Date.now()));
        location.reload();
    }, [stale]);
    return (
        <PageState>
            <div className="max-w-sm text-center">
                <LostIllustration digits={['5', '0']} mark="!" />
                <h1 className="mt-6 text-xl font-semibold text-slate-900 dark:text-white">
                    Something went wrong
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    This page ran into an unexpected problem. Your work is saved on this device, so
                    trying again usually brings it back.
                </p>
                {message && (
                    <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-left font-mono text-xs break-words text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                        {message}
                    </p>
                )}
                <Actions>
                    <Button
                        variant="primary"
                        className="h-9 px-3.5"
                        onClick={() => {
                            if (stale) return location.reload();
                            reset();
                            void router.invalidate();
                        }}
                    >
                        <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} />
                        Try again
                    </Button>
                    <Button asChild variant="ghost" className="h-9 px-3.5">
                        <Link to="/">
                            <HugeiconsIcon icon={Home01Icon} size={14} />
                            Go home
                        </Link>
                    </Button>
                </Actions>
            </div>
        </PageState>
    );
}
