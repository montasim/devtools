import { GROUPS, searchTools } from '@/lib/catalog';

export const PAGE_PATHS = {
    Home: '/',
    'AI workspace': '/ai',
    Library: '/library',
    Share: '/share',
    'URL shortener': '/short',
    MCP: '/mcp',
    Games: '/games',
    Settings: '/settings',
} as const;

export type PageLabel = keyof typeof PAGE_PATHS;

export function isPageLabel(label: string): label is PageLabel {
    return label in PAGE_PATHS;
}

export function toolIdFor(name: string): string | undefined {
    const wanted = name.toLowerCase();
    const exact = GROUPS.flatMap((group) => group.sections)
        .flatMap((section) => section.tools)
        .find((tool) => tool.name.toLowerCase() === wanted);
    return exact?.id ?? searchTools(name, 1)[0]?.tool.id;
}

console.assert(toolIdFor('JSON Validator') !== undefined, 'tools are found by their name');
