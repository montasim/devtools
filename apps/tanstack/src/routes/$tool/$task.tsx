import { createFileRoute, notFound } from '@tanstack/react-router';

import { Workspace } from '@/features/json/components/workspace';
import { isToolId, taskBySlug, TASKS, TOOLS } from '@/features/json/tasks/registry';

/**
 * One route for every task of every tool: /json/format, /json/yaml, /xml/format, /xml/compare…
 * Each tool gets the same workspace UI; unknown tools or tasks are a 404.
 */
export const Route = createFileRoute('/$tool/$task')({
    params: {
        parse: ({ tool, task }) => {
            if (!isToolId(tool) || !taskBySlug(tool, task)) throw notFound();
            return { tool, task };
        },
        stringify: ({ tool, task }) => ({ tool, task }),
    },
    head: ({ params }) => {
        // head() also runs for an unknown tool/task (before the 404 shows): keep the default title then
        const id = isToolId(params.tool) ? taskBySlug(params.tool, params.task) : null;
        if (!id) return {};
        const def = TASKS[id];
        const tool = TOOLS[def.tool].name;
        // "Format XML", "Compare JSON"… but "XML to JSON" / "YAML from JSON" for the convert tasks
        // and "CSV table view" for the views
        const title = /^(To|From) /.test(def.label)
            ? `${tool} ${def.label.replace(/^(To|From) /, (m) => m.toLowerCase())}`
            : / view$/.test(def.label)
              ? `${tool} ${def.label.toLowerCase()}`
              : `${def.label} ${tool}`;
        return {
            meta: [
                { title: `${title} · DevTools` },
                { name: 'description', content: `${def.description}. Free, in your browser.` },
            ],
        };
    },
    component: WorkspaceRoute,
});

function WorkspaceRoute() {
    const { tool, task } = Route.useParams();
    return <Workspace task={taskBySlug(tool, task)!} />;
}
