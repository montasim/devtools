import type { ToolValue } from '@/hooks/use-tool-values';
import type { WorkPlan } from '@/hooks/use-work-progress';
import { groupByMeaning, keyPhrases, similarLines } from '@/lib/text-meaning';
import { textAnalysis } from '@/lib/text-analysis';
import {
    allCases,
    CASE_NAMES,
    changeCase,
    countOf,
    fancyStyles,
    leetLevels,
    plainText,
    redact,
    REDACT_KINDS,
    type RedactKind,
    repeatedPhrases,
    shuffleLines,
    sortLines,
    textArt,
    textStats,
    timeFor,
    tokenEstimate,
} from '@/lib/text-tools';
import type { HistorySeed } from '@/lib/tool-history';
import { SAMPLE_SENTENCES, translateSample } from '@/lib/translate-sample';

type Setting = (key: string) => ToolValue | undefined;

const TEXT_CASES = new Set(['upper', 'lower', 'title', 'sentence', 'inverse', 'alternating']);

export type TextXformOutput = {
    input: string[];
    result: string[];
    resultTitle: string;
    summary: string;
    note?: string;
};

export type StyleCard = { name: string; family: string; text: string };

export type TextXformTool = TextXformOutput & {
    run?: (input: string[] | undefined, setting: Setting) => Partial<TextXformOutput>;
    history?: HistorySeed[];
    work?: WorkPlan;
    error?: { title: string; detail: string; action?: string };
    waiting?: string;
    narrow?: boolean;
    loads?: string;
    cards?: (text: string, group: string) => StyleCard[];
    cardsWhen?: (setting: Setting) => boolean;
    art?: boolean;
    found?: boolean;
    guide?: { steps: string[]; tip?: string };
};

const MODEL_TIP =
    'The model downloads once (about 24 MB) and then runs on this device; the text is never sent anywhere.';

const MODEL_WORK = (title: string, last: string): WorkPlan => ({
    title,
    steps: [
        { label: 'Download the meaning model', seconds: 3, total: 23, unit: 'MB' },
        { label: 'Read the lines', seconds: 1.5 },
        { label: last, seconds: 1 },
    ],
});

const MEANING_ERROR = {
    title: 'Not enough lines',
    detail: 'Add at least two lines, one idea per line, to compare their meaning.',
};

const NAMES = ['user profile id', 'Order Total (EUR)', 'is_admin flag'];
const SENTENCES = [
    'the QUICK brown fox. it jumps over the lazy dog!',
    'a NEW release is out today.',
];
const NOTE = [
    'Hi team, the launch moved to Friday.',
    'Contact ana@northwind.io or call +44 20 7946 0958.',
    'Docs: https://northwind.io/docs #launch @sam',
];
const FEEDBACK = [
    'The parcel arrived three days late.',
    'I was charged twice for one order.',
    'Lovely packaging, my daughter was thrilled.',
    'Shipping took far longer than promised.',
    'The refund still hasn’t reached my card.',
];
const SORTABLE = ['pear', 'item 10', 'Apple', 'fig', 'item 2', 'banana'];
const CASES = ['the quick brown fox', 'a NEW release', 'user profile ID'];
const PHRASES = [
    'Ship it fast. We ship it fast because users want it fast.',
    'Users want it fast and we ship it fast again.',
];
const SHUFFLE = ['one', 'two', 'three', 'four', 'five', 'six'];
const PARAGRAPHS = ['First paragraph.', '', 'Second one.', '', 'Third.'];
const LINES = ['alpha', '', 'beta', 'gamma'];
const FANCY = ['𝐇𝐞𝐥𝐥𝐨 𝓦𝓸𝓻𝓵𝓭', 'Ⓢⓘⓖⓝ ᴜᴘ'];
const PERSONAL = [
    'Ana Silva, ana@northwind.io, card 4111 1111 1111 1111',
    'Born 1990-04-12 · call +44 20 7946 0958',
];
const naming = (result: string[]): TextXformTool => ({
    input: NAMES,
    result,
    resultTitle: 'Result',
    summary: '3 lines converted',
});

const letters = (
    input: string[],
    result: string[],
    pick: string | undefined,
    tip: string,
): TextXformTool => ({
    input,
    result,
    resultTitle: 'Styled text',
    summary: '',
    guide: {
        steps: [
            'Type or paste text in Input: each line keeps its own line',
            ...(pick ? [pick] : []),
            'Copy the styled text and paste it into a post, bio or name',
        ],
        tip,
    },
});

export const TEXT_XFORM_TOOLS: Record<string, TextXformTool> = {
    'camel-case': naming(['userProfileId', 'orderTotalEur', 'isAdminFlag']),
    'pascal-case': naming(['UserProfileId', 'OrderTotalEur', 'IsAdminFlag']),
    'snake-case': naming(['user_profile_id', 'order_total_eur', 'is_admin_flag']),
    'kebab-case': naming(['user-profile-id', 'order-total-eur', 'is-admin-flag']),
    'constant-case': naming(['USER_PROFILE_ID', 'ORDER_TOTAL_EUR', 'IS_ADMIN_FLAG']),
    'dot-case': naming(['user.profile.id', 'order.total.eur', 'is.admin.flag']),
    'path-case': naming(['user/profile/id', 'order/total/eur', 'is/admin/flag']),
    'slug-generator': {
        input: ['Crème Brûlée: 10 Tips & Tricks!', 'What’s new in 2027?'],
        result: ['creme-brulee-10-tips-tricks', 'whats-new-in-2027'],
        resultTitle: 'Slug',
        summary: '2 slugs · accents removed',
    },
    'whitespace-visualizer': {
        input: ['name:\tAda  ', '  city: Dhaka', 'zip: 1207'],
        result: ['name:→Ada··¶', '··city:·Dhaka¶', 'zip:⍽1207'],
        resultTitle: 'Visible',
        summary: '1 tab · 1 no-break space · 2 trailing spaces',
    },
    lowercase: {
        input: SENTENCES,
        result: ['the quick brown fox. it jumps over the lazy dog!', 'a new release is out today.'],
        resultTitle: 'Result',
        summary: '2 lines · 6 letters changed',
    },
    uppercase: {
        input: SENTENCES,
        result: ['THE QUICK BROWN FOX. IT JUMPS OVER THE LAZY DOG!', 'A NEW RELEASE IS OUT TODAY.'],
        resultTitle: 'Result',
        summary: '2 lines · 49 letters changed',
    },
    'title-case': {
        input: SENTENCES,
        result: ['The QUICK Brown Fox. It Jumps Over the Lazy Dog!', 'A NEW Release Is Out Today.'],
        resultTitle: 'Result',
        summary: '2 lines · small words kept lower case',
    },
    'sentence-case': {
        input: SENTENCES,
        result: ['The QUICK brown fox. It jumps over the lazy dog!', 'A NEW release is out today.'],
        resultTitle: 'Result',
        summary: '3 sentences',
    },
    'spam-words': {
        input: [
            'Subject: ACT NOW – 100% FREE gift inside!!!',
            'Dear friend, you have been selected. Click here to claim your prize.',
        ],
        result: [
            'Score 7.5 / 10 · likely spam',
            'ACT NOW            urgency',
            '100% FREE          money',
            '!!!                punctuation',
            'Dear friend        greeting',
            'Click here         call to action',
            'claim your prize   money',
        ],
        resultTitle: 'Spam words',
        summary: '6 trigger phrases · 3 categories',
    },
    'group-lines-by-meaning': {
        input: FEEDBACK,
        result: [
            'Delivery · 2',
            '  The parcel arrived three days late.',
            '  Shipping took far longer than promised.',
            'Payment · 2',
            '  I was charged twice for one order.',
            '  The refund still hasn’t reached my card.',
            'Praise · 1',
            '  Lovely packaging, my daughter was thrilled.',
        ],
        resultTitle: 'Groups',
        summary: '5 lines → 3 groups',
        run: (input, setting) => {
            const lines = input ?? FEEDBACK;
            const groups = groupByMeaning(lines, String(setting('closeness')));
            return {
                result: groups.flatMap((group) => [
                    `${group.name} · ${group.lines.length}`,
                    ...group.lines.map((line) => `  ${line}`),
                ]),
                summary: `${lines.filter((line) => line.trim()).length} lines → ${groups.length} ${groups.length === 1 ? 'group' : 'groups'} · ${String(setting('closeness'))}`,
            };
        },
        waiting: 'The groups will appear here',
        guide: {
            steps: [
                'Type or paste text, one idea per line, or open a file with Import',
                'Set Closeness: Loose makes fewer, broader groups; Close keeps only lines that mean nearly the same',
                'Each group is named by its most typical line and lists its lines; the largest group comes first',
                'Copy or Download the groups as text',
            ],
            tip: MODEL_TIP,
        },
        work: MODEL_WORK('Grouping by meaning', 'Group the lines'),
        error: MEANING_ERROR,
        history: [
            { label: 'Paste 5 lines of feedback', kind: 'open', minutesAgo: 14 },
            { label: 'Group by meaning · 3 groups', kind: 'ai', minutesAgo: 13 },
        ],
    },
    'find-similar-lines': {
        input: FEEDBACK,
        result: [
            '92%  The parcel arrived three days late.',
            '     Shipping took far longer than promised.',
            '',
            '81%  I was charged twice for one order.',
            '     The refund still hasn’t reached my card.',
        ],
        resultTitle: 'Similar pairs',
        summary: '2 pairs above 80%',
        run: (input, setting) => {
            const closeness = String(setting('closeness'));
            const pairs = similarLines(input ?? FEEDBACK, closeness);
            return {
                result: pairs.length
                    ? pairs.flatMap((pair, index) => [
                          ...(index ? [''] : []),
                          `${String(Math.round(pair.score * 100)).padStart(3)}%  ${pair.a}`,
                          `      ${pair.b}`,
                      ])
                    : ['No lines are this close. Try Loose.'],
                summary: `${pairs.length} ${pairs.length === 1 ? 'pair' : 'pairs'} · ${closeness}`,
            };
        },
        waiting: 'Similar pairs will appear here',
        guide: {
            steps: [
                'Type or paste text, one idea per line, or open a file with Import',
                'Set Closeness: Loose shows looser matches, Close only near-duplicates',
                'Pairs are listed closest first, each with how alike the two lines are',
                'Copy or Download the pairs as text',
            ],
            tip: MODEL_TIP,
        },
        work: MODEL_WORK('Finding similar lines', 'Compare every pair'),
        error: MEANING_ERROR,
        history: [
            { label: 'Paste 5 lines of feedback', kind: 'open', minutesAgo: 9 },
            { label: 'Find similar lines · 2 pairs', kind: 'ai', minutesAgo: 8 },
        ],
    },
    'key-phrase-extractor': {
        input: FEEDBACK,
        result: [
            'late delivery        2',
            'charged twice        1',
            'refund               1',
            'lovely packaging     1',
            'shipping time        1',
        ],
        resultTitle: 'Key phrases',
        summary: '5 phrases from 5 lines',
        run: (input, setting) => {
            const lines = input ?? FEEDBACK;
            const phrases = keyPhrases(lines, Number(setting('count')) || 10);
            return {
                result: phrases.length
                    ? phrases.map(([phrase, times]) => `${phrase.padEnd(20)} ${times}`)
                    : ['No phrases found'],
                summary: `${phrases.length} phrases from ${lines.filter((line) => line.trim()).length} lines`,
            };
        },
        waiting: 'Key phrases will appear here',
        guide: {
            steps: [
                'Type or paste a few sentences, or open a file with Import',
                'Choose how many Phrases to find: 5, 10 or 15',
                'Phrases are picked by how well they say what the text is about, without repeating each other; the percentage is how close each is to the whole text',
                'Copy or Download the phrases as text',
            ],
            tip: MODEL_TIP,
        },
        work: MODEL_WORK('Finding key phrases', 'Rank the phrases'),
        error: { title: 'No text', detail: 'Paste some text to find its key phrases.' },
        history: [
            { label: 'Paste 5 lines of feedback', kind: 'open', minutesAgo: 30 },
            { label: 'Key phrases · 10', kind: 'ai', minutesAgo: 29 },
        ],
    },
    translator: {
        input: [
            'Your order has shipped.',
            'It should arrive on Friday.',
            'Thank you for shopping with us!',
        ],
        result: [
            'Tu pedido ha sido enviado.',
            'Debería llegar el viernes.',
            '¡Gracias por comprar con nosotros!',
        ],
        resultTitle: 'Spanish',
        summary: 'English → Spanish · 3 lines',
        run: (input, setting) => {
            const from = String(setting('from'));
            const to = String(setting('to'));
            const lines = input ?? SAMPLE_SENTENCES[from] ?? [];
            const done = translateSample(lines, from, to);
            const count = lines.filter((line) => line.trim()).length;
            return {
                input: lines,
                result: done.lines,
                resultTitle: to,
                summary:
                    from === to
                        ? `${from} → ${to} · same language, nothing to translate`
                        : done.known < count
                          ? `${from} → ${to} · preview translates the sample sentences only`
                          : `${from} → ${to} · ${count} lines`,
                note:
                    setting('engine') === 'Downloaded model'
                        ? 'Downloaded model · runs on this device'
                        : 'Browser’s built-in translator',
            };
        },
        waiting: 'The translation will appear here',
        guide: {
            steps: [
                'Type or paste text, or open a file with Import; each line is translated on its own and blank lines are kept',
                'Choose From and To',
                'Choose the Engine: Browser uses the browser’s built-in translator; Downloaded model runs a translation model on this device',
                'Copy or Download the translation as text',
            ],
            tip: 'Downloaded model fetches one model (M2M100, about 632 MB) once, after you agree; it then translates between all 34 languages on this device, even offline.',
        },
        work: {
            title: 'Translating',
            steps: [
                { label: 'Download the language model', seconds: 3, total: 48, unit: 'MB' },
                { label: 'Translate 3 lines', seconds: 2 },
            ],
        },
        error: {
            title: 'Language not available',
            detail: 'This browser has no translator for this pair. Choose Downloaded model as the engine.',
        },
        history: [
            { label: 'Paste 3 lines', kind: 'open', minutesAgo: 6 },
            { label: 'English → Spanish', kind: 'setting', minutesAgo: 5 },
        ],
    },
    'text-cleaner': {
        input: ['pear  ', 'apple', 'pear', '  fig', 'apple'],
        result: ['apple', 'fig', 'pear'],
        resultTitle: 'Result',
        summary: '5 lines → 3 · sorted, trimmed, duplicates removed',
        guide: {
            steps: [
                'Type or paste text, or open a file with Import; the result updates as you type',
                'Open Add a cleaning step to see every step with what it does; type in its search box to find one quickly',
                'Pick steps to add them, pick a ticked step again to remove it; the list stays open so you can pick several',
                'Each step you add shows as a chip; click the × on a chip to remove it',
                'Steps always run in the same order: strip HTML tags, straight quotes, drop line numbers, remove links, remove emails, single spaces, trim, drop empty lines, drop duplicates (exact, then ignoring case), then sort A to Z, Z to A or by length, then reverse',
                'Copy the result, or Download it in any format',
            ],
        },
    },
    'text-analyzer': {
        input: NOTE,
        result: [],
        resultTitle: 'Analysis',
        summary: '',
        guide: {
            steps: [
                'Type or paste text, or open a file with Import; the analysis updates as you type',
                'Set Reading speed and Speaking speed in words per minute to change the time estimates',
                'Counts: words, unique words, characters with and without spaces, sentences, paragraphs and lines',
                'Sentences and words: average and longest sentence, average word length, long words and the longest word; web and email addresses are left out',
                'Readability: Flesch reading ease (0–100, higher is easier) and school grade, shown for English text of 10 words or more',
                'Most used words: up to 5 words used more than once, leaving out common words like “the” and “and”',
            ],
        },
        run: (input, setting) => {
            const read = Number(setting('readingSpeed')) || 200;
            const speak = Number(setting('speakingSpeed')) || 130;
            return {
                result: textAnalysis(input ?? NOTE, read, speak),
                summary: `Reading at ${read} wpm · speaking at ${speak} wpm`,
            };
        },
    },
    'word-counter': {
        narrow: true,
        input: NOTE,
        result: [],
        resultTitle: 'Words',
        summary: '',
        run: (input) => {
            const stats = textStats(input ?? NOTE);
            return {
                result: [countOf(stats.words, 'word'), countOf(stats.unique, 'unique word')],
                summary: `${countOf(stats.lines, 'line')} read`,
            };
        },
    },
    'character-counter': {
        narrow: true,
        input: NOTE,
        result: [],
        resultTitle: 'Characters',
        summary: '',
        run: (input) => {
            const stats = textStats(input ?? NOTE);
            return {
                result: [
                    countOf(stats.characters, 'character'),
                    `${stats.noSpaces.toLocaleString('en')} without spaces`,
                    countOf(stats.lines, 'line'),
                ],
                summary: countOf(stats.words, 'word'),
            };
        },
    },
    'reading-time': {
        narrow: true,
        input: NOTE,
        result: [],
        resultTitle: 'Time',
        summary: '',
        run: (input, setting) => {
            const stats = textStats(input ?? NOTE);
            const read = Number(setting('readingSpeed')) || 200;
            const speak = Number(setting('speakingSpeed')) || 130;
            return {
                result: [
                    `Reading   ${timeFor(stats.words, read)} at ${read} wpm`,
                    `Speaking  ${timeFor(stats.words, speak)} at ${speak} wpm`,
                ],
                summary: countOf(stats.words, 'word'),
            };
        },
    },
    'remove-duplicate-lines': {
        input: ['red', 'green', 'red', 'blue', 'green'],
        result: ['red', 'green', 'blue'],
        resultTitle: 'Result',
        summary: '2 duplicates removed',
    },
    'sort-lines': {
        input: SORTABLE,
        result: [],
        resultTitle: 'Sorted',
        summary: '',
        run: (input, setting) => {
            const lines = input ?? SORTABLE;
            const order = String(setting('order') ?? 'natural');
            const descending = setting('descending') === true;
            const way =
                order === 'length'
                    ? descending
                        ? 'longest first'
                        : 'shortest first'
                    : descending
                      ? 'Z to A'
                      : 'A to Z';
            return {
                result: sortLines(lines, order, descending),
                summary: `${countOf(lines.length, 'line')} · ${order} order, ${way}`,
            };
        },
    },
    'reverse-lines': {
        input: ['first', 'second', 'third'],
        result: ['third', 'second', 'first'],
        resultTitle: 'Reversed',
        summary: '3 lines reversed',
    },
    'remove-empty-lines': {
        input: ['Intro', '', '', 'Body', '', 'Outro'],
        result: ['Intro', 'Body', 'Outro'],
        resultTitle: 'Result',
        summary: '3 empty lines removed',
    },
    'extract-urls': {
        input: NOTE,
        result: ['https://northwind.io/docs'],
        resultTitle: 'URLs',
        summary: '1 URL',
    },
    'extract-emails': {
        input: NOTE,
        result: ['ana@northwind.io'],
        resultTitle: 'Emails',
        summary: '1 email',
    },
    'extract-hashtags': {
        input: NOTE,
        result: ['#launch'],
        resultTitle: 'Hashtags',
        summary: '1 hashtag',
    },
    'extract-mentions': {
        input: NOTE,
        result: ['@sam'],
        resultTitle: 'Mentions',
        summary: '1 mention',
    },
    'case-converter': {
        input: CASES,
        result: [],
        resultTitle: '',
        summary: '',
        cards: (text) =>
            allCases(text.split('\n')).map((found) => ({
                name: found.name,
                family: TEXT_CASES.has(found.kind) ? 'Text' : 'Code',
                text: found.text,
            })),
        cardsWhen: (setting) => String(setting('case') ?? 'all') === 'all',
        run: (input, setting) => {
            const lines = input ?? CASES;
            const kind = String(setting('case') ?? 'all');
            if (kind === 'all')
                return {
                    result: allCases(lines).map((found) => `${found.name}  ${found.text}`),
                    resultTitle: 'Cases',
                    summary: `${countOf(lines.length, 'line')} in every case`,
                };
            return {
                result: lines.map((line) => changeCase(line, kind)),
                resultTitle: CASE_NAMES[kind] ?? kind,
                summary: `${countOf(lines.length, 'line')} converted`,
            };
        },
    },
    'line-numbers': {
        input: ['alpha', 'beta', 'gamma'],
        result: ['1. alpha', '2. beta', '3. gamma'],
        resultTitle: 'Numbered',
        summary: '3 lines numbered',
    },
    'markdown-link-extractor': {
        input: ['See [the docs](https://northwind.io/docs) and [pricing](/pricing).'],
        result: ['the docs   https://northwind.io/docs', 'pricing    /pricing'],
        resultTitle: 'Links',
        summary: '2 links · 1 relative',
    },
    'duplicate-word-finder': {
        input: ['It was the the best of of times.'],
        result: ['the   ×2  at word 3', 'of    ×2  at word 6'],
        resultTitle: 'Repeated words',
        summary: '2 repeated words',
    },
    'repeated-phrase-finder': {
        input: PHRASES,
        result: [],
        resultTitle: 'Phrases',
        summary: '',
        run: (input, setting) => {
            const size = Math.min(6, Math.max(2, Number(setting('phraseLength')) || 2));
            const phrases = repeatedPhrases(input ?? PHRASES, size);
            const width = Math.max(0, ...phrases.map(([phrase]) => phrase.length)) + 3;
            return {
                result: phrases.length
                    ? phrases.map(([phrase, count]) => `${phrase.padEnd(width)}×${count}`)
                    : [`No ${size}-word phrase repeats. Try a shorter phrase length.`],
                summary: `${countOf(phrases.length, 'phrase')} of ${size} words repeated`,
            };
        },
    },
    'shuffle-lines': {
        input: SHUFFLE,
        result: [],
        resultTitle: 'Shuffled',
        summary: '',
        run: (input, setting) => {
            const lines = input ?? SHUFFLE;
            const seed = Number(setting('seed')) || 0;
            return {
                result: shuffleLines(lines, seed),
                summary: `${countOf(lines.length, 'line')} · seed ${seed}`,
            };
        },
    },
    'trim-whitespace': {
        input: ['   padded left', 'padded right   ', '  both  '],
        result: ['padded left', 'padded right', 'both'],
        resultTitle: 'Result',
        summary: '3 lines trimmed',
    },
    'remove-extra-spaces': {
        input: ['too    many   spaces', 'here  too'],
        result: ['too many spaces', 'here too'],
        resultTitle: 'Result',
        summary: '6 extra spaces removed',
    },
    'strip-html-tags': {
        input: ['<p>Hello <b>world</b>!</p>', '<a href="/x">Link</a>'],
        result: ['Hello world!', 'Link'],
        resultTitle: 'Plain text',
        summary: '4 tags removed',
    },
    'smart-quotes-to-straight': {
        input: ['“Smart” quotes and ‘apostrophes’ — it’s done.'],
        result: ["\"Smart\" quotes and 'apostrophes' — it's done."],
        resultTitle: 'Result',
        summary: '5 quotes straightened',
    },
    'extract-numbers': {
        input: ['Order 1204 cost €38.50 on 2027-03-14.'],
        result: ['1204', '38.50', '2027', '03', '14'],
        resultTitle: 'Numbers',
        summary: '5 numbers',
    },
    'extract-phone-numbers': {
        input: ['Call +44 20 7946 0958 or 555-0172 after 5.'],
        result: ['+44 20 7946 0958', '555-0172'],
        resultTitle: 'Phone numbers',
        summary: '2 phone numbers',
    },
    'sentence-counter': {
        narrow: true,
        input: NOTE,
        result: [],
        resultTitle: 'Sentences',
        summary: '',
        run: (input) => {
            const stats = textStats(input ?? NOTE);
            return {
                result: [
                    countOf(stats.sentences, 'sentence'),
                    `${(stats.words / Math.max(1, stats.sentences)).toFixed(1)} words per sentence`,
                ],
                summary: countOf(stats.words, 'word'),
            };
        },
    },
    'paragraph-counter': {
        narrow: true,
        input: PARAGRAPHS,
        result: [],
        resultTitle: 'Paragraphs',
        summary: '',
        run: (input) => {
            const stats = textStats(input ?? PARAGRAPHS);
            return {
                result: [countOf(stats.paragraphs, 'paragraph')],
                summary: `${countOf(stats.lines, 'line')} read`,
            };
        },
    },
    'line-counter': {
        narrow: true,
        input: LINES,
        result: [],
        resultTitle: 'Lines',
        summary: '',
        run: (input) => {
            const lines = input ?? LINES;
            const stats = textStats(lines);
            const longest = lines.reduce(
                (best, line, index) =>
                    [...line].length > best.size ? { size: [...line].length, index } : best,
                { size: 0, index: 0 },
            );
            return {
                result: [
                    countOf(stats.lines, 'line'),
                    `${stats.filled} not empty`,
                    `Longest: line ${longest.index + 1}, ${countOf(longest.size, 'character')}`,
                ],
                summary: countOf(stats.words, 'word'),
            };
        },
    },
    'fancy-text-generator': {
        cards: (text, group) =>
            fancyStyles(text, group).map((style) => ({
                name: style.name,
                family: style.group,
                text: style.text,
            })),
        guide: {
            steps: [
                'Type or paste text in Input: each line keeps its own line in every style',
                'Each style appears as a card with its name and family',
                'Click a card to copy that style, or Copy all for every style',
                'Pick a family in Group to see only those styles',
            ],
            tip: 'the styles are Unicode letters, so they paste into posts and names, but some apps and screen readers show them oddly.',
        },
        input: ['Hello'],
        result: [],
        resultTitle: 'Styles',
        summary: '',
        run: (input, setting) => {
            const group = String(setting('group') ?? 'all');
            const styles = fancyStyles((input ?? ['Hello']).join(' '), group);
            const width = Math.max(...styles.map((style) => [...style.text].length)) + 3;
            return {
                result: styles.map(
                    (style) =>
                        `${style.text}${' '.repeat(Math.max(1, width - [...style.text].length))}${style.name}`,
                ),
                summary: `${countOf(styles.length, 'style')} · ${group === 'all' ? 'all groups' : group}`,
            };
        },
    },
    'fancy-text-to-plain-text': {
        found: true,
        guide: {
            steps: [
                'Paste the styled text in Input',
                'Found lists the styles in it, with how many words each; point at one to see its words',
                'Copy the plain text from Plain text',
            ],
            tip: 'Unrecognised words keep characters the decoder could not match: check those by hand.',
        },
        input: FANCY,
        result: [],
        resultTitle: 'Plain text',
        summary: '',
        run: (input) => {
            const lines = input ?? FANCY;
            const result = lines.map(plainText);
            const changed = lines.reduce(
                (sum, line, at) =>
                    sum +
                    [...line].filter((char, index) => char !== [...(result[at] ?? '')][index])
                        .length,
                0,
            );
            return { result, summary: `${countOf(changed, 'character')} converted` };
        },
    },
    'bold-text-generator': letters(
        ['Hi 2'],
        ['𝐇𝐢 2'],
        'Pick Serif, Sans, Serif italic, Sans italic, Script or Gothic in Style',
        'digits stay plain in the serif bold style; these are Unicode letters, so they paste anywhere, but screen readers may read them oddly: keep important words plain. Fancy text to plain text turns them back.',
    ),
    'italic-text-generator': letters(
        ['Hi'],
        ['𝐻𝑖'],
        'Pick Serif, Sans, Bold serif or Bold sans in Style',
        'these are Unicode letters, so they paste anywhere, but screen readers may read them oddly: keep important words plain. Fancy text to plain text turns them back.',
    ),
    'cursive-text-generator': letters(
        ['Hi'],
        ['ℋ𝒾'],
        'Pick Script or Bold script in Style',
        'these are Unicode letters, so they paste anywhere, but screen readers may read them oddly: keep important words plain. Fancy text to plain text turns them back.',
    ),
    'strikethrough-text': letters(
        ['no way'],
        ['n\u0336o\u0336 w\u0336a\u0336y\u0336'],
        'Pick Line, Short line or Slash in Style',
        'the strike is a combining mark after each letter, so spaces stay clear; some apps draw it a little off.',
    ),
    'upside-down-text': letters(
        ['hello', 'world'],
        ['plɹoʍ', 'ollǝɥ'],
        undefined,
        'several lines come out in reverse order, as if the whole text were turned round; letters without a flipped form stay as they are.',
    ),
    'small-caps-text': letters(
        ['Hello'],
        ['Hᴇʟʟᴏ'],
        undefined,
        'only lower-case letters change: capitals and digits stay as they are.',
    ),
    'bubble-text': letters(
        ['Hi 1'],
        ['Ⓗⓘ ①'],
        'Pick Circles, Filled circles, Squares or Filled squares in Style',
        'filled circles and squares exist only as capitals, so those styles write every letter in capitals.',
    ),
    'text-redactor': {
        input: PERSONAL,
        result: [],
        resultTitle: 'Redacted',
        summary: '',
        run: (input, setting) => {
            const names = String(setting('names') ?? '')
                .split(/[\n,]/)
                .map((name) => name.trim())
                .filter((name) => name && name !== '[]');
            const style = String(setting('style') ?? 'mask');
            const placeholder = style === 'placeholder';
            const { result, found } = redact(input ?? PERSONAL, {
                style: style === 'placeholder' || style === 'last-4' ? style : 'mask',
                kinds: (Object.keys(REDACT_KINDS) as RedactKind[]).filter(
                    (kind) =>
                        setting(kind) === true ||
                        (setting(kind) === undefined &&
                            ['emails', 'phones', 'cards'].includes(kind)),
                ),
                names,
            });
            const total = [...found.values()].reduce((sum, count) => sum + count, 0);
            const kinds = [...found.keys()].map((kind) => kind.toLowerCase()).join(', ');
            return {
                result,
                summary: `${countOf(total, 'item')} ${placeholder ? 'replaced' : 'masked'} · ${kinds || 'nothing found'}${names.length ? ` · ${countOf(names.length, 'listed name')}` : ''}`,
            };
        },
    },
    'leet-text': {
        cards: (text, group) =>
            leetLevels(text, group).map((level) => ({
                name: level.name,
                family: level.group,
                text: level.text,
            })),
        guide: {
            steps: [
                'Type or paste the text in Input',
                'Each leet level appears as a card with its name and group',
                'Click a card to copy it, or Copy all for every level',
                'Pick Standard, ASCII Art or Themed in Group to narrow the list',
                'Long text works too: the cards show the start, and Copy, Copy all and Download give all of it',
            ],
        },
        input: ['elite hacker'],
        result: [],
        resultTitle: 'Leet',
        summary: '',
        run: (input, setting) => {
            const group = String(setting('group') ?? 'all');
            const levels = leetLevels((input ?? ['elite hacker']).join(' '), group);
            const width = Math.max(...levels.map((level) => level.text.length)) + 3;
            return {
                result: levels.map((level) => `${level.text.padEnd(width)}${level.name}`),
                summary: `${countOf(levels.length, 'level')} · ${group === 'all' ? 'all groups' : group}`,
            };
        },
    },
    'text-art': {
        cards: (text, group) =>
            textArt(text, group).map((style) => ({
                name: style.name,
                family: style.group,
                text: style.lines.join('\n'),
            })),
        art: true,
        guide: {
            steps: [
                'Type text in Input: each line becomes its own banner, and banners get wide quickly',
                'Each style appears as a card, drawn in a fixed-width font',
                'Click a card to copy the drawing, or Copy all for every style',
                'Pick a family in Group to narrow the list',
            ],
            tip: 'paste the art where a fixed-width font is used, such as a code block, or the letters shift.',
        },
        input: ['HI'],
        result: [],
        resultTitle: 'Text art',
        summary: '',
        run: (input, setting) => {
            const group = String(setting('group') ?? 'all');
            const styles = textArt((input ?? ['HI']).join(' '), group);
            return {
                result: styles.flatMap((style, at) => [
                    ...(at ? [''] : []),
                    ...(styles.length > 1 ? [style.name] : []),
                    ...style.lines,
                ]),
                summary:
                    styles.length === 1
                        ? `${styles[0]?.name ?? ''} · ${countOf(styles[0]?.lines.length ?? 0, 'row')}`
                        : countOf(styles.length, 'style'),
            };
        },
    },
    'token-counter': {
        narrow: true,
        loads: 'Counting tokens',
        input: NOTE,
        result: [],
        resultTitle: 'Tokens',
        summary: '',
        run: (input, setting) => {
            const tokens = tokenEstimate(input ?? NOTE);
            const context = Math.max(1, Number(setting('context')) || 128000);
            const output = Math.max(0, Number(setting('expectedOutput')) || 0);
            const used = tokens + output;
            const share = (used / context) * 100;
            return {
                result: [
                    `${countOf(tokens, 'token')} in the text`,
                    ...(output ? [`${countOf(output, 'token')} expected back`] : []),
                    `Context window ${context.toLocaleString('en')} · ${share < 0.01 ? '<0.01' : share.toFixed(2)}% used`,
                    used > context
                        ? `${(used - context).toLocaleString('en')} tokens over the limit`
                        : `${(context - used).toLocaleString('en')} tokens left`,
                ],
                summary: 'Estimate · about 4 characters per token',
            };
        },
    },
};
