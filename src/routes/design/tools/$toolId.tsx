import { createFileRoute } from '@tanstack/react-router';

import { ToolPreview } from '@/components/design/tool-preview';
import type { ToolState } from '@/components/shell/tool-workspace';

const STATES = new Set<string>(['ready', 'empty', 'work', 'error', 'warning', 'readonly']);

export const Route = createFileRoute('/design/tools/$toolId')({
    validateSearch: (search: Record<string, unknown>): { state: ToolState; src?: 'ai' } => ({
        src: search.src === 'ai' ? 'ai' : undefined,
        state:
            typeof search.state === 'string' && STATES.has(search.state)
                ? (search.state as ToolState)
                : 'ready',
    }),
    component: ToolRoute,
});

function ToolRoute() {
    const { toolId } = Route.useParams();
    const { state, src } = Route.useSearch();
    return <ToolPreview toolId={toolId} state={state} ai={src === 'ai'} />;
}
