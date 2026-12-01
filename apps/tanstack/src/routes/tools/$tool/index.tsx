import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { ToolWorkspace } from '@/features/security/components/tool-workspace';
import { isSingleTask, isToolId, taskParams, TASKS, TOOLS } from '@/features/json/tasks/registry';

/**
 * /json → /json/format, /xml → /xml/format (each tool's default task). A tool with one task (Emoji)
 * lives right here, at /emoji: there is no task to name in the address.
 */
export const Route = createFileRoute('/tools/$tool/')({
    beforeLoad: ({ params }) => {
        if (!isToolId(params.tool)) throw notFound();
        if (isSingleTask(params.tool)) return;
        throw redirect({
            to: '/tools/$tool/$task',
            params: taskParams(TOOLS[params.tool].defaultTask),
        });
    },
    head: ({ params }) => {
        if (!isToolId(params.tool) || !isSingleTask(params.tool)) return {};
        const def = TASKS[TOOLS[params.tool].defaultTask];
        return {
            meta: [
                { title: `${TOOLS[params.tool].name} · DevTools` },
                { name: 'description', content: `${def.description}. Free, in your browser.` },
            ],
        };
    },
    component: SingleTaskTool,
});

function SingleTaskTool() {
    const { tool } = Route.useParams();
    return isToolId(tool) ? <ToolWorkspace task={TOOLS[tool].defaultTask} /> : null;
}
