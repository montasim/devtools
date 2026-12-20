import { z } from 'zod';

import { changeCase, countOf, slugify } from '@/lib/text-tools';
import { lineTool } from '@/tools/text/line-tool';

const NAMES = 'user profile id\nOrder Total (EUR)\nis_admin flag';
const SENTENCES = 'the QUICK brown fox. it jumps over the lazy dog!\na NEW release is out today.';

const caseTool = (id: string, kind: string, description: string, input: string, result: string) =>
    lineTool({
        id,
        description,
        api: ['text', id === 'slug-generator' ? 'slug' : id],
        lines: (lines) => lines.map((line) => changeCase(line, kind)),
        none: ['No words to convert', 'The text has no letters or digits. Type words to convert.'],
        summary: (result) => `${countOf(result.filter(Boolean).length, 'line')} converted`,
        examples: [{ input, result }],
    });

export const camelCase = caseTool(
    'camel-case',
    'camel',
    'Turn each line into camelCase: words joined, every word after the first capitalised.',
    NAMES,
    'userProfileId\norderTotalEur\nisAdminFlag',
);

export const pascalCase = caseTool(
    'pascal-case',
    'pascal',
    'Turn each line into PascalCase: words joined, every word capitalised.',
    NAMES,
    'UserProfileId\nOrderTotalEur\nIsAdminFlag',
);

export const snakeCase = caseTool(
    'snake-case',
    'snake',
    'Turn each line into snake_case: lower-case words joined by underscores.',
    NAMES,
    'user_profile_id\norder_total_eur\nis_admin_flag',
);

export const kebabCase = caseTool(
    'kebab-case',
    'kebab',
    'Turn each line into kebab-case: lower-case words joined by hyphens.',
    NAMES,
    'user-profile-id\norder-total-eur\nis-admin-flag',
);

export const constantCase = caseTool(
    'constant-case',
    'constant',
    'Turn each line into CONSTANT_CASE: upper-case words joined by underscores.',
    NAMES,
    'USER_PROFILE_ID\nORDER_TOTAL_EUR\nIS_ADMIN_FLAG',
);

export const dotCase = caseTool(
    'dot-case',
    'dot',
    'Turn each line into dot.case: lower-case words joined by dots.',
    NAMES,
    'user.profile.id\norder.total.eur\nis.admin.flag',
);

export const pathCase = caseTool(
    'path-case',
    'path',
    'Turn each line into path/case: lower-case words joined by slashes.',
    NAMES,
    'user/profile/id\norder/total/eur\nis/admin/flag',
);

export const slugGenerator = lineTool({
    id: 'slug-generator',
    api: ['text', 'slug'],
    description:
        'Turn each line into a URL slug: accents removed, words joined by a hyphen, underscore or dot, in lower case unless you keep the capitals. Small words can be left out and long slugs cut at a word.',
    options: z.object({
        separator: z.enum(['-', '_', '.']).default('-').describe('What joins the words'),
        maxLength: z
            .number()
            .int()
            .min(0)
            .max(500)
            .default(0)
            .describe(
                'The longest slug in characters, cut at a word when the first word fits; 0 for no limit',
            ),
        lowercase: z.boolean().default(true).describe('Make every letter lower case'),
        stopWords: z
            .boolean()
            .default(false)
            .describe('Leave out small words such as a, the and of'),
    }),
    lines: (lines, options) => lines.map((line) => slugify(line, options)),
    none: [
        'No slug left',
        'The text has no letters or digits, or only small words. Type words, or turn off Drop small words.',
    ],
    summary: (result) => `${countOf(result.filter(Boolean).length, 'slug')} made`,
    examples: [
        {
            input: 'Crème Brûlée: 10 Tips & Tricks!\nWhat’s new in 2027?',
            result: 'creme-brulee-10-tips-tricks\nwhats-new-in-2027',
        },
        {
            input: 'The Art of Clean Code',
            options: { separator: '_', stopWords: true, maxLength: 14 },
            result: 'art_clean_code',
        },
    ],
});

export const lowercase = caseTool(
    'lowercase',
    'lower',
    'Change every letter to lower case.',
    SENTENCES,
    'the quick brown fox. it jumps over the lazy dog!\na new release is out today.',
);

export const uppercase = caseTool(
    'uppercase',
    'upper',
    'Change every letter to upper case.',
    SENTENCES,
    'THE QUICK BROWN FOX. IT JUMPS OVER THE LAZY DOG!\nA NEW RELEASE IS OUT TODAY.',
);

export const titleCase = caseTool(
    'title-case',
    'title',
    'Capitalise each word, keeping small words such as “of” and “the” lower case.',
    SENTENCES,
    'The QUICK Brown Fox. It Jumps Over the Lazy Dog!\nA NEW Release Is Out Today.',
);

export const sentenceCase = caseTool(
    'sentence-case',
    'sentence',
    'Capitalise the first letter of each sentence and lower-case the rest, keeping acronyms and names such as NASA and iPhone.',
    SENTENCES,
    'The QUICK brown fox. It jumps over the lazy dog!\nA NEW release is out today.',
);
