/**
 * Tasks the AI Workspace runs that have no REST endpoint (AGENTS.md exceptions): the text-by-meaning
 * tasks, whose model runs in the browser, and Browser Info, which describes this device. Written as
 * endpoints so the chat ranks, reads settings and runs them like every other tool task; they are
 * not in API_ENDPOINTS, so no API serves them.
 */
import { z } from 'zod';

import { meaningIssue, meaningReport, type MeaningTask } from '@/features/ai/meaning-run';
import { CLOSENESS, type Closeness, meaningLines } from '@/features/ai/meaning-text';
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
const named = (task: MeaningTask | 'developer-browser') => ({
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

export const CHAT_ENDPOINTS: Partial<Record<ToolId, Endpoint[]>> = {
    text: [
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
