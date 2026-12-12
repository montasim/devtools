import {
    Alert02Icon,
    ArrowLeft01Icon,
    ArrowReloadHorizontalIcon,
    Copy01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useLocation, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Progress } from '@/components/ui/feedback';
import { Kbd } from '@/components/ui/kbd';
import { Card } from '@/components/ui/surface';
import { closestTasks } from '@/features/catalog/closest';
import { taskLink, TASKS, TOOLS } from '@/features/json/tasks/registry';
import { useCopy } from '@/hooks/use-copy';
import { openSearchFor } from '@/stores/ui-store';

import { version } from '../../../package.json';
import { useModKey } from './use-mod-key';

const REPO_ISSUES = 'https://github.com/montasim/devtools/issues/new';

/** The mistyped word: the address's last part, as search words. */
const wordOf = (pathname: string) =>
    decodeURIComponent(pathname.split('/').filter(Boolean).pop() ?? '').replace(/[-_]+/g, ' ');

/**
 * The spec's Not found: inside the app (the sidebar stays), the address that was opened, the three
 * closest tools (Enter opens the first), and search already filled in with the mistyped word.
 */
export function NotFoundPage() {
    const { pathname } = useLocation();
    const router = useRouter();
    const mod = useModKey();
    const near = useMemo(() => closestTasks(pathname), [pathname]);
    const word = wordOf(pathname);
    const tool = pathname.startsWith('/tools/');
    useEffect(() => {
        document.title = 'Page not found · DevTools';
    }, [pathname]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Enter' || !near[0] || e.target !== document.body) return;
            e.preventDefault();
            void router.navigate(taskLink(near[0]));
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [near, router]);
    return (
        <main
            id="main"
            data-enter
            className="page-scroll flex min-h-0 flex-1 justify-center overflow-y-auto bg-surface"
        >
            <div className="grid w-[min(620px,100%)] content-start gap-4 px-4 py-6 sm:px-6 sm:py-16">
                <Badge className="justify-self-start">404</Badge>
                <h1 className="text-2xl font-semibold tracking-[-.02em] sm:text-[30px]">
                    There’s no {tool ? 'tool' : 'page'} at this address
                </h1>
                <p className="text-subtle">
                    You opened{' '}
                    <code className="rounded-[5px] bg-surface-2 px-1.5 py-px break-all text-ink">
                        {pathname}
                    </code>
                    . It may be mistyped, or the page has moved.
                </p>
                <span className="text-[11px] font-semibold tracking-[.05em] text-subtle uppercase">
                    Did you mean
                </span>
                <Card className="gap-0 p-1">
                    {near.map((id, k) => (
                        <Link
                            key={id}
                            {...taskLink(id)}
                            className="flex h-11 items-center gap-2.5 rounded-lg px-2.5 hover:bg-surface-2 data-[first]:bg-surface-2 [&>svg]:size-[17px] [&>svg]:text-subtle"
                            data-first={k === 0 || undefined}
                        >
                            <HugeiconsIcon icon={TASKS[id].icon} />
                            <span className="min-w-0 flex-1 truncate">
                                <b className="font-semibold">{TOOLS[TASKS[id].tool].name}</b>{' '}
                                <span className="text-subtle">{TASKS[id].label}</span>
                            </span>
                            {k === 0 && <Kbd>↵</Kbd>}
                        </Link>
                    ))}
                </Card>
                <button
                    type="button"
                    onClick={() => openSearchFor(word)}
                    className="flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-left focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-[17px] [&>svg]:text-subtle"
                >
                    <HugeiconsIcon icon={Search01Icon} />
                    <span className="flex-1 truncate">{word || 'Search tools'}</span>
                    <Kbd>{mod.length > 1 ? `${mod} K` : `${mod}K`}</Kbd>
                </button>
                <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => router.history.back()}>
                        <HugeiconsIcon icon={ArrowLeft01Icon} />
                        Go back
                    </Button>
                    <Button asChild>
                        <Link to="/">Home</Link>
                    </Button>
                    <span className="flex-1" />
                    <span className="text-xs text-subtle">
                        Came from a link on our site?{' '}
                        <a
                            href={`${REPO_ISSUES}?title=${encodeURIComponent(`Broken link: ${pathname}`)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                        >
                            Tell us
                        </a>
                    </span>
                </div>
            </div>
        </main>
    );
}

/**
 * The page's code couldn't be fetched: a new version was deployed (or the dev server re-bundled) since
 * this tab loaded. The browser keeps the failed import, so only a fresh page load gets it.
 */
const STALE_CODE =
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;
const RELOADED = 'devtools:stale-reload';

/** A short id for a report: the same error message gives the same id. */
function errorId(message: string) {
    let h = 0;
    for (const c of message) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
    const hex = (h >>> 0).toString(16).padStart(8, '0');
    return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

/** The centred card a crash shows (the spec's `lcard` with the red alert tile). */
function CrashCard({ title, children }: { title: string; children: ReactNode }) {
    return (
        <main
            id="main"
            data-enter
            className="page-scroll flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-app p-5"
        >
            <Card className="w-[min(480px,100%)] gap-3 p-[22px]">
                <span className="grid size-10 place-items-center rounded-[9px] bg-danger-soft text-danger [&>svg]:size-[19px]">
                    <HugeiconsIcon icon={Alert02Icon} />
                </span>
                <h1 className="text-lg font-semibold">{title}</h1>
                {children}
            </Card>
        </main>
    );
}

/**
 * Something broke while showing a page: say it's our error, not the user's input; the work is kept;
 * offer to restart. Error details fold open with an id to report. A stale deploy reloads itself.
 */
export function ErrorPage({ error, reset }: ErrorComponentProps) {
    const router = useRouter();
    const { pathname } = useLocation();
    const { copy } = useCopy();
    const message = error instanceof Error ? error.message : String(error ?? '');
    const stale = STALE_CODE.test(message);
    const segments = pathname.split('/');
    const tool = segments[1] === 'tools' ? TOOLS[segments[2] as keyof typeof TOOLS] : undefined;
    const about = `Error ID: ${errorId(message)} · v${version} · ${navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d]+/)?.[0] ?? 'browser'}`;
    const details = `${error instanceof Error ? error.name : 'Error'}: ${message}\n${about}`;
    useEffect(() => {
        document.title = 'Something went wrong · DevTools';
        // Reload once on its own; a second failure within 10 s stays on this page, so it can't loop
        if (!stale) return;
        const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
        if (Date.now() - last < 10_000) return;
        sessionStorage.setItem(RELOADED, String(Date.now()));
        location.reload();
    }, [stale]);

    if (stale)
        return (
            <main id="main" className="flex min-h-0 flex-1 bg-surface">
                <EmptyState
                    icon={<HugeiconsIcon icon={ArrowReloadHorizontalIcon} />}
                    title="DevTools was just updated"
                    action={<Progress value={0.6} className="mt-1.5 w-[200px]" />}
                >
                    Loading the new version. Your work in this browser is kept.
                </EmptyState>
            </main>
        );
    return (
        <CrashCard title={tool ? `The ${tool.name} tool stopped` : 'This page stopped'}>
            <p className="text-[13px] text-subtle">
                An error on our side, not in what you entered.{' '}
                <b className="font-semibold text-ink">Your work is kept</b> in this browser and
                comes back when the page restarts.
            </p>
            <div className="flex flex-wrap gap-2">
                <Button
                    variant="solid"
                    onClick={() => {
                        reset();
                        void router.invalidate();
                    }}
                >
                    <HugeiconsIcon icon={ArrowReloadHorizontalIcon} />
                    {tool ? 'Restart the tool' : 'Try again'}
                </Button>
                <Button asChild>
                    <Link to="/">Home</Link>
                </Button>
            </div>
            <details className="grid gap-2 text-[12.5px]">
                <summary className="cursor-pointer text-subtle">Error details</summary>
                <pre className="m-0 mt-2 font-mono text-[11.5px] leading-[1.75] break-words whitespace-pre-wrap">
                    {details}
                </pre>
                <span className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => void copy(details, 'Details copied')}>
                        <HugeiconsIcon icon={Copy01Icon} />
                        Copy details
                    </Button>
                    <Button size="sm" asChild>
                        <a
                            // Only the id, version and browser go in the address: the message can quote the user's input
                            href={`${REPO_ISSUES}?title=${encodeURIComponent(`Crash ${errorId(message)}`)}&body=${encodeURIComponent(`${about}\n\nWhat I was doing:\n`)}`}
                            target="_blank"
                            rel="noreferrer"
                        >
                            Report on GitHub
                        </a>
                    </Button>
                </span>
            </details>
        </CrashCard>
    );
}
