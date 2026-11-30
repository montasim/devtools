import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { documentKey, workspaceKeys } from '@/features/json/workspace-keys';
import { storage } from '@/lib/storage';

/**
 * Put content into the right workspace document before navigating there.
 * Compare items fill that tool's Original (A) and Changed (B); everything else its workspace input.
 */
export function loadIntoWorkspace(item: {
    task: TaskId;
    content: string;
    contentB?: string | null;
}) {
    storage.set(documentKey(item.task), item.content);
    const def = TASKS[item.task];
    if (def.twoInputs) storage.set(workspaceKeys(def.tool).compareB, item.contentB ?? '');
}
