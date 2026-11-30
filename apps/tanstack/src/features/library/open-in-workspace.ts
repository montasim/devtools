import { documentKey, WORKSPACE_KEYS } from '@/features/json/workspace-keys';
import type { TaskId } from '@/features/json/tasks/registry';
import { storage } from '@/lib/storage';

/**
 * Put content into the right workspace document before navigating there.
 * Compare items fill Original (A) and Changed (B); everything else fills the workspace input.
 */
export function loadIntoWorkspace(item: {
    task: TaskId;
    content: string;
    contentB?: string | null;
}) {
    storage.set(documentKey(item.task), item.content);
    if (item.task === 'compare') storage.set(WORKSPACE_KEYS.compareB, item.contentB ?? '');
}
