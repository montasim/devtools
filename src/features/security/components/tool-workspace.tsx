import { lazy, Suspense } from 'react';

import { Workspace } from '@/features/json/components/workspace';
import { isSecurityTask, type TaskId, toolOf } from '@/features/json/tasks/registry';

import { SecuritySkeleton } from './skeletons';

const SecurityWorkspace = lazy(() => import('./security-workspace'));

/**
 * The page of a tool. Keyed by tool: going to another tool (JSON → XML) mounts it fresh, so it
 * plays the same entrance as a first visit — the task bar fades in, the cards rise in one after
 * another. Tasks of one tool (Format → Minify) share the page and cross-fade their result instead.
 */
export function ToolWorkspace({ task }: { task: TaskId }) {
    const tool = toolOf(task).id;
    if (!isSecurityTask(task)) return <Workspace key={tool} task={task} />;
    return (
        // The first security page you open loads this code; meanwhile its bar and page show in outline
        <Suspense key={tool} fallback={<SecuritySkeleton task={task} />}>
            <SecurityWorkspace task={task} />
        </Suspense>
    );
}
