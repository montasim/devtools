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

import catalog from '@/data/catalog.json';
import descriptions from '@/data/tool-descriptions.json';

export type CatalogTool = { id: string; name: string };
export type CatalogSection = { pageType: string; name: string; tools: CatalogTool[] };
export type CatalogGroup = { id: string; label: string; icon: string; sections: CatalogSection[] };

export const GROUPS: CatalogGroup[] = catalog.groups;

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

const ALL_TOOLS: ToolHit[] = [
    ...new Map(
        GROUPS.filter((group) => group.id !== 'ai')
            .flatMap((group) =>
                group.sections.flatMap((section) =>
                    section.tools.map((tool) => ({ tool, group, section })),
                ),
            )
            .reverse()
            .map((hit) => [hit.tool.id, hit] as const),
    ).values(),
];

export const TOOL_TOTAL = ALL_TOOLS.length;

export function searchTools(query: string, limit = Infinity): ToolHit[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return ALL_TOOLS.filter(({ tool }) => {
        const known = `${tool.name.toLowerCase()} ${tool.id.replaceAll('-', ' ')}`;
        return words.every((word) => known.includes(word));
    })
        .sort((a, b) => {
            const first = words[0] ?? '';
            return (
                Number(b.tool.name.toLowerCase().startsWith(first)) -
                    Number(a.tool.name.toLowerCase().startsWith(first)) ||
                a.tool.name.length - b.tool.name.length
            );
        })
        .slice(0, limit);
}

console.assert(
    searchTools('image').length > 8,
    'a search lists every matching tool unless a limit is given',
);
console.assert(
    GROUPS.length === 13 && ALL_TOOLS.length === 577,
    'the catalogue must hold 13 groups and all 577 tools',
);
console.assert(
    findTool('json-validator')?.group.id === 'data',
    'a tool in two groups opens in its first group',
);
console.assert(
    searchTools('json valid').length === 1 &&
        searchTools('json valid')[0]?.tool.name.toLowerCase() === 'json validator',
    'search must find tools by name',
);
console.assert(
    searchTools('find and replace')[0]?.tool.id === 'find-and-replace',
    'search reads & as and',
);

export function findTool(id: string): ToolHit | undefined {
    return ALL_TOOLS.find((hit) => hit.tool.id === id);
}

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

export function matchTools(request: string, limit = 3): ToolHit[] {
    const words = (request.toLowerCase().match(/[a-z0-9]+/g) ?? [])
        .filter((word) => word.length > 2 && !SKIP.has(word))
        .map((word) => (word.length > 4 ? word.replace(/(es|s|ing|ed)$/, '') : word));
    if (words.length === 0) return [];
    return ALL_TOOLS.map((hit) => {
        const name = hit.tool.name.toLowerCase();
        const about = toolDescription(hit.tool.id).toLowerCase();
        const score = words.reduce(
            (sum, word) => sum + (name.includes(word) ? 3 : about.includes(word) ? 1 : 0),
            request.toLowerCase().includes(name) ? 2 : 0,
        );
        return { hit, score };
    })
        .filter((item) => item.score >= 3)
        .sort((a, b) => b.score - a.score || a.hit.tool.name.length - b.hit.tool.name.length)
        .slice(0, limit)
        .map((item) => item.hit);
}

console.assert(
    matchTools('merge these PDFs').some((hit) => hit.tool.name.toLowerCase().includes('merge')) &&
        matchTools('convert csv to json')[0]?.tool.name === 'CSV to JSON' &&
        matchTools('hello there').length === 0,
    'requests are matched to tools by their words',
);
