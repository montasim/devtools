import { z } from 'zod';

import type { TaskResult } from '@/features/json/tasks/run-task';
import {
    checkEntry,
    type EmailList,
    LIST_SIZE,
    loadList,
    readEntries,
} from '@/features/utilities/email-lists';

import { type Endpoint, noOptions, type Ran } from './endpoint';

/**
 * The REST API of the Email tools (/api/v1/tools/<tool>/<slug>): temp email, free email and spam
 * words. Each runs the page's own check (email-lists.ts, spam.ts); the lists load on first call.
 */

const carrying = <T>(copy: string, filename: string, data: T) =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime: 'text/plain',
        data,
    }) as TaskResult & { data: T };
const dataOf = <T>(r: Ran) => (r.result as TaskResult & { data: T }).data;
const asData = (r: Ran) => dataOf<object>(r);

/** Most addresses or domains in one call (the page has no limit; a request should). */
const MAX_ENTRIES = 1000;

const lists: Partial<Record<EmailList, Set<string>>> = {};
function emailCheck(list: EmailList, flag: 'disposable' | 'free'): Endpoint['run'] {
    return (_o, input) => {
        const domains = lists[list];
        if (!domains) throw new Error('The list is still loading; try again.');
        const entries = readEntries(input);
        if (!entries.length) throw new Error('Send one or more addresses or domains.');
        if (entries.length > MAX_ENTRIES)
            throw new Error(`Send at most ${MAX_ENTRIES} addresses or domains at a time.`);
        const results = entries.map(
            (e): Record<string, unknown> & { input: string; valid: boolean } => {
                const c = checkEntry(e, domains);
                return {
                    input: c.input,
                    domain: c.domain,
                    valid: c.status !== 'invalid',
                    [flag]: c.status === 'listed',
                    ...(c.match && c.match !== c.domain && { matched: c.match }),
                };
            },
        );
        const yes = results.filter((r) => r[flag]).length;
        return carrying(
            results
                .map((r) => `${r.input}\t${!r.valid ? 'not an address' : r[flag] ? flag : 'clear'}`)
                .join('\n'),
            `${list}-email-check.txt`,
            {
                count: results.length,
                [flag]: yes,
                invalid: results.filter((r) => !r.valid).length,
                results,
            },
        );
    };
}
const ADDRESSES =
    'Addresses or domains, one per line (commas, semicolons and spaces also separate)';

export const TEMP_EMAIL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'temp-email-check',
        summary: 'Check',
        description: `Whether addresses or domains are disposable (temporary inboxes), against ${LIST_SIZE.temp.toLocaleString('en')} known domains; a subdomain counts as its parent. Up to ${MAX_ENTRIES} at a time.`,
        input: 'text',
        inputAbout: ADDRESSES,
        options: noOptions,
        ready: async () => {
            lists.temp ??= await loadList('temp');
        },
        run: emailCheck('temp', 'disposable'),
        shape: asData,
        example: {
            body: { input: 'someone@mailinator.com\nme@a.10minutemail.com\nhello@github.com' },
            result: {
                count: 3,
                disposable: 2,
                invalid: 0,
                results: [
                    {
                        input: 'someone@mailinator.com',
                        domain: 'mailinator.com',
                        valid: true,
                        disposable: true,
                    },
                    {
                        input: 'me@a.10minutemail.com',
                        domain: 'a.10minutemail.com',
                        valid: true,
                        disposable: true,
                        matched: '10minutemail.com',
                    },
                    {
                        input: 'hello@github.com',
                        domain: 'github.com',
                        valid: true,
                        disposable: false,
                    },
                ],
            },
        },
    },
];

export const FREE_EMAIL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'free-email-check',
        summary: 'Check',
        description: `Whether addresses or domains are free providers (Gmail, Outlook, Yahoo…) rather than a company’s own, against ${LIST_SIZE.free.toLocaleString('en')} known domains. Up to ${MAX_ENTRIES} at a time.`,
        input: 'text',
        inputAbout: ADDRESSES,
        options: noOptions,
        ready: async () => {
            lists.free ??= await loadList('free');
        },
        run: emailCheck('free', 'free'),
        shape: asData,
        example: {
            body: { input: 'someone@gmail.com\nceo@stripe.com' },
            result: {
                count: 2,
                free: 1,
                invalid: 0,
                results: [
                    { input: 'someone@gmail.com', domain: 'gmail.com', valid: true, free: true },
                    { input: 'ceo@stripe.com', domain: 'stripe.com', valid: true, free: false },
                ],
            },
        },
    },
];

// ---------- Spam words ----------

type Spam = typeof import('@/features/utilities/spam');
let spam: Spam | undefined;
const loadSpam = async () => {
    spam ??= await import('@/features/utilities/spam');
};
const spamList = () => {
    if (!spam) throw new Error('The word list is still loading; try again.');
    return spam;
};
// Kept here so the schema needs no data (checked against the list by check-api)
const SPAM_CATEGORIES = [
    'Business Opportunity',
    'Call to Action',
    'Discount / Pricing',
    'Financial',
    'Free / Giveaway',
    'Guarantee / Risk-free',
    'Health / Pharma',
    'Marketing',
    'Money / Income',
    'Spam / Legal',
    'Urgency',
    'General',
] as const;

export const SPAM_WORDS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'spam-check',
        summary: 'Check',
        description:
            'The words and phrases in your copy that spam filters watch for: each with its category and how often, where it is, and the risk (none, low, medium or high).',
        input: 'text',
        inputAbout: 'The email or copy to check',
        options: noOptions,
        ready: loadSpam,
        run: (_o, input) => {
            const { findSpam, spamRisk, spamTally } = spamList();
            const hits = findSpam(input);
            const risk = input.trim() ? spamRisk(hits, input) : 'none';
            const words = spamTally(hits);
            return carrying(
                [
                    `Spam risk: ${risk}`,
                    ...words.map((w) => `${w.word} (${w.category}) × ${w.count}`),
                ].join('\n'),
                'spam-check.txt',
                { risk, found: hits.length, words, hits },
            );
        },
        shape: asData,
        example: {
            body: { input: 'Act now! This is a free gift, 100% guaranteed.' },
            result: {
                risk: 'high',
                found: 4,
                words: [
                    { word: '100%', category: 'General', count: 1 },
                    { word: 'act now', category: 'Urgency', count: 1 },
                    { word: 'free gift', category: 'Free / Giveaway', count: 1 },
                    { word: 'guaranteed', category: 'Guarantee / Risk-free', count: 1 },
                ],
                hits: [
                    { start: 0, end: 7, word: 'act now', category: 'Urgency' },
                    { start: 19, end: 28, word: 'free gift', category: 'Free / Giveaway' },
                    { start: 30, end: 34, word: '100%', category: 'General' },
                    { start: 35, end: 45, word: 'guaranteed', category: 'Guarantee / Risk-free' },
                ],
            },
        },
    },
    {
        slug: 'words',
        task: 'spam-browse',
        summary: 'Words',
        description:
            'Every trigger phrase on the list with its category, or those containing what you send. Leave input out for all of them.',
        input: 'text',
        inputAbout: 'Part of a phrase, like “free”',
        optionalInput: true,
        options: z.object({
            category: z
                .enum(['all', ...SPAM_CATEGORIES])
                .default('all')
                .describe(`Only this category: all, ${SPAM_CATEGORIES.join(', ')}`),
            limit: z
                .number()
                .int()
                .min(1)
                .max(1000)
                .default(1000)
                .describe('Most phrases to send back (1–1000); total still counts them all'),
            offset: z
                .number()
                .int()
                .min(0)
                .default(0)
                .describe(
                    'Phrases to skip first, for the next page (next gives it; null on the last page)',
                ),
        }),
        ready: loadSpam,
        run: (o, input) => {
            const { SPAM_WORDS, spamWordMatches } = spamList();
            const q = input.trim().toLowerCase();
            const words = SPAM_WORDS.filter(
                (w) =>
                    (!q || spamWordMatches(w, q)) &&
                    (o.category === 'all' || w.category === o.category),
            );
            const from = o.offset as number;
            const to = from + (o.limit as number);
            const page = words.slice(from, to);
            return carrying(
                page.map((w) => `${w.word}\t${w.category}`).join('\n'),
                'spam-words.txt',
                { total: words.length, next: to < words.length ? to : null, words: page },
            );
        },
        shape: asData,
        example: {
            body: { input: 'guarantee' },
            result: {
                total: 7,
                next: null,
                words: [
                    { word: 'Guarantee', category: 'Guarantee / Risk-free' },
                    { word: 'Guaranteed', category: 'Guarantee / Risk-free' },
                    { word: 'Guaranteed deposit', category: 'Guarantee / Risk-free' },
                    { word: 'Guaranteed income', category: 'Money / Income' },
                    { word: 'Guaranteed payment', category: 'Guarantee / Risk-free' },
                    { word: 'One hundred percent guaranteed', category: 'Money / Income' },
                    { word: 'Satisfaction guaranteed', category: 'Guarantee / Risk-free' },
                ],
            },
        },
    },
];
