import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { findTool } from '@/lib/catalog';
import { pageHead } from '@/lib/page-head';
import { currentToolId } from '@/lib/tool-renames';
import { codeSchema } from '@/server/share-inputs';
import { openCode } from '@/server/share.functions';

export const Route = createFileRoute('/$')({
    head: () => pageHead('Not found'),
    loader: async ({ params }) => {
        const path = params._splat ?? '';
        const toolId = currentToolId(path);
        if (findTool(toolId))
            throw redirect({ to: '/tools/$toolId', params: { toolId }, statusCode: 301 });
        if (codeSchema.safeParse(path).success) {
            const link = await openCode({ data: path });
            if (link.status === 'away') throw redirect({ href: link.url, statusCode: 302 });
            if (link.status === 'shared')
                throw redirect({ to: '/s/$id', params: { id: path }, statusCode: 302 });
        }
        throw notFound();
    },
});
