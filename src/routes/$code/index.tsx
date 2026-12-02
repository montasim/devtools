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

const BLOCK =
    'h-[calc(100dvh-8rem-26px)] min-h-[320px] rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-zinc-900';

/** Loading placeholder: the two panes' outlines with a few pulsing lines. */
function SharedSkeleton() {
    return (
        <main className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
            <div
                className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
                aria-label="Loading the shared item"
            >
                <div className={BLOCK}>
                    <div className="sk h-4 w-32" />
                    <div className="sk mt-6 h-3 w-3/4" />
                    <div className="sk mt-3 h-3 w-2/3" />
                    <div className="sk mt-3 h-3 w-1/2" />
                </div>
                <div className={`hidden xl:block ${BLOCK}`}>
                    <div className="sk h-4 w-24" />
                    <div className="sk mt-6 h-3 w-1/3" />
                    <div className="sk mt-3 h-3 w-1/2" />
                    <div className="sk mt-3 h-3 w-2/5" />
                    <div className="sk mt-3 h-3 w-1/2" />
                    <div className="sk mt-3 h-3 w-1/4" />
                </div>
            </div>
        </main>
    );
}
