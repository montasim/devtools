import { createFileRoute, notFound } from '@tanstack/react-router';

import { Workspace } from '@/features/json/components/workspace';
import { isTaskId, TASKS } from '@/features/json/tasks/registry';

/** One route for every JSON task: /json/format, /json/yaml, /json/compare… */
export const Route = createFileRoute('/json/$task')({
    params: {
        parse: ({ task }) => {
            if (!isTaskId(task)) throw notFound();
            return { task };
        },
        stringify: ({ task }) => ({ task }),
    },
    head: ({ params }) => ({
        meta: [
            { title: `${TASKS[params.task].label} JSON · DevTools` },
            {
                name: 'description',
                content: `${TASKS[params.task].description}. Free, in your browser.`,
            },
        ],
    }),
    component: WorkspaceRoute,
});

function WorkspaceRoute() {
    const { task } = Route.useParams();
    return <Workspace task={task} />;
}
