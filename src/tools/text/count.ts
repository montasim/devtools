import { z } from 'zod';

import { textAnalysis } from '@/lib/text-analysis';
import { countOf, textStats, timeFor } from '@/lib/text-tools';
import { lineTool } from '@/tools/text/line-tool';

const NOTE =
    'Hi team, the launch moved to Friday.\nContact ana@northwind.io or call +44 20 7946 0958.\nDocs: https://northwind.io/docs #launch @sam';

const speed = (label: string, fallback: number) =>
    z.number().int().min(50).max(1000).default(fallback).describe(`${label} in words per minute`);

const SPEEDS = z.object({
    readingSpeed: speed('Reading speed', 200),
    speakingSpeed: speed('Speaking speed', 130),
});

export const textAnalyzer = lineTool({
    id: 'text-analyzer',
    api: ['text', 'analyze'],
    description:
        'Analyze text: words, unique words, characters, sentences, paragraphs and lines; reading and speaking time at the speeds you set; sentence and word length; English readability (Flesch reading ease and grade); and the most used words.',
    options: SPEEDS,
    lines: (lines, options) => textAnalysis(lines, options.readingSpeed, options.speakingSpeed),
    summary: (_, options) =>
        `Reading at ${options.readingSpeed} wpm · speaking at ${options.speakingSpeed} wpm`,
    examples: [
        {
            input: NOTE,
            result: [
                'Counts',
                'Words                 19',
                'Unique words          18 (95%)',
                'Characters            132',
                '  without spaces      114',
                'Sentences             3',
                'Paragraphs            1',
                'Lines                 3 (3 not empty)',
                '',
                'Time',
                'Reading time          6 s at 200 wpm',
                'Speaking time         9 s at 130 wpm',
                '',
                'Sentences and words',
                'Words per sentence    6.3 average · longest 8',
                'Letters per word      3.9 average',
                'Long words            1 (6%) with 7+ letters',
                'Longest word          Contact',
                '',
                'Readability (English)',
                'Reading ease          100 · very easy',
                'School grade          0.6 (Flesch–Kincaid)',
                '',
                'Most used words',
                '  launch              2 times',
            ].join('\n'),
        },
    ],
});

export const wordCounter = lineTool({
    id: 'word-counter',
    api: ['text', 'word-count'],
    description: 'Count all words and the different words in the text.',
    lines: (lines) => {
        const stats = textStats(lines);
        return [countOf(stats.words, 'word'), countOf(stats.unique, 'unique word')];
    },
    summary: (_, __, input) => `${countOf(input.length, 'line')} read`,
    examples: [{ input: NOTE, result: '19 words\n18 unique words' }],
});

export const characterCounter = lineTool({
    id: 'character-counter',
    api: ['text', 'character-count'],
    description: 'Count characters with and without spaces, and lines.',
    lines: (lines) => {
        const stats = textStats(lines);
        return [
            countOf(stats.characters, 'character'),
            `${stats.noSpaces.toLocaleString('en')} without spaces`,
            countOf(stats.lines, 'line'),
        ];
    },
    summary: (_, __, input) => countOf(textStats(input).words, 'word'),
    examples: [{ input: NOTE, result: '132 characters\n114 without spaces\n3 lines' }],
});

export const readingTime = lineTool({
    id: 'reading-time',
    description: 'Estimate how long the text takes to read and to say aloud.',
    options: SPEEDS,
    lines: (lines, options) => {
        const words = textStats(lines).words;
        return [
            `Reading   ${timeFor(words, options.readingSpeed)} at ${options.readingSpeed} wpm`,
            `Speaking  ${timeFor(words, options.speakingSpeed)} at ${options.speakingSpeed} wpm`,
        ];
    },
    summary: (_, __, input) => countOf(textStats(input).words, 'word'),
    examples: [{ input: NOTE, result: 'Reading   6 s at 200 wpm\nSpeaking  9 s at 130 wpm' }],
});

export const sentenceCounter = lineTool({
    id: 'sentence-counter',
    api: ['text', 'sentence-count'],
    description: 'Count sentences and the average number of words in each.',
    lines: (lines) => {
        const stats = textStats(lines);
        return [
            countOf(stats.sentences, 'sentence'),
            ...(stats.sentences
                ? [`${(stats.words / stats.sentences).toFixed(1)} words per sentence`]
                : []),
        ];
    },
    summary: (_, __, input) => countOf(textStats(input).words, 'word'),
    examples: [{ input: NOTE, result: '3 sentences\n6.3 words per sentence' }],
});

export const paragraphCounter = lineTool({
    id: 'paragraph-counter',
    api: ['text', 'paragraph-count'],
    description: 'Count paragraphs: blocks of text separated by an empty line.',
    lines: (lines) => [countOf(textStats(lines).paragraphs, 'paragraph')],
    summary: (_, __, input) => `${countOf(input.length, 'line')} read`,
    examples: [{ input: 'First paragraph.\n\nSecond one.\n\nThird.', result: '3 paragraphs' }],
});

export const lineCounter = lineTool({
    id: 'line-counter',
    api: ['text', 'line-count'],
    description: 'Count lines, how many of them are not empty, and which line is the longest.',
    lines: (lines) => {
        const stats = textStats(lines);
        const longest = lines.reduce(
            (best, line, index) =>
                [...line].length > best.size ? { size: [...line].length, index } : best,
            { size: 0, index: 0 },
        );
        return [
            countOf(stats.lines, 'line'),
            `${stats.filled} not empty`,
            `Longest: line ${longest.index + 1}, ${countOf(longest.size, 'character')}`,
        ];
    },
    summary: (_, __, input) => countOf(textStats(input).words, 'word'),
    examples: [
        {
            input: 'alpha\n\nbeta\ngamma',
            result: '4 lines\n3 not empty\nLongest: line 1, 5 characters',
        },
    ],
});
