/**
 * Tasks the AI Workspace runs that have no REST endpoint (AGENTS.md exceptions): the text-by-meaning
 * tasks, whose model runs in the browser, and Browser Info, which describes this device. Written as
 * endpoints so the chat ranks, reads settings and runs them like every other tool task; they are
 * not in API_ENDPOINTS, so no API serves them.
 */
import { z } from 'zod';

import { meaningIssue, meaningReport, type MeaningTask } from '@/features/ai/meaning-run';
import { CLOSENESS, type Closeness, meaningLines } from '@/features/ai/meaning-text';
import {
    type Engine,
    ENGINES,
    type Language,
    LANGUAGE_CODES,
    LANGUAGES,
    translate,
} from '@/features/ai/translate';
import type { Endpoint } from '@/features/api/endpoint';
import { deviceInfo, deviceText } from '@/features/developer/device-info';
import type { TaskResult } from '@/features/json/tasks/run-task';
import { TASKS, type ToolId } from '@/features/json/tasks/registry';
import type { Report } from '@/features/security/components/security-workspace';

const textResult = (text: string, filename: string, meta?: string): TaskResult => ({
    view: { kind: 'code', text, language: 'text', wrap: true },
    copy: text,
    filename,
    mime: 'text/plain',
    meta,
});

/** The page's cards as text: each card's label and detail, then its lines. */
const cardsText = (report: Report) =>
    report.cards
        .map((c) =>
            [[c.label, c.detail].filter(Boolean).join(' · '), c.text].filter(Boolean).join('\n'),
        )
        .join(report.cards.some((c) => c.text) ? '\n\n' : '\n');

const NOTHING: Record<MeaningTask, string> = {
    'text-meaning-group': 'No lines to group.',
    'text-meaning-similar':
        'No two lines are this alike. Set Closeness to Loose to see looser matches.',
    'text-meaning-phrases':
        'The text has no words to pick from. Paste sentences rather than numbers or symbols.',
};

const closeness = z.enum(CLOSENESS).default('Balanced').describe('Closeness');
const LINES = [
    'The app crashes when I open it',
    'It keeps crashing on start',
    'Please add a dark mode',
    'A dark theme would be nice',
].join('\n');

/** The page's own name and description: what the chat shows and the search model reads. */
const named = (task: MeaningTask | 'developer-browser' | 'text-translate') => ({
    task,
    slug: TASKS[task].slug,
    summary: TASKS[task].label,
    description: TASKS[task].description,
});

function meaning(task: MeaningTask, options: z.ZodObject, input: string): Endpoint {
    return {
        ...named(task),
        input: 'text',
        inputAbout:
            task === 'text-meaning-phrases'
                ? 'An article, notes or a description'
                : 'One item per line',
        options,
        run: async (o, text) => {
            const issue = meaningIssue(task, text);
            if (issue) throw new Error(issue);
            if (task !== 'text-meaning-phrases' && meaningLines(text).length < 2)
                throw new Error('Paste at least two lines, one item per line.');
            const report = await meaningReport(task, text, {
                closeness: (o.closeness ?? 'Balanced') as Closeness,
                count: Number(o.count ?? 10),
            });
            return textResult(
                report.cards.length ? cardsText(report) : NOTHING[task],
                `${task.slice(5)}.txt`,
                report.summary,
            );
        },
        shape: () => ({}),
        example: { body: { input }, result: {} },
    };
}

// Language names, so "into Spanish" reads as a setting
const NAMES = LANGUAGE_CODES.map((code) => LANGUAGES[code]) as [string, ...string[]];
const codeOf = (name: string) => LANGUAGE_CODES.find((code) => LANGUAGES[code] === name);

/** Text → Translate. The chat never starts the model's download: the page's button names its size. */
const translateEndpoint: Endpoint = {
    ...named('text-translate'),
    input: 'text',
    inputAbout: 'The text to translate',
    options: z.object({
        to: z.enum(NAMES).default('English').describe('To'),
        from: z
            .enum(['Detect', ...NAMES])
            .default('Detect')
            .describe('From'),
        engine: z.enum(ENGINES).default('Automatic').describe('Engine'),
    }),
    run: async (o, text) => {
        const done = await translate(
            text,
            {
                from: (codeOf(String(o.from)) ?? 'auto') as Language | 'auto',
                to: (codeOf(String(o.to)) ?? 'en') as Language,
                engine: o.engine as Engine,
            },
            { allowDownload: false },
        );
        const by = done.by === 'browser' ? 'the browser’s translator' : 'M2M100';
        return textResult(
            done.text,
            'translation.txt',
            `${LANGUAGES[done.from]} → ${LANGUAGES[done.to]}, by ${by}`,
        );
    },
    shape: () => ({}),
    example: {
        body: { input: 'Good morning', options: { to: 'Spanish' } },
        result: {},
        varies: true,
    },
};

export const CHAT_ENDPOINTS: Partial<Record<ToolId, Endpoint[]>> = {
    text: [
        translateEndpoint,
        meaning('text-meaning-group', z.object({ closeness }), LINES),
        meaning('text-meaning-similar', z.object({ closeness }), LINES),
        meaning(
            'text-meaning-phrases',
            z.object({ count: z.enum(['5', '10', '15']).default('10').describe('Phrases') }),
            'Solar panels on the roof cut our power bill by half. The rooftop solar system paid for itself in six years.',
        ),
    ],
    'developer-reference': [
        {
            ...named('developer-browser'),
            input: 'none',
            options: z.object({}),
            run: () => textResult(deviceText(deviceInfo()), 'browser.txt'),
            shape: () => ({}),
            example: { body: {}, result: {}, varies: true },
        },
    ],
};
