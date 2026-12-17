import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

import { env } from '@/server/env.server';
import {
    codeSchema,
    createShareInput,
    EXPIRY,
    ownerInput,
    shareHref,
    unlockInput,
} from '@/server/share-inputs';
import {
    countView,
    findLink,
    hashPassword,
    insertLink,
    linkState,
    newOwnerToken,
    revokeLink,
    sha256,
    verifyPassword,
} from '@/server/share.server';
import type { SharedLink } from '@/server/db/schema';
import { rateLimit } from '@/server/rate-limit';
import { TOOLS } from '@/tools/index';

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type SharedView =
    | { status: 'not-found' | 'expired' | 'revoked' }
    | { status: 'locked'; code: string; tool: string }
    | {
          status: 'open';
          code: string;
          tool: string;
          title: string | null;
          content: string;
          options: Record<string, Json>;
          views: number;
          createdAt: string;
          expiresAt: string | null;
          locked: boolean;
      };

const origin = () => {
    try {
        return new URL(getRequest().url).origin;
    } catch {
        return env().BASE_URL;
    }
};

const caller = () => getRequest().headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

export const createShare = createServerFn({ method: 'POST' })
    .validator(createShareInput)
    .handler(async ({ data }) => {
        const tool = TOOLS[data.tool];
        if (!tool) throw new Error('This tool can’t be shared yet.');
        if (tool.effects === 'secret') throw new Error('Results with secrets are never shared.');
        if (!rateLimit(`${caller()}:share`, 30, 10 * 60_000).success)
            throw new Error('Too many links for now. Try again in a few minutes.');
        const ttl = EXPIRY[data.expiry];
        const ownerToken = newOwnerToken();
        const row = await insertLink({
            task: data.tool,
            title: data.title || null,
            content: data.content,
            options: tool.options.parse(data.options),
            passwordHash: data.password ? await hashPassword(data.password) : null,
            ownerTokenHash: sha256(ownerToken),
            expiresAt: ttl ? new Date(Date.now() + ttl) : null,
        });
        return {
            code: row.code,
            url: shareHref(origin(), row.code),
            ownerToken,
            expiresAt: row.expiresAt?.toISOString() ?? null,
        };
    });

const openView = (link: SharedLink): SharedView => ({
    status: 'open',
    code: link.code,
    tool: link.task,
    title: link.title,
    content: link.content,
    options: link.options as Record<string, Json>,
    views: link.views + 1,
    createdAt: link.createdAt.toISOString(),
    expiresAt: link.expiresAt?.toISOString() ?? null,
    locked: Boolean(link.passwordHash),
});

export const getShare = createServerFn({ method: 'GET' })
    .validator(codeSchema)
    .handler(async ({ data: code }): Promise<SharedView> => {
        const link = await findLink(code);
        if (!link) return { status: 'not-found' };
        const state = linkState(link);
        if (state !== 'live') return { status: state };
        if (link.passwordHash) return { status: 'locked', code, tool: link.task };
        await countView(code);
        return openView(link);
    });

export const unlockShare = createServerFn({ method: 'POST' })
    .validator(unlockInput)
    .handler(async ({ data }): Promise<{ ok: true; view: SharedView } | { ok: false }> => {
        if (!rateLimit(`${caller()}:unlock`, 10, 60_000).success) return { ok: false };
        const link = await findLink(data.code);
        if (!link?.passwordHash || linkState(link) !== 'live') return { ok: false };
        if (!(await verifyPassword(data.password, link.passwordHash))) return { ok: false };
        await countView(data.code);
        return { ok: true, view: openView(link) };
    });

export const revokeShare = createServerFn({ method: 'POST' })
    .validator(ownerInput)
    .handler(async ({ data }) => {
        const link = await findLink(data.code);
        if (link?.ownerTokenHash !== sha256(data.ownerToken))
            throw new Error('You can only stop links you created on this device.');
        await revokeLink(data.code);
        return { revoked: true };
    });
