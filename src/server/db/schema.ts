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

export type SharedLink = typeof sharedLinks.$inferSelect;
