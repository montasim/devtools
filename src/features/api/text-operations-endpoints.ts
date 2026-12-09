import { z } from 'zod';

import {
    TEXT_SETTINGS,
    TEXT_SORT_ORDERS,
    textOperationIds,
    textOperations,
    type TextOperationId,
} from '@/features/json/engine/text-operations';
import { TASKS } from '@/features/json/tasks/registry';

import { noOptions, output, type Endpoint } from './endpoint';

const fields = {
    order: z.enum(TEXT_SORT_ORDERS).default(TEXT_SETTINGS.order),
    descending: z.boolean().default(TEXT_SETTINGS.descending),
    seed: z.number().int().min(0).max(0xffffffff).default(TEXT_SETTINGS.seed),
    phraseLength: z.number().int().min(2).max(6).default(TEXT_SETTINGS.phraseLength),
    readingSpeed: z.number().int().min(50).max(1000).default(TEXT_SETTINGS.readingSpeed),
    speakingSpeed: z.number().int().min(50).max(1000).default(TEXT_SETTINGS.speakingSpeed),
};
export const textSettingsSchema = z.object(fields);

const speedOptions = textSettingsSchema.pick({ readingSpeed: true, speakingSpeed: true });
const taskOptions: Partial<Record<TextOperationId, z.ZodObject>> = {
    'text-sort-lines': textSettingsSchema.pick({ order: true, descending: true }),
    'text-shuffle-lines': textSettingsSchema.pick({ seed: true }),
    'text-repeated-phrases': textSettingsSchema.pick({ phraseLength: true }),
    'text-analyze': speedOptions,
    'text-reading-time': speedOptions,
};

const metrics = (values: Record<string, string | number>) =>
    ['Metric\tValue', ...Object.entries(values).map(([key, value]) => key + '\t' + value)].join(
        '\n',
    );
const times = { 'Reading time': '2 sec', 'Speaking time': '2 sec' };
const examples: Record<TextOperationId, string> = {
    'text-analyze': metrics({
        Words: 4,
        'Unique words': 3,
        Characters: 25,
        Sentences: 2,
        Paragraphs: 1,
        Lines: 1,
        Language: 'Not enough text',
        ...times,
    }),
    'text-word-count': metrics({ Words: 4, 'Unique words': 3 }),
    'text-character-count': metrics({
        Characters: 25,
        'Without whitespace': 22,
        'UTF-8 bytes': 25,
    }),
    'text-reading-time': metrics({ Words: 4, ...times }),
    'text-sentence-count': metrics({ Sentences: 2, 'Words per sentence': 2, 'Reading ease': 57 }),
    'text-paragraph-count': metrics({ Paragraphs: 1, 'Words per paragraph': 4 }),
    'text-line-count': metrics({ Lines: 1, 'Blank lines': 0, 'Longest line (code points)': 25 }),
    'text-duplicate-lines': 'one\ntwo',
    'text-sort-lines': 'Item 2\nItem 10',
    'text-reverse-lines': 'two\none',
    'text-empty-lines': 'one\nthree',
    'text-shuffle-lines': 'three\ntwo\none',
    'text-trim-whitespace': 'hello\nworld',
    'text-extra-spaces': 'Hello world',
    'text-strip-tags': 'Hi there',
    'text-straight-quotes': '"That\'s it."',
    'text-extract-urls': 'https://example.com',
    'text-extract-emails': 'team@example.com',
    'text-extract-hashtags': '#One\n#Two',
    'text-extract-mentions': '@one\n@two',
    'text-extract-numbers': '-12.5\n3',
    'text-extract-phones': '+1 (415) 555-2671',
    'text-add-line-numbers': '1. one\n2. two',
    'text-remove-line-numbers': 'one\ntwo',
    'text-whitespace': 'one→two⏎\nthree⍽four',
    'text-duplicate-words': 'Word\tUses\tConsecutive\nthe\t3\t1\nline\t2\t0',
    'text-repeated-phrases': 'Phrase\tUses\na new\t2',
    'text-camel-case': 'helloWorld',
    'text-pascal-case': 'HelloWorld',
    'text-snake-case': 'hello_world',
    'text-kebab-case': 'hello-world',
    'text-slug': 'hello-world',
    'text-constant-case': 'HELLO_WORLD',
    'text-dot-case': 'hello.world',
    'text-path-case': 'hello/world',
    'text-lowercase': 'hello world',
    'text-uppercase': 'HELLO WORLD',
    'text-title-case': 'Hello World',
    'text-sentence-case': 'Hello world',
};

export const TEXT_OPERATION_ENDPOINTS: Endpoint[] = textOperationIds.map((task) => {
    const { label, description, example } = textOperations[task];
    return {
        slug: TASKS[task].slug,
        task,
        summary: label,
        description,
        input: 'text',
        output: 'text',
        options: taskOptions[task] ?? noOptions,
        apply: (settings, into) => {
            into.textSettings = textSettingsSchema.parse(settings);
        },
        shape: output,
        example: { body: { input: example }, result: { output: examples[task] } },
    };
});
