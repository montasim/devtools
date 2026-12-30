import {
    Briefcase01Icon,
    CodeIcon,
    Folder01Icon,
    Image01Icon,
    PaintBoardIcon,
    Pdf01Icon,
    SecurityLockIcon,
    SparklesIcon,
    Table01Icon,
    TextFontIcon,
    UserGroupIcon,
    Video01Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import catalog from '@/data/catalog.json' with { type: 'json' };
import aliases from '@/data/tool-aliases.json' with { type: 'json' };
import imagesAliases from '@/data/aliases/images.json' with { type: 'json' };
import pdfFilesAliases from '@/data/aliases/pdf-files.json' with { type: 'json' };
import devAAliases from '@/data/aliases/dev-a.json' with { type: 'json' };
import devBAliases from '@/data/aliases/dev-b.json' with { type: 'json' };
import utilitiesAliases from '@/data/aliases/utilities.json' with { type: 'json' };
import dataSecurityAiAliases from '@/data/aliases/data-security-ai.json' with { type: 'json' };
import designSocialBusinessAliases from '@/data/aliases/design-social-business.json' with { type: 'json' };
import mediaAliases from '@/data/aliases/media.json' with { type: 'json' };
import descriptions from '@/data/tool-descriptions.json' with { type: 'json' };
import { currentLanguage, t } from '@/lib/language';
import { folded } from '@/lib/language-forms';
import { nearest } from '@/lib/typos';

export type CatalogTool = { id: string; name: string };
export type CatalogSection = { pageType: string; name: string; tools: CatalogTool[] };
export type CatalogGroup = { id: string; label: string; icon: string; sections: CatalogSection[] };

type CatalogEntry = CatalogGroup & { collection?: boolean; related?: string[] };

const ENTRIES: CatalogEntry[] = catalog.groups;

export const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });

export const CATALOG_GROUPS = ENTRIES.filter((group) => !group.collection);

export const GROUPS: CatalogGroup[] = CATALOG_GROUPS.map((group) => ({
    ...group,
    sections: group.sections
        .map((section) => ({
            ...section,
            tools: [...section.tools].sort((a, b) => byName(a.name, b.name)),
        }))
        .sort((a, b) => byName(a.name, b.name)),
})).sort((a, b) => byName(a.label, b.label));

console.assert(
    GROUPS.every(
        (group, at) => at === 0 || byName((GROUPS[at - 1] as CatalogGroup).label, group.label) <= 0,
    ),
    'groups, their sections and their tools are listed A to Z',
);

export const AI_ID = 'ai';

export const showcaseTools = (groupId: string) =>
    ENTRIES.find((group) => group.id === groupId)?.sections.flatMap((section) =>
        section.tools.map((tool) => tool.id),
    ) ?? [];

const AI_TOOLS = new Set(
    ENTRIES.find((group) => group.id === AI_ID)?.sections.flatMap((section) =>
        section.tools.map((tool) => tool.id),
    ) ?? [],
);

export const isAiTool = (id: string) => AI_TOOLS.has(id);

const GROUP_ICONS: Record<string, IconSvgElement> = {
    ai: SparklesIcon,
    images: Image01Icon,
    pdf: Pdf01Icon,
    media: Video01Icon,
    developer: CodeIcon,
    data: Table01Icon,
    text: TextFontIcon,
    design: PaintBoardIcon,
    social: UserGroupIcon,
    business: Briefcase01Icon,
    utilities: Wrench01Icon,
    files: Folder01Icon,
    security: SecurityLockIcon,
};

export function groupIcon(groupId: string): IconSvgElement {
    return GROUP_ICONS[groupId] ?? Wrench01Icon;
}

export function toolCount(group: CatalogGroup) {
    return group.sections.reduce((sum, section) => sum + section.tools.length, 0);
}

export type ToolHit = { tool: CatalogTool; group: CatalogGroup; section: CatalogSection };

export const ALL_TOOLS: ToolHit[] = GROUPS.flatMap((group) =>
    group.sections.flatMap((section) => section.tools.map((tool) => ({ tool, group, section }))),
).reverse();

export const TOOL_TOTAL = ALL_TOOLS.length;

console.assert(
    GROUPS.length === 12 && ALL_TOOLS.length === 634,
    'the catalogue must hold 12 groups and all 634 tools',
);
console.assert(
    new Set(ALL_TOOLS.map((hit) => hit.tool.id)).size === ALL_TOOLS.length,
    'every tool has exactly one home group',
);
console.assert(
    [...AI_TOOLS].every((id) => findTool(id)),
    'every AI tool has a home group',
);

export function findTool(id: string): ToolHit | undefined {
    return ALL_TOOLS.find((hit) => hit.tool.id === id);
}

export function collectionOf(id: string, label: string, ids: string[]): CatalogGroup {
    const hits = ids.map((tool) => findTool(tool)).filter((hit) => hit !== undefined);
    return {
        id,
        label,
        icon: '',
        sections: GROUPS.map((group) => ({
            pageType: '',
            name: group.label,
            tools: hits.filter((hit) => hit.group.id === group.id).map((hit) => hit.tool),
        })).filter((section) => section.tools.length > 0),
    };
}

export const AI_COLLECTION = collectionOf(AI_ID, 'On-device AI', [...AI_TOOLS]);

export function findGroup(id: string): CatalogGroup | undefined {
    return id === AI_ID ? AI_COLLECTION : GROUPS.find((group) => group.id === id);
}

export function relatedTools(groupId: string): ToolHit[] {
    return (ENTRIES.find((group) => group.id === groupId)?.related ?? [])
        .map((id) => findTool(id))
        .filter((hit) => hit !== undefined);
}

const UTILITY_IDS = new Set([
    ...(GROUPS.find((group) => group.id === 'utilities')?.sections ?? []).flatMap((section) =>
        section.tools.map((tool) => tool.id),
    ),
    ...(ENTRIES.find((group) => group.id === 'utilities')?.related ?? []),
]);

export const isUtilityTool = (id: string) => UTILITY_IDS.has(id);

const RELATED_NAMES: Record<string, string> = {
    images: 'image',
    pdf: 'PDF',
    files: 'file',
    utilities: 'utility',
};

export function browseSections(group: CatalogGroup): CatalogSection[] {
    const related = relatedTools(group.id);
    const own = [...new Set(group.sections.map((section) => section.name))].map((name) => {
        const same = group.sections.filter((section) => section.name === name);
        return {
            pageType: same[0]?.pageType ?? name,
            name,
            tools: same.flatMap((section) => section.tools),
        };
    });
    return related.length
        ? [
              ...own,
              {
                  pageType: `${group.id}-related`,
                  name: `Other ${RELATED_NAMES[group.id] ?? group.label.toLowerCase()} tools`,
                  tools: related.map((hit) => hit.tool),
              },
          ]
        : own;
}

export const browseCount = (group: CatalogGroup) =>
    toolCount({ ...group, sections: browseSections(group) });

console.assert(
    GROUPS.every((group) => {
        const ids = browseSections(group).flatMap((section) => section.tools.map(({ id }) => id));
        const related = ENTRIES.find((entry) => entry.id === group.id)?.related ?? [];
        return new Set(ids).size === ids.length && ids.length === toolCount(group) + related.length;
    }),
    'a group lists each of its own and shared tools once',
);

export function findToolByName(name: string): ToolHit | undefined {
    const wanted = name.toLowerCase();
    return ALL_TOOLS.find((hit) => hit.tool.name.toLowerCase() === wanted);
}

export const PAGE_TYPE_NAMES: Record<string, { group: string; name: string }> = catalog.pageTypes;

const DESCRIPTIONS: Record<string, string> = descriptions;

export function toolDescription(id: string) {
    return DESCRIPTIONS[id] ?? '';
}

const SKIP = new Set([
    'the',
    'and',
    'for',
    'this',
    'that',
    'these',
    'those',
    'with',
    'from',
    'into',
    'make',
    'them',
    'all',
    'can',
    'you',
    'please',
    'want',
    'how',
    'what',
    'are',
    'its',
    'our',
    'your',
    'then',
    'now',
]);

const FILLER = new Set(['the', 'this', 'these', 'those', 'that', 'my', 'a', 'an', 'your', 'it']);

const SAME = new Map([
    ['photo', 'image'],
    ['picture', 'image'],
    ['pic', 'image'],
    ['img', 'image'],
    ['jpeg', 'jpg'],
    ['pptx', 'powerpoint'],
    ['ppt', 'powerpoint'],
    ['xlsx', 'excel'],
    ['xls', 'excel'],
    ['b64', 'base64'],
    ['colour', 'color'],
    ['grey', 'gray'],
]);

const SHORT = new Set([
    'qr',
    'px',
    'ai',
    'id',
    'ip',
    'js',
    'ts',
    'md',
    'ui',
    'db',
    'os',
    '3d',
    '2d',
]);

const stem = (word: string) =>
    word.length < 4 || word.endsWith('ss') || FILLER.has(word) || SKIP.has(word)
        ? word
        : word.endsWith('ies')
          ? `${word.slice(0, -3)}y`
          : /(ch|sh|x|ss)es$/.test(word)
            ? word.slice(0, -2)
            : word.replace(/s$/, '');

const wordsOf = (text: string): string[] =>
    folded(text)
        .replaceAll('&', ' and ')
        .replaceAll('pdf/a', 'pdfa')
        .replaceAll('wi-fi', 'wifi')
        .replace(/\bbase[\s-](\d+)\b/g, 'base$1')
        .replace(/\b(\d+)(?!fa\b)([a-z]{2,})\b/g, '$1 $2')
        .replace(/([a-z]{3,})2([a-z]{3,})/g, '$1 to $2')
        .match(/[a-z0-9]+/g) ?? [];

const same = (word: string) => SAME.get(word) ?? word;

const stems = (text: string) => wordsOf(text).map(stem).map(same);

const phrase = (text: string) =>
    stems(text)
        .filter((word) => !FILLER.has(word))
        .join(' ');

const ALIASES: Record<string, string[]> = {
    ...aliases,
    ...(imagesAliases as Record<string, string[]>),
    ...(pdfFilesAliases as Record<string, string[]>),
    ...(devAAliases as Record<string, string[]>),
    ...(devBAliases as Record<string, string[]>),
    ...(utilitiesAliases as Record<string, string[]>),
    ...(dataSecurityAiAliases as Record<string, string[]>),
    ...(designSocialBusinessAliases as Record<string, string[]>),
    ...(mediaAliases as Record<string, string[]>),
};

export const meaningTexts = () =>
    ALL_TOOLS.map(({ tool }) => ({
        id: tool.id,
        text: [tool.name, toolDescription(tool.id), ...(ALIASES[tool.id] ?? [])].join('. '),
    }));

const runsFrom = (name: string) => wordsOf(name).map((_, at, all) => all.slice(at).join(''));

const INDEX = ALL_TOOLS.map((hit) => ({
    hit,
    name: new Set([
        ...stems(`${hit.tool.name} ${hit.tool.id.replaceAll('-', ' ')}`),
        ...wordsOf(hit.tool.name).map(stem),
    ]),
    about: new Set(stems(toolDescription(hit.tool.id))),
    phrases: [...new Set((ALIASES[hit.tool.id] ?? []).map(phrase))].filter(
        (alias) => /[a-z]/.test(alias) || alias.length > 2,
    ),
    exact: phrase(hit.tool.name),
    joined: [hit.tool.name, ...(ALIASES[hit.tool.id] ?? [])].flatMap(runsFrom),
}));

const NAMED = [
    ...new Set(
        INDEX.flatMap(({ name, phrases }) => [
            ...name,
            ...phrases.flatMap((said) => said.split(' ')),
        ]),
    ),
];
const KNOWN = new Set([...NAMED, ...SKIP, ...FILLER, ...INDEX.flatMap(({ about }) => [...about])]);

const ENDINGS = /^(r|er|or|tor|ter|ion|ing|ed)$/;

const named = (name: Set<string>, word: string) => {
    if (name.has(word)) return true;
    const base = word.replace(/e$/, '').replace(/fy$/, 'fi');
    return (
        base.length > 3 &&
        [...name].some((part) => part.startsWith(base) && ENDINGS.test(part.slice(base.length)))
    );
};

const firstOwn = (a: boolean[], b: boolean[]) => {
    const at = a.findIndex((own, index) => own !== b[index]);
    return at < 0 ? 0 : a[at] ? -1 : 1;
};

const NEGATED = /\b(?:no|not|without|never|don['’]?t|dont|exclud\w*)\s+(?:any\s+|the\s+)?[\w-]+/gi;

const MOST_READ = 1000;
const MOST_MISSPELT = 12;

const isJoined = (word: string) =>
    word.length > 4 && INDEX.some(({ joined }) => joined.some((run) => run.startsWith(word)));

function respelt(words: string[], typing: boolean) {
    let left = MOST_MISSPELT;
    return words.map((word, at) => {
        const starts =
            typing && at === words.length - 1 && NAMED.some((name) => name.startsWith(word));
        if (word.length < 4 || starts || named(KNOWN, word) || isJoined(word) || !left) return word;
        left -= 1;
        return same(nearest(word, NAMED)) || word;
    });
}

export function rankTools(request: string, limit = 3): { hit: ToolHit; score: number }[] {
    const read = request.slice(0, MOST_READ);
    const kept = read.replace(NEGATED, ' ');
    const whole = respelt(stems(read), !/\s$/.test(request));
    const all = kept.trim() && kept !== read ? respelt(stems(kept), false) : whole;
    const alone = all.length === 1;
    const together = all.join('');
    const words = all.filter(
        (word) => (word.length > 2 || SHORT.has(word)) && !SKIP.has(word) && !FILLER.has(word),
    );
    const joinedUp = words.length > 0 && together.length > 4 ? together : '';
    const last = all.at(-1) ?? '';
    const typing =
        alone || (last.length > 1 && !SKIP.has(last) && !FILLER.has(last) && !/\s$/.test(request))
            ? last
            : '';
    const asked = whole.filter((word) => !FILLER.has(word)).join(' ');
    const unknown = words.filter((word) => word.length > 4 && !KNOWN.has(word));
    const spaced = ` ${asked} `;
    return INDEX.map(({ hit, name, about, phrases, exact, joined }) => {
        const said = phrases.filter((alias) => spaced.includes(` ${alias} `));
        const started =
            typing && !named(name, typing) && [...name].some((part) => part.startsWith(typing))
                ? words.length > 1
                    ? 1
                    : 3
                : 0;
        const score =
            (asked === exact ? 6 : phrases.includes(asked) ? 3 : 0) +
            started +
            words.reduce(
                (sum, word) => sum + (named(name, word) ? 3 : about.has(word) ? 1 : 0),
                spaced.includes(` ${exact} `) ? (exact.includes(' ') ? 8 : 2) : 0,
            ) +
            said.reduce((sum, alias) => sum + 3 + alias.split(' ').length, 0) +
            3 * unknown.filter((word) => joined.some((run) => run.startsWith(word))).length;
        const run = score < 3 && joinedUp && joined.some((own) => own.startsWith(joinedUp));
        return {
            hit,
            score: run ? 3 : score,
            starts: joined[0]?.startsWith(together) ?? false,
            named: words.map((word) => named(name, word)),
        };
    })
        .filter((item) => item.score >= 3)
        .sort(
            (a, b) =>
                b.score - a.score ||
                firstOwn(a.named, b.named) ||
                Number(b.starts) - Number(a.starts) ||
                a.hit.tool.name.length - b.hit.tool.name.length,
        )
        .slice(0, limit)
        .map(({ hit, score }) => ({ hit, score }));
}

const LINKING = new Set(
    'de la el en al se su un le et du au para con por del las los una uno que sin como pour avec des les une dans sur sans aux est mon mes को में से का की के और है في من إلى على عن مع'
        .split(' ')
        .map(folded),
);

const ownWords = (request: string) =>
    (folded(request).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter(
        (word) => word.length > 1 && !LINKING.has(word),
    );

const stemOf = (word: string) => {
    const bare = word.replace(/^(?:وال|بال|لل|ال)(?=.{3})/u, '');
    return /^[a-z]/.test(bare) && bare.length > 6 ? bare.slice(0, 5) : bare;
};

function matchOwnLanguage(request: string) {
    const asked = folded(request.slice(0, MOST_READ)).trim();
    const tools = ALL_TOOLS.map((hit) => ({
        hit,
        name: folded(t(hit.tool.name)),
        about: folded(t(toolDescription(hit.tool.id))),
    }));
    const known = new Set(tools.flatMap(({ name }) => ownWords(name)));
    const words = ownWords(asked).map((word) =>
        tools.some(({ name, about }) => name.includes(stemOf(word)) || about.includes(stemOf(word)))
            ? word
            : nearest(word, known) || word,
    );
    return tools
        .map(({ hit, name, about }) => {
            const score = words.reduce((sum, word) => {
                const stem = stemOf(word);
                return (
                    sum +
                    (name.includes(word)
                        ? 3
                        : name.includes(stem)
                          ? 2
                          : about.includes(stem)
                            ? 1
                            : 0)
                );
            }, 0);
            const places = words.map((word) => name.indexOf(word));
            const inOrder = places.every((place, at) => at === 0 || place >= (places[at - 1] ?? 0));
            return { hit, score, length: name.length, exact: name === asked, inOrder };
        })
        .filter((item) => item.score > 0)
        .sort(
            (a, b) =>
                Number(b.exact) - Number(a.exact) ||
                b.score - a.score ||
                Number(b.inOrder) - Number(a.inOrder) ||
                a.length - b.length,
        );
}

export function matchTools(request: string, limit = 3): ToolHit[] {
    const english = rankTools(request, limit).map((item) => item.hit);
    if (currentLanguage() === 'en') return english;
    const own = matchOwnLanguage(request);
    const all = own.map((item) => item.hit);
    const sure = (own[0]?.score ?? 0) >= ownWords(request).length * 2;
    const named = findToolByName(request.trim());
    return [
        ...new Set([
            ...(named ? [named] : []),
            ...(sure ? [...all, ...english] : [...english, ...all]),
        ]),
    ].slice(0, limit);
}

console.assert(
    matchTools('split into a bluesky thread')[0]?.tool.id === 'thread-splitter' &&
        matchTools('count characters for x')[0]?.tool.id === 'social-character-counter' &&
        matchTools('hashtags for web dev, open source')[0]?.tool.id === 'hashtag-formatter' &&
        matchTools('make a meme that says hi')[0]?.tool.id === 'meme-generator' &&
        matchTools('split this pdf')[0]?.tool.id === 'split-pdf',
    'social requests reach the social tools, and PDF splitting still reaches Split PDF',
);

console.assert(
    matchTools('merge these PDFs').some((hit) => hit.tool.name.toLowerCase().includes('merge')) &&
        matchTools('convert csv to json')[0]?.tool.name === 'CSV to JSON' &&
        matchTools('hello there').length === 0 &&
        matchTools('How many lines?')[0]?.tool.id === 'line-counter' &&
        matchTools('Pull out all the links')[0]?.tool.id === 'extract-urls' &&
        matchTools('image resi', 5).some((hit) => hit.tool.id === 'image-resizer') &&
        matchTools('json', 50).length > 5 &&
        matchTools('json valid')[0]?.tool.id === 'json-validator' &&
        matchTools('find and replace')[0]?.tool.id === 'find-and-replace',
    'requests are matched to tools by whole words and their search phrases',
);
console.assert(
    ['jsno', 'json', 'j'].every((typed) => /json/i.test(matchTools(typed)[0]?.tool.name ?? '')) &&
        matchTools('qrcode')[0]?.tool.id === 'qr-code-generator' &&
        matchTools('compres image')[0]?.tool.id === 'image-compressor' &&
        matchTools('csv2json')[0]?.tool.id === 'csv-to-json' &&
        matchTools('résumé')[0]?.tool.id === 'resume-builder' &&
        matchTools('no background')[0]?.tool.id === 'remove-background',
    'slips, words typed together, one letter and accents still find the tool',
);
console.assert(
    matchTools('password with no numbers')[0]?.tool.id === 'password-generator' &&
        matchTools('generate an ssh key with rsa 4096')[0]?.tool.id === 'ssh-key-generator',
    'negated words don’t pick a tool, and a tie goes to the tool named first',
);
