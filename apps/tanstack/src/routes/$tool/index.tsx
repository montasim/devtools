import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { isToolId, taskParams, TOOLS } from '@/features/json/tasks/registry';

/** /json → /json/format, /xml → /xml/format (each tool's default task). */
export const Route = createFileRoute('/$tool/')({
    beforeLoad: ({ params }) => {
        if (!isToolId(params.tool)) throw notFound();
        throw redirect({ to: '/$tool/$task', params: taskParams(TOOLS[params.tool].defaultTask) });
    },
});
