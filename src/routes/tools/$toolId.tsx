import { createFileRoute, redirect } from '@tanstack/react-router';

import { ToolPreview } from '@/components/design/tool-preview';
import { currentToolId } from '@/lib/tool-renames';

export const Route = createFileRoute('/tools/$toolId')({
    beforeLoad: ({ params, location }) => {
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
    return <ToolPreview toolId={toolId} state="ready" live />;
}
