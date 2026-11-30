import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { documentKey, workspaceKeys } from '@/features/json/workspace-keys';
import { useWorkspaceStore } from '@/stores/workspace-store';

/**
 * Put content into the right workspace document before navigating there.
 * Compare items fill that tool's Original (A) and Changed (B); everything else its workspace input.
 */
export function loadIntoWorkspace(item: {
    task: TaskId;
    content: string;
    contentB?: string | null;
}) {
    const { setDoc } = useWorkspaceStore.getState();
    setDoc(documentKey(item.task), item.content);
    const def = TASKS[item.task];
    if (def.twoInputs) setDoc(workspaceKeys(def.tool).compareB, item.contentB ?? '');
}
