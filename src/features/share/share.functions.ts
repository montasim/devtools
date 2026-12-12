import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { sendMail } from '@/server/email/mailer.server';
import { env } from '@/server/env.server';

import { safeDestination } from './destination';
import { contentMail, linkMail, ownLiveLink } from './share-mail.server';

import { rateLimit } from '@/server/rate-limit';

import {
    codeSchema,
    createShareInput,
    designedEmailInput,
    EXPIRY,
    emailContentInput,
    emailInput,
    ownerInput,
    type ShareOptions,
    statsInput,
    unlockInput,
} from './schemas';
import {
    countView,
    findLink,
    findLinks,
    hashPassword,
    insertLink,
    linkState,
    newOwnerToken,
    revokeLink,
    sha256,
    verifyPassword,
} from './share.server';

/** What a viewer receives. Content is only included once the link is open (and unlocked). */
export type SharedView =
    | { status: 'not-found' | 'expired' | 'revoked' }
    | { status: 'locked'; code: string; task: TaskId }
    | {
          status: 'open';
          code: string;
          task: TaskId;
          title: string | null;
          content: string;
          contentB: string | null;
          options: ShareOptions;
          views: number;
          createdAt: string;
          expiresAt: string | null;
          protected: boolean;
      };

const origin = () => {
    try {
        return new URL(getRequest().url).origin;
    } catch {
        return env.BASE_URL;
    }
};

/** Create a read-only link. Returns the owner token — kept only in the creator's browser. */
export const createShare = createServerFn({ method: 'POST' })
    .validator(createShareInput)
    .handler(async ({ data }) => {
        const ttl = EXPIRY[data.expiry];
        // A short link is a redirect: only a safe web address, and not too many per visitor
        let content = data.content;
        if (data.task === 'url-shorten') {
            const address =
                getRequest().headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
            if (!rateLimit(`${address}:url-shorten`, { limit: 30, windowMs: 10 * 60_000 }).success)
                throw new Error('Too many short links for now — try again in a few minutes.');
            const checked = safeDestination(data.content);
            if ('error' in checked) throw new Error(checked.error);
            content = checked.url;
        }
        const ownerToken = newOwnerToken();
        const row = await insertLink({
            task: data.task,
            title: data.title || null,
            content,
            contentB: TASKS[data.task].twoInputs ? (data.contentB ?? '') : null,
            options: data.options,
            passwordHash:
                data.password && data.task !== 'url-shorten'
                    ? await hashPassword(data.password)
                    : null,
            ownerTokenHash: sha256(ownerToken),
            expiresAt: ttl ? new Date(Date.now() + ttl) : null,
        });
        return {
            code: row.code,
            url: `${origin()}/${row.code}`,
            ownerToken,
            expiresAt: row.expiresAt?.toISOString() ?? null,
        };
    });

function openView(link: NonNullable<Awaited<ReturnType<typeof findLink>>>): SharedView {
    return {
        status: 'open',
        code: link.code,
        task: link.task as TaskId,
        title: link.title,
        content: link.content,
        contentB: link.contentB,
        options: link.options,
        views: link.views + 1,
        createdAt: link.createdAt.toISOString(),
        expiresAt: link.expiresAt?.toISOString() ?? null,
        protected: !!link.passwordHash,
    };
}

/** Read a link for viewing. Counts a view only when the content is actually shown. */
export const getShare = createServerFn({ method: 'GET' })
    .validator(codeSchema)
    .handler(async ({ data: code }): Promise<SharedView> => {
        const link = await findLink(code);
        if (!link) return { status: 'not-found' };
        const state = linkState(link);
        if (state !== 'live') return { status: state };
        if (link.passwordHash) return { status: 'locked', code, task: link.task as TaskId };
        await countView(code);
        return openView(link);
    });

/** Unlock a password-protected link. A wrong password returns `{ ok: false }`. */
export const unlockShare = createServerFn({ method: 'POST' })
    .validator(unlockInput)
    .handler(async ({ data }): Promise<{ ok: true; view: SharedView } | { ok: false }> => {
        const link = await findLink(data.code);
        if (!link || linkState(link) !== 'live' || !link.passwordHash) return { ok: false };
        if (!(await verifyPassword(data.password, link.passwordHash))) return { ok: false };
        await countView(data.code);
        return { ok: true, view: openView(link) };
    });

/** Stop a link from opening. Only the creator (holder of the owner token) can. */
export const revokeShare = createServerFn({ method: 'POST' })
    .validator(ownerInput)
    .handler(async ({ data }) => {
        const link = await findLink(data.code);
        if (!link || link.ownerTokenHash !== sha256(data.ownerToken))
            throw new Error('You can only revoke links you created on this device.');
        await revokeLink(data.code);
        return { revoked: true };
    });

/** Views and status for the links listed in My library. */
export const getLinkStats = createServerFn({ method: 'POST' })
    .validator(statsInput)
    .handler(async ({ data }) => {
        if (!data.codes.length) return [];
        const rows = await findLinks(data.codes);
        return rows.map((r) => ({
            code: r.code,
            views: r.views,
            days: lastDays(r.dailyViews, 7),
            state: linkState(r),
            expiresAt: r.expiresAt?.toISOString() ?? null,
        }));
    });

/** Email the link to someone (Resend). Owner-only, so the app can't be used to send mail for others. */
export const emailShare = createServerFn({ method: 'POST' })
    .validator(emailInput)
    .handler(async ({ data }) => {
        const mail = linkMail(await ownLiveLink(data.code, data.ownerToken), origin(), data.note);
        await sendMail({ to: data.to, ...mail });
        return { sent: true };
    });

/** Email the content itself — no link, nothing stored. Small and rate-limited, so it can't be used for spam. */
export const emailContent = createServerFn({ method: 'POST' })
    .validator(emailContentInput)
    .handler(async ({ data }) => {
        const address =
            getRequest().headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
        if (!rateLimit(`${address}:email-content`, { limit: 5, windowMs: 10 * 60_000 }).success)
            throw new Error('Too many emails for now — try again in a few minutes.');
        await sendMail({ to: data.to, ...contentMail(data) });
        return { sent: true };
    });

/**
 * The same designed email, rendered for copying into your own Gmail or Outlook draft (a compose
 * link can only carry plain text, but a pasted email keeps its design). Nothing is sent.
 */
export const designedEmail = createServerFn({ method: 'POST' })
    .validator(designedEmailInput)
    .handler(async ({ data }) => {
        const mail =
            data.kind === 'link'
                ? linkMail(await ownLiveLink(data.code, data.ownerToken), origin(), data.note)
                : contentMail(data);
        return { html: mail.html, text: mail.text, subject: mail.subject };
    });

/** The last `n` UTC days' counts, oldest first (days with no opens are 0). */
export function lastDays(daily: Record<string, number>, n: number, now = Date.now()): number[] {
    return Array.from({ length: n }, (_, i) => {
        const day = new Date(now - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10);
        return daily[day] ?? 0;
    });
}
