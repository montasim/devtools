import { createFileRoute } from '@tanstack/react-router';

import { ToolPreview } from '@/components/design/tool-preview';

export const Route = createFileRoute('/tools/$toolId')({ component: ToolRoute });

function ToolRoute() {
    const { toolId } = Route.useParams();
    return <ToolPreview toolId={toolId} state="ready" live />;
}
