import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { isToolId } from '@/features/json/tasks/registry';
import { SharedPage } from '@/features/share/components/shared-page';
import { safeDestination, SHARE_CODE } from '@/features/share/destination';
import { getShare } from '@/features/share/share.functions';

/** /:code — loads on the server (so the first paint already shows the shared data). */
export const Route = createFileRoute('/$code/')({
    // Tools used to live at the root (/emoji): forward those to /tools/…
    beforeLoad: ({ params }) => {
        if (isToolId(params.code))
            throw redirect({
                to: '/tools/$tool',
                params: { tool: params.code },
                replace: true,
                statusCode: 301,
            });
    },
    loader: async ({ params }) => {
        // Anything that can't be a share code is just an unknown address
        if (!SHARE_CODE.test(params.code)) throw notFound();
        const view = await getShare({ data: params.code });
        // A short link (URL shortener) goes straight to its address, checked again on the way out
        if (view.status === 'open' && view.task === 'url-shorten') {
            const checked = safeDestination(view.content);
            if ('url' in checked) throw redirect({ href: checked.url, statusCode: 302 });
        }
        return view;
    },
    // Views are counted per load; don't re-run the loader on focus/hover
    staleTime: Infinity,
    // Load in the browser so the loading state paints at once instead of a blank wait on the
    // server; old tool addresses still redirect (301) on the server
    ssr: ({ params }) => params.status === 'success' && isToolId(params.value.code),
    head: () => ({
        meta: [{ title: 'Shared link · DevTools' }, { name: 'robots', content: 'noindex' }],
    }),
    pendingComponent: SharedSkeleton,
    component: SharedRoute,
});

function SharedRoute() {
    const view = Route.useLoaderData();
    const { code } = Route.useParams();
    return <SharedPage key={code} initial={view} code={code} />;
}

/** Loading: the link sends the shared item across to its page, which fills in line by line. */
function SharedSkeleton() {
    return (
        <main
            id="main"
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-60 grid place-items-center overflow-y-auto bg-slate-50/40 p-(--page-gutter) backdrop-blur-sm dark:bg-zinc-900/40"
        >
            <div data-enter className="max-w-sm text-center">
                <svg
                    viewBox="0 0 320 150"
                    aria-hidden="true"
                    className="ld-art mx-auto h-auto w-64 overflow-visible sm:w-80"
                >
                    <ellipse
                        cx="62"
                        cy="136"
                        rx="30"
                        ry="5"
                        className="fill-slate-200 dark:fill-white/[0.06]"
                    />
                    <ellipse
                        cx="255"
                        cy="136"
                        rx="42"
                        ry="5"
                        className="fill-slate-200 dark:fill-white/[0.06]"
                    />
                    {/* The link */}
                    <g className="ld-link">
                        <circle
                            cx="62"
                            cy="72"
                            r="34"
                            strokeWidth="6"
                            className="fill-brand-50 stroke-brand-500 dark:fill-brand-500/10 dark:stroke-brand-400"
                        />
                        <g
                            fill="none"
                            strokeWidth="6"
                            strokeLinecap="round"
                            className="stroke-brand-600 dark:stroke-brand-300"
                        >
                            <path d="M58 62l5-5a10 10 0 0 1 14 14l-5 5" />
                            <path d="M66 82l-5 5a10 10 0 0 1-14-14l5-5" />
                            <path d="M56 78l12-12" />
                        </g>
                    </g>
                    {/* The way across, with the item travelling along it */}
                    <path
                        d="M104 72C140 40 180 40 208 66"
                        fill="none"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="2 9"
                        className="ld-trail stroke-slate-300 dark:stroke-white/20"
                    />
                    {/* Three points on the arc (t = ¼, ½, ¾) pulsing in turn, left to right */}
                    <circle
                        cx="131.5"
                        cy="53.9"
                        r="5"
                        className="ld-dot fill-brand-500 dark:fill-brand-400"
                    />
                    <circle
                        cx="159"
                        cy="47.3"
                        r="5"
                        className="ld-dot ld-dot-2 fill-brand-500 dark:fill-brand-400"
                    />
                    <circle
                        cx="185"
                        cy="51.5"
                        r="5"
                        className="ld-dot ld-dot-3 fill-brand-500 dark:fill-brand-400"
                    />
                    {/* The page it opens */}
                    <g className="ld-page">
                        <rect
                            x="214"
                            y="28"
                            width="82"
                            height="100"
                            rx="10"
                            strokeWidth="3"
                            className="fill-white stroke-slate-300 dark:fill-zinc-900 dark:stroke-white/20"
                        />
                        <rect
                            x="226"
                            y="42"
                            width="34"
                            height="8"
                            rx="4"
                            className="ld-line fill-brand-400 dark:fill-brand-400/70"
                        />
                        <rect
                            x="226"
                            y="60"
                            width="58"
                            height="6"
                            rx="3"
                            className="ld-line ld-l2 fill-slate-200 dark:fill-white/15"
                        />
                        <rect
                            x="226"
                            y="74"
                            width="46"
                            height="6"
                            rx="3"
                            className="ld-line ld-l3 fill-slate-200 dark:fill-white/15"
                        />
                        <rect
                            x="226"
                            y="88"
                            width="52"
                            height="6"
                            rx="3"
                            className="ld-line ld-l4 fill-slate-200 dark:fill-white/15"
                        />
                        <rect
                            x="226"
                            y="102"
                            width="30"
                            height="6"
                            rx="3"
                            className="ld-line ld-l5 fill-slate-200 dark:fill-white/15"
                        />
                    </g>
                </svg>
                <h1 className="mt-6 text-xl font-semibold text-slate-900 dark:text-white">
                    Opening the link
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Fetching what was shared. This only takes a moment.
                </p>
            </div>
        </main>
    );
}
