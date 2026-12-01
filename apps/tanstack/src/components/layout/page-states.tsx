import {
    AlertCircleIcon,
    ArrowReloadHorizontalIcon,
    DashboardSquare01Icon,
    Home01Icon,
    Search01Icon,
    UnavailableIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useLocation, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Centered } from '@/features/json/components/result/states';
import { openSearch } from '@/stores/ui-store';

/** A whole page with nothing else on it: the state, centred, with ways forward under it. */
function PageState({ children }: { children: ReactNode }) {
    return (
        <main id="main" data-enter className="grid min-h-0 flex-1 place-items-center px-4 py-10">
            {children}
        </main>
    );
}

const Actions = ({ children }: { children: ReactNode }) => (
    <div className="mx-auto mt-6 flex w-max max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-2 sm:-mx-24 sm:w-auto">
        {children}
    </div>
);

/** An address that doesn't exist: say so, show the address, and offer search, the tools and home. */
export function NotFoundPage() {
    const { pathname } = useLocation();
    useEffect(() => {
        document.title = 'Page not found · DevTools';
    }, [pathname]);
    return (
        <PageState>
            <Centered icon={UnavailableIcon} tone="amber" title="Page not found">
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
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
                            Browse all tools
                        </Link>
                    </Button>
                    <Button asChild variant="ghost" className="h-9 px-3.5">
                        <Link to="/">
                            <HugeiconsIcon icon={Home01Icon} size={14} />
                            Go home
                        </Link>
                    </Button>
                </Actions>
            </Centered>
        </PageState>
    );
}

/**
 * Something broke while showing a page. Nothing is lost (your work is saved on this device), so the
 * state says so and offers to try again or go home; the error itself is shown small, for reports.
 */
export function ErrorPage({ error, reset }: ErrorComponentProps) {
    const router = useRouter();
    useEffect(() => {
        document.title = 'Something went wrong · DevTools';
    }, []);
    const message = error instanceof Error ? error.message : String(error ?? '');
    return (
        <PageState>
            <Centered icon={AlertCircleIcon} tone="rose" title="Something went wrong">
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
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
            </Centered>
        </PageState>
    );
}
