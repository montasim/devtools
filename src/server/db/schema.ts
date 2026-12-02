import { boolean, index, integer, jsonb, pgSchema, text, timestamp } from 'drizzle-orm/pg-core';

import type { ShareOptions } from '../../features/share/schemas';

/** Everything for the JSON tools lives in its own schema, apart from the main app's tables. */
export const jsonTools = pgSchema('json_tools');

/** A read-only shared copy of a workspace (or a Compare) behind a short code. */
export const sharedLinks = jsonTools.table(
    'shared_links',
    {
        code: text('code').primaryKey(),
        task: text('task').notNull(),
        title: text('title'),
        content: text('content').notNull(),
        /** Compare only: the changed version (B). */
        contentB: text('content_b'),
        /** Task options at the time of sharing (indent, sort keys, compare filters…). */
        options: jsonb('options').$type<ShareOptions>().notNull().default({}),
        /** scrypt hash (`salt:hash`) when the link is password-protected. */
        passwordHash: text('password_hash'),
        /** SHA-256 of the owner token kept in the creator's browser; needed to revoke. */
        ownerTokenHash: text('owner_token_hash').notNull(),
        views: integer('views').notNull().default(0),
        revoked: boolean('revoked').notNull().default(false),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        /** Null = never expires. */
        expiresAt: timestamp('expires_at', { withTimezone: true }),
    },
    (t) => [index('shared_links_expires_idx').on(t.expiresAt)],
);

export type SharedLink = typeof sharedLinks.$inferSelect;
export type NewSharedLink = typeof sharedLinks.$inferInsert;
