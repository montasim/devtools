import { lazy, Suspense } from 'react';

import { Workspace } from '@/features/json/components/workspace';
import { isSecurityTask, type TaskId, toolOf } from '@/features/json/tasks/registry';
import { FileRoutingProvider } from '@/features/library/file-routing';

import { SecuritySkeleton } from './skeletons';

const SecurityWorkspace = lazy(() => import('./security-workspace'));

/**
 * The page of a tool. Keyed by tool: going to another tool (JSON → XML) mounts it fresh, so it
 * plays the same entrance as a first visit — the task bar fades in, the cards rise in one after
 * another. Tasks of one tool (Format → Minify) share the page and cross-fade their result instead.
 */
export function ToolWorkspace({ task }: { task: TaskId }) {
    const tool = toolOf(task).id;
    return (
        <FileRoutingProvider task={task}>
            {isSecurityTask(task) ? (
                <Suspense key={tool} fallback={<SecuritySkeleton task={task} />}>
                    <SecurityWorkspace task={task} />
                </Suspense>
            ) : (
                <Workspace key={tool} task={task} />
            )}
        </FileRoutingProvider>
    );
}
