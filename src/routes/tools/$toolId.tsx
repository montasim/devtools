import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { useEffect } from 'react';

import { ToolPreview } from '@/components/design/tool-preview';
import { loadPageFor, loadPagesNear } from '@/components/page-types/registry';
import { useVisitCount } from '@/hooks/use-visit-count';
import { findTool, toolDescription } from '@/lib/catalog';
import { pageHead } from '@/lib/page-head';
import { currentToolId } from '@/lib/tool-renames';
import { toolAbout } from '@/server/about.functions';

const PAGE_WAIT_MS = 250;

export const Route = createFileRoute('/tools/$toolId')({
    beforeLoad: ({ params, location }) => {
        if (params.toolId === 'url-shortener' || params.toolId === 'url-shorten')
            throw redirect({ to: '/short', statusCode: 301 });
        if (params.toolId === 'share-text' || params.toolId === 'text-share')
            throw redirect({ to: '/share', statusCode: 301 });
        const toolId = currentToolId(params.toolId);
        if (toolId !== params.toolId)
            throw redirect({
                to: '/tools/$toolId',
                params: { toolId },
                search: location.search,
                hash: location.hash,
                statusCode: 301,
            });
        if (!findTool(toolId)) throw notFound();
    },
    loader: async ({ params: { toolId } }) => {
        const about = toolAbout({ data: toolId }).catch(() => null);
        const page = loadPageFor(toolId);
        await (typeof window === 'undefined'
            ? page
            : Promise.race([page, new Promise((done) => setTimeout(done, PAGE_WAIT_MS))]));
        return { about: typeof window === 'undefined' ? await about : about };
    },
    staleTime: Infinity,
    head: ({ params: { toolId } }) =>
        pageHead(
            findTool(toolId)?.tool.name ?? 'Not found',
            `/tools/${toolId}`,
            toolDescription(toolId),
        ),
    component: ToolRoute,
});

function ToolRoute() {
    const { toolId } = Route.useParams();
    const { about } = Route.useLoaderData();
    useVisitCount(toolId);
    useEffect(() => {
        const timer = setTimeout(() => void loadPagesNear(toolId), 1500);
        return () => clearTimeout(timer);
    }, [toolId]);
    return <ToolPreview toolId={toolId} state="ready" live about={about} />;
}
