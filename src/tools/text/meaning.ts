import { z } from 'zod';

import {
    groupByMeaning,
    keyPhrases,
    MEANING_MAX_LINES,
    meaningLines,
    phraseCandidates,
    similarPairs,
    textChunks,
} from '@/lib/meaning';
import { plainAdvice } from '@/lib/plain-reason';
import { embedSentences, MEANING_NEED } from '@/lib/sentence-model';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError, type RunContext } from '@/tools/define';

const closeness = z.object({
    closeness: z
        .enum(['Loose', 'Balanced', 'Close'])
        .default('Balanced')
        .describe('How alike lines must be: Loose, Balanced or Close'),
});

const common = {
    input: 'text' as const,
    output: 'text' as const,
    effects: 'none' as const,
    runsIn: 'worker' as const,
    models: () => [MEANING_NEED],
    downloads: ['Text'],
    emailText: (text: string) => text,
    examples: [],
};

function linesOf(text: string) {
    const lines = meaningLines(text);
    if (!lines.length)
        throw new ToolError('Nothing to compare', 'The input is empty. Paste one idea per line.');
    if (lines.length > MEANING_MAX_LINES)
        throw new ToolError(
            'Too many lines',
            `Use up to ${MEANING_MAX_LINES.toLocaleString('en')} lines at a time; this has ${lines.length.toLocaleString('en')}.`,
        );
    return lines;
}

async function vectors(texts: string[], context: RunContext, place: string) {
    try {
        return await embedSentences(texts, context.progress, place);
    } catch (cause) {
        throw new ToolError(
            'Couldn’t load the model',
            `The meaning model downloads once (about 24 MB) and then runs on this device. ${cause instanceof Error ? plainAdvice(cause.message) : ''}`.trim(),
        );
    }
}

export const groupLinesByMeaning = defineTool({
    ...common,
    id: 'group-lines-by-meaning',
    description:
        'Group lines that mean similar things, even with different words, using a small model on the device. Each group is named by its most typical line.',
    options: closeness,
    run: async (text: string, options, context) => {
        const lines = linesOf(text);
        const groups = groupByMeaning(
            lines,
            await vectors(lines, context, 'group-lines-by-meaning'),
            options.closeness,
        );
        return groups
            .flatMap((group) => [
                `${group.label} · ${group.lines.length}`,
                ...group.lines.map((line) => `  ${line}`),
            ])
            .join('\n');
    },
    summary: (result: string, options, text) => [
        `${countOf(meaningLines(text).length, 'line')} → ${countOf(result.split('\n').filter((line) => !line.startsWith('  ')).length, 'group')}`,
        options.closeness,
    ],
});

export const findSimilarLines = defineTool({
    ...common,
    id: 'find-similar-lines',
    description:
        'Find pairs of lines that say nearly the same thing, scored by meaning with a small model on the device, closest first.',
    options: closeness,
    run: async (text: string, options, context) => {
        const lines = linesOf(text);
        const pairs = similarPairs(
            lines,
            await vectors(lines, context, 'find-similar-lines'),
            options.closeness,
        );
        if (!pairs.length)
            throw new ToolError(
                'No similar lines',
                options.closeness === 'Loose'
                    ? 'No two lines are alike, even at Loose.'
                    : 'No two lines are this alike. Set Closeness to Loose to see looser matches.',
            );
        return pairs
            .flatMap((pair, index) => [
                ...(index ? [''] : []),
                `${String(pair.score).padStart(3)}%  ${pair.a}`,
                `      ${pair.b}`,
            ])
            .join('\n');
    },
    summary: (result: string, options) => [
        countOf(result.split('\n').filter((line) => /^\s*\d+%/.test(line)).length, 'pair'),
        options.closeness,
    ],
});

export const keyPhraseExtractor = defineTool({
    ...common,
    id: 'key-phrase-extractor',
    description:
        'Pick the phrases that best say what a text is about, chosen by meaning with a small model on the device so they don’t repeat each other.',
    options: z.object({
        count: z.enum(['5', '10', '15']).default('10').describe('How many phrases to find'),
    }),
    run: async (text: string, options, context) => {
        const candidates = phraseCandidates(text);
        const chunks = textChunks(text);
        if (!candidates.length || !chunks.length)
            throw new ToolError('No phrases found', 'Paste a few sentences of text.');
        const all = await vectors([...candidates, ...chunks], context, 'key-phrase-extractor');
        const split = candidates.length * 384;
        const found = keyPhrases(
            candidates,
            all.subarray(0, split),
            all.subarray(split),
            chunks.length,
            Number(options.count),
        );
        const width = Math.max(...found.map((phrase) => phrase.phrase.length)) + 2;
        return found
            .map((phrase) => `${phrase.phrase.padEnd(width)}${String(phrase.score).padStart(3)}%`)
            .join('\n');
    },
    summary: (result: string, _, text) => [
        `${countOf(result.split('\n').length, 'phrase')} from ${countOf(textChunks(text).length, 'sentence')}`,
    ],
});
