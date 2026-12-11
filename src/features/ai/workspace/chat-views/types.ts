import type { ComponentType, LazyExoticComponent } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';

/**
 * What a task's chat view gets: the endpoint's structured data (its `carrying(…, data)`, or the
 * API result when it has none) and the input it ran on (not given when the input was a secret).
 */
export interface ChatViewProps<T = unknown> {
    data: T;
    input?: string;
}

/** A task's own result view in the AI Workspace chat, shared with its tool page. */
export type ChatViews = Partial<
    Record<TaskId, LazyExoticComponent<ComponentType<ChatViewProps<never>>>>
>;
