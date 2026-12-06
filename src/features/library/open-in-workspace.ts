import { usePastedInput } from './paste-input';

import { useSecuritySnapshot } from '@/features/security/snapshot';
import { isSecurityTask, TASKS, type TaskId } from '@/features/json/tasks/registry';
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
    if (item.task === 'db-diagram-edit' || item.task === 'mermaid-render') {
        useSecuritySnapshot.getState().clear();
        usePastedInput.getState().open(item.task, item.content);
        return;
    }
    if (isSecurityTask(item.task)) {
        useSecuritySnapshot.getState().open({ task: item.task, content: item.content });
        return;
    }
    const { setDoc } = useWorkspaceStore.getState();
    setDoc(documentKey(item.task), item.content);
    const def = TASKS[item.task];
    if (def.twoInputs) setDoc(workspaceKeys(def.tool).compareB, item.contentB ?? '');
}
