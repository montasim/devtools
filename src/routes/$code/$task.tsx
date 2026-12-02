import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { isToolId, taskBySlug } from '@/features/json/tasks/registry';

/** Tool pages used to live at the root (/json/format): old links and bookmarks forward to /tools/…. */
export const Route = createFileRoute('/$code/$task')({
    beforeLoad: ({ params: { code: tool, task } }) => {
        if (!isToolId(tool) || !taskBySlug(tool, task)) throw notFound();
        throw redirect({
            to: '/tools/$tool/$task',
            params: { tool, task },
            replace: true,
            statusCode: 301,
        });
    },
});
