import { TASKS, type TaskId, TOOLS } from '@/features/json/tasks/registry';
import { renderContentEmail } from '@/server/email/content-email';
import { renderShareLinkEmail } from '@/server/email/share-link-email';
import { env } from '@/server/env.server';

import { findLink, linkState, sha256 } from './share.server';

type LinkRow = NonNullable<Awaited<ReturnType<typeof findLink>>>;

/** Your own link, still live: anything else is refused (so this can't mail or render others' links). */
export async function ownLiveLink(code: string, ownerToken: string): Promise<LinkRow> {
    const link = await findLink(code);
    if (!link || link.ownerTokenHash !== sha256(ownerToken))
        throw new Error('You can only email links you created on this device.');
    if (linkState(link) !== 'live')
        throw new Error('This link no longer opens, so it can’t be sent.');
    return link;
}

/** The designed email for a shared link; `site` is where the link lives (this request's origin). */
export const linkMail = (link: LinkRow, site: string, note?: string) =>
    renderShareLinkEmail({
        origin: env.BASE_URL,
        url: `${site}/${link.code}`,
        title: link.title,
        taskLabel: TASKS[link.task as TaskId]?.label ?? 'JSON',
        expiresAt: link.expiresAt,
        protectedByPassword: !!link.passwordHash,
        note,
    });

/** The designed email carrying the result itself. */
export const contentMail = (d: {
    task: TaskId;
    title?: string;
    note?: string;
    content: string;
}) => {
    const def = TASKS[d.task];
    return renderContentEmail({
        origin: env.BASE_URL,
        source: `${TOOLS[def.tool].name} · ${def.label}`,
        title: d.title,
        note: d.note,
        content: d.content,
    });
};
