import { createFileRoute } from '@tanstack/react-router';

import { WorkspacePage } from '@/features/ai/workspace/components/workspace-page';
import { WorkspaceSkeleton } from '@/features/ai/workspace/components/workspace-skeleton';

/** /ai-workspace — chats and their files live in this browser, so it renders on the client only. */
export const Route = createFileRoute('/ai-workspace')({
    ssr: false,
    validateSearch: (search: Record<string, unknown>): { chat?: string } =>
        typeof search.chat === 'string' ? { chat: search.chat } : {},
    head: () => ({ meta: [{ title: 'AI Workspace · DevTools' }] }),
    component: function AiWorkspaceRoute() {
        return <WorkspacePage chatId={Route.useSearch().chat} />;
    },
    pendingComponent: WorkspaceSkeleton,
});
