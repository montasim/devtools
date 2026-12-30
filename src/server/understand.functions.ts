import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';

import { MOST_SENT } from '@/lib/online-request';
import { callerOf } from '@/server/caller.server';
import { onlineKey, understandRequest } from '@/server/understand.server';

export const onlineReady = createServerFn({ method: 'GET' }).handler(() => Boolean(onlineKey()));

export const understand = createServerFn({ method: 'POST' })
    .validator(
        z.object({
            request: z.string().trim().min(1).max(MOST_SENT),
            kinds: z.array(z.string().regex(/^[a-z0-9]{1,8}$/)).max(5),
        }),
    )
    .handler(({ data }) =>
        onlineKey()
            ? understandRequest(data.request, data.kinds, callerOf(getRequest()))
            : { busy: true as const },
    );
