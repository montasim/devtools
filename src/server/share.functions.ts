import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

import { destinationOf, SHORT_TASK } from '@/lib/short-links';
import { guardShare, safeOldLink, SHARED_SECRETS, type SharedSecrets } from '@/lib/share-secrets';
import { currentToolId } from '@/lib/tool-renames';
import { env } from '@/server/env.server';
import {
    codeSchema,
    createShareInput,
    EXPIRY,
    ownerInput,
    shortenInput,
    statsInput,
    shareHref,
    unlockInput,
} from '@/server/share-inputs';
import {
    countClick,
    countView,
    findLink,
    forgetSecrets,
    hashPassword,
    insertLink,
    linkState,
    newOwnerToken,
    revokeLink,
    sha256,
    statsFor,
    verifyPassword,
} from '@/server/share.server';
import type { SharedLink } from '@/server/db/schema';
import { sharedLimit } from '@/server/shared-limit.server';
import { TOOLS } from '@/tools/index';

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type Missing = { status: 'not-found' };

export type SharedView =
    | { status: 'not-found' | 'expired' | 'revoked' }
    | { status: 'away'; url: string }
    | { status: 'locked'; code: string; tool: string }
    | {
          status: 'open';
          code: string;
          tool: string;
          title: string | null;
          content: string;
          options: Record<string, Json>;
          secrets?: SharedSecrets;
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
        if (!(await sharedLimit(`${caller()}:share`, 30, 10 * 60_000)).success)
            throw new Error('Too many links for now. Try again in a few minutes.');
        const ttl = EXPIRY[data.expiry];
        const ownerToken = newOwnerToken();
        const safe = guardShare(tool, data);
        const row = await insertLink({
            task: data.tool,
            title: data.title || null,
            content: safe.content,
            options: {
                ...tool.options.parse(safe.options),
                ...(safe.secrets ? { [SHARED_SECRETS]: safe.secrets } : {}),
            },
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

function openView(link: SharedLink): SharedView {
    const { [SHARED_SECRETS]: kept, ...stored } = link.options;
    const given = {
        content: link.content,
        options: stored,
        secrets: kept as SharedSecrets | undefined,
    };
    const tool = TOOLS[currentToolId(link.task)];
    const { content, options, secrets } = tool ? safeOldLink(tool, given) : given;
    return {
        status: 'open',
        code: link.code,
        tool: link.task,
        title: link.title,
        content,
        options: options as Record<string, Json>,
        ...(secrets ? { secrets } : {}),
        views: link.views + 1,
        createdAt: link.createdAt.toISOString(),
        expiresAt: link.expiresAt?.toISOString() ?? null,
        locked: Boolean(link.passwordHash),
    };
}

async function leave(link: SharedLink): Promise<{ status: 'away'; url: string } | Missing> {
    const to = destinationOf(link.content);
    if ('problem' in to) return { status: 'not-found' };
    await countClick(link.code);
    return { status: 'away', url: to.url };
}

export const openCode = createServerFn({ method: 'GET' })
    .validator(codeSchema)
    .handler(async ({ data }) => {
        const link = await findLink(data);
        if (!link) return { status: 'not-found' as const };
        return link.task === SHORT_TASK && linkState(link) === 'live'
            ? leave(link)
            : { status: 'shared' as const };
    });

export const getShare = createServerFn({ method: 'GET' })
    .validator(codeSchema)
    .handler(async ({ data: code }): Promise<SharedView> => {
        const link = await findLink(code);
        if (!link) return { status: 'not-found' };
        const state = linkState(link);
        if (state !== 'live') {
            await forgetSecrets(link);
            return { status: state };
        }
        if (link.task === SHORT_TASK) return leave(link);
        if (link.passwordHash) return { status: 'locked', code, tool: link.task };
        await countView(code);
        return openView(link);
    });

export const shortenLink = createServerFn({ method: 'POST' })
    .validator(shortenInput)
    .handler(async ({ data }) => {
        const to = destinationOf(data.url);
        if ('problem' in to) throw new Error(to.problem);
        if (!(await sharedLimit(`${caller()}:shorten`, 30, 10 * 60_000)).success)
            throw new Error('Too many links for now. Try again in a few minutes.');
        const ttl = EXPIRY[data.expiry];
        const ownerToken = newOwnerToken();
        const row = await insertLink({
            task: SHORT_TASK,
            content: to.url,
            ownerTokenHash: sha256(ownerToken),
            expiresAt: ttl ? new Date(Date.now() + ttl) : null,
        });
        return {
            code: row.code,
            url: `${origin()}/${row.code}`,
            href: to.url,
            ownerToken,
            madeAt: row.createdAt.toISOString(),
            expiresAt: row.expiresAt?.toISOString() ?? null,
        };
    });

export const linkStats = createServerFn({ method: 'POST' })
    .validator(statsInput)
    .handler(({ data }) => statsFor(data));

export const unlockShare = createServerFn({ method: 'POST' })
    .validator(unlockInput)
    .handler(async ({ data }): Promise<{ ok: true; view: SharedView } | { ok: false }> => {
        if (!(await sharedLimit(`${caller()}:unlock`, 10, 60_000)).success) return { ok: false };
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
        await forgetSecrets(link);
        return { revoked: true };
    });
