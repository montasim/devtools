import {
    boolean,
    date,
    index,
    integer,
    jsonb,
    pgSchema,
    primaryKey,
    text,
    timestamp,
} from 'drizzle-orm/pg-core';

import type { CaughtRequest } from '@/tools/dev-net/caller';

export const jsonTools = pgSchema('json_tools');

export const sharedLinks = jsonTools.table(
    'shared_links',
    {
        code: text('code').primaryKey(),
        task: text('task').notNull(),
        title: text('title'),
        content: text('content').notNull(),
        contentB: text('content_b'),
        options: jsonb('options').$type<Record<string, unknown>>().notNull().default({}),
        passwordHash: text('password_hash'),
        ownerTokenHash: text('owner_token_hash').notNull(),
        views: integer('views').notNull().default(0),
        revoked: boolean('revoked').notNull().default(false),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
        expiresAt: timestamp('expires_at', { withTimezone: true }),
    },
    (table) => [index('shared_links_expires_idx').on(table.expiresAt)],
);

export const apiKeys = jsonTools.table(
    'api_keys',
    {
        id: text('id').primaryKey(),
        name: text('name').notNull(),
        email: text('email').notNull(),
        confirmTokenHash: text('confirm_token_hash').unique(),
        confirmExpiresAt: timestamp('confirm_expires_at', { withTimezone: true }),
        keyHash: text('key_hash').unique(),
        keyPrefix: text('key_prefix'),
        requests: integer('requests').notNull().default(0),
        lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
        revokedAt: timestamp('revoked_at', { withTimezone: true }),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [index('api_keys_email_idx').on(table.email)],
);

export const toolVisits = jsonTools.table(
    'tool_visits',
    {
        tool: text('tool').notNull(),
        day: date('day').notNull(),
        visits: integer('visits').notNull().default(0),
    },
    (table) => [primaryKey({ columns: [table.tool, table.day] })],
);

export const linkClicks = jsonTools.table(
    'link_clicks',
    {
        code: text('code')
            .notNull()
            .references(() => sharedLinks.code, { onDelete: 'cascade' }),
        day: date('day').notNull(),
        clicks: integer('clicks').notNull().default(0),
    },
    (table) => [primaryKey({ columns: [table.code, table.day] })],
);

export const rateLimits = jsonTools.table('rate_limits', {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
});

export const hookInboxes = jsonTools.table('hook_inboxes', {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const hookRequests = jsonTools.table(
    'hook_requests',
    {
        id: text('id').primaryKey(),
        inbox: text('inbox')
            .notNull()
            .references(() => hookInboxes.id, { onDelete: 'cascade' }),
        caughtAt: timestamp('caught_at', { withTimezone: true }).notNull().defaultNow(),
        request: jsonb('request').$type<CaughtRequest>().notNull(),
    },
    (table) => [index('hook_requests_inbox_idx').on(table.inbox, table.caughtAt)],
);

export type SharedLink = typeof sharedLinks.$inferSelect;
