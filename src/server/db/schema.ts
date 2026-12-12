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
        /** Opens per UTC day (YYYY-MM-DD → count), for the shortener's 7-day click line. */
        dailyViews: jsonb('daily_views').$type<Record<string, number>>().notNull().default({}),
        revoked: boolean('revoked').notNull().default(false),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        /** Null = never expires. */
        expiresAt: timestamp('expires_at', { withTimezone: true }),
    },
    (t) => [index('shared_links_expires_idx').on(t.expiresAt)],
);

/**
 * A key for the public REST API (/api/v1). Asked for with a name and an email; the email carries a
 * one-time link, and the key is made (and shown once) when that link is opened. Only hashes are kept.
 */
export const apiKeys = jsonTools.table(
    'api_keys',
    {
        id: text('id').primaryKey(),
        name: text('name').notNull(),
        email: text('email').notNull(),
        /** SHA-256 of the one-time confirmation token from the email; cleared once used. */
        confirmTokenHash: text('confirm_token_hash').unique(),
        confirmExpiresAt: timestamp('confirm_expires_at', { withTimezone: true }),
        /** SHA-256 of the key; null until the email link is opened. */
        keyHash: text('key_hash').unique(),
        /** The key's first characters, to tell keys apart ("dtk_3fA9…"). */
        keyPrefix: text('key_prefix'),
        requests: integer('requests').notNull().default(0),
        lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
        revokedAt: timestamp('revoked_at', { withTimezone: true }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index('api_keys_email_idx').on(t.email)],
);

export type ApiKey = typeof apiKeys.$inferSelect;

export type SharedLink = typeof sharedLinks.$inferSelect;
export type NewSharedLink = typeof sharedLinks.$inferInsert;

/** How many times each game on /games has been opened. Only the count is kept, nothing about who. */
export const gamePlays = jsonTools.table('game_plays', {
    game: text('game').primaryKey(),
    plays: integer('plays').notNull().default(0),
});
