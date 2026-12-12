import { useServerFn } from '@tanstack/react-start';
import type { z } from 'zod';

import { useLibraryStore } from '@/stores/library-store';

import type { createShareInput } from './schemas';
import { createShare } from './share.functions';

type LinkInput = z.input<typeof createShareInput>;

/** Create a share link and keep it in My library (so it can be stopped later). */
export function useMakeLink() {
    const create = useServerFn(createShare);
    const addLink = useLibraryStore((s) => s.addLink);
    return async (data: LinkInput) => {
        const res = await create({ data });
        addLink({
            code: res.code,
            title: data.title?.trim() || null,
            task: data.task,
            createdAt: Date.now(),
            expiresAt: res.expiresAt ? Date.parse(res.expiresAt) : null,
            protected: !!data.password,
            ownerToken: res.ownerToken,
            format: data.options?.shareFormat,
        });
        return res;
    };
}
