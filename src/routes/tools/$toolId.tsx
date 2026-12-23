import { createFileRoute, redirect } from '@tanstack/react-router';

import { ToolPreview } from '@/components/design/tool-preview';
import { useVisitCount } from '@/hooks/use-visit-count';
import { currentToolId } from '@/lib/tool-renames';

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
    },
    component: ToolRoute,
});

function ToolRoute() {
    const { toolId } = Route.useParams();
    useVisitCount(toolId);
    return <ToolPreview toolId={toolId} state="ready" live />;
}
