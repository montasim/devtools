import { createFileRoute } from '@tanstack/react-router';

import { WorkspacePage } from '@/features/ai/workspace/components/workspace-page';
import { WorkspaceSkeleton } from '@/features/ai/workspace/components/workspace-skeleton';

/** /ai-workspace — chats and their files live in this browser, so it renders on the client only. */
export const Route = createFileRoute('/ai-workspace')({
    ssr: false,
    validateSearch: (search: Record<string, unknown>): { chat?: string; ask?: string } => ({
        ...(typeof search.chat === 'string' && { chat: search.chat }),
        ...(typeof search.ask === 'string' && { ask: search.ask.slice(0, 2000) }),
    }),
    head: () => ({ meta: [{ title: 'AI Workspace · DevTools' }] }),
    component: function AiWorkspaceRoute() {
        const { chat, ask } = Route.useSearch();
        return <WorkspacePage chatId={chat} ask={ask} />;
    },
    pendingComponent: WorkspaceSkeleton,
});
