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

export function searchTools(query: string, limit = 8): ToolHit[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return ALL_TOOLS.filter(({ tool }) =>
        words.every((word) => tool.name.toLowerCase().includes(word)),
    )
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
    GROUPS.length === 13 && ALL_TOOLS.length === 575,
    'the catalogue must hold 13 groups and all 575 tools',
);
console.assert(
    findTool('validate')?.group.id === 'data',
    'a tool in two groups opens in its first group',
);
console.assert(
    searchTools('json valid').length === 1 &&
        searchTools('json valid')[0]?.tool.name.toLowerCase() === 'json validator',
    'search must find tools by name',
);

export function findTool(id: string): ToolHit | undefined {
    return ALL_TOOLS.find((hit) => hit.tool.id === id);
}

export const PAGE_TYPE_NAMES: Record<string, { group: string; name: string }> = catalog.pageTypes;

const DESCRIPTIONS: Record<string, string> = descriptions;

export function toolDescription(id: string) {
    return DESCRIPTIONS[id] ?? '';
}
