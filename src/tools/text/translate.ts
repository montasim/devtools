import { z } from 'zod';

import { plainAdvice } from '@/lib/plain-reason';
import { countOf } from '@/lib/text-tools';
import {
    browserPackNeeds,
    browserTranslator,
    LANGUAGES,
    TRANSLATION_NEED,
    translateInBrowser,
    translateWithModel,
    type Language,
} from '@/lib/translate';
import { defineTool, ToolError } from '@/tools/define';

const NAMES = Object.keys(LANGUAGES) as [Language, ...Language[]];

const options = z.object({
    from: z.enum(NAMES).default('English').describe('The language of the text'),
    to: z.enum(NAMES).default('Spanish').describe('The language to translate into'),
    engine: z
        .enum(['Browser', 'Downloaded model'])
        .default('Browser')
        .describe(
            'Browser uses the browser’s built-in translator; Downloaded model runs a translation model on the device',
        ),
});

const NO_BROWSER =
    'This browser has no built-in translator for this pair. Choose Downloaded model as the engine.';

export const translator = defineTool({
    id: 'translator',
    description:
        'Translate text between 34 languages on the device, line by line, with the browser’s built-in translator or a downloaded translation model. The text is never sent to a server.',
    input: 'text',
    output: 'text',
    options,
    effects: 'none',
    runsIn: 'model',
    models: (chosen) =>
        chosen.from === chosen.to
            ? []
            : chosen.engine === 'Browser'
              ? browserPackNeeds(chosen.from, chosen.to)
              : [TRANSLATION_NEED],
    modelFallback: { label: 'Use Browser instead', values: { engine: 'Browser' } },
    run: async (text: string, chosen, context) => {
        const lines = text.split(/\r?\n/);
        if (!text.trim())
            throw new ToolError('Nothing to translate', 'The input is empty. Paste or type text.');
        if (chosen.from === chosen.to)
            throw new ToolError(
                'Same language',
                'From and To are the same. Choose another language in To.',
            );
        const filled = lines.filter((line) => line.trim());
        const place = (done: string[]) => {
            let next = 0;
            return lines.map((line) => (line.trim() ? (done[next++] ?? '') : line)).join('\n');
        };
        if (chosen.engine === 'Browser') {
            const api = browserTranslator();
            if (!api) throw new ToolError('Language not available', NO_BROWSER);
            const done = await translateInBrowser(
                api,
                filled,
                chosen.from,
                chosen.to,
                context,
            ).catch((cause: unknown) => {
                throw new ToolError(
                    'Couldn’t start the translator',
                    `${cause instanceof Error ? cause.message : String(cause)} Click the page and try again, or choose Downloaded model.`,
                );
            });
            if (!done) throw new ToolError('Language not available', NO_BROWSER);
            return place(done);
        }
        try {
            return place(await translateWithModel(filled, chosen.from, chosen.to, context));
        } catch (cause) {
            throw new ToolError(
                'Couldn’t load the model',
                `The translation model (M2M100, about 632 MB) downloads once for all 34 languages and then runs on this device. ${cause instanceof Error ? plainAdvice(cause.message) : ''}`.trim(),
            );
        }
    },
    summary: (_, chosen, text) => [
        `${chosen.from} → ${chosen.to}`,
        countOf(text.split(/\r?\n/).filter((line) => line.trim()).length, 'line'),
        chosen.engine === 'Browser' ? 'Browser’s built-in translator' : 'Downloaded model',
    ],
    downloads: ['Text'],
    emailText: (text: string) => text,
    examples: [],
});
