import BROWSE from '@/data/browse.json' with { type: 'json' };
import { browseSections, byName, findTool, type CatalogGroup, type ToolHit } from '@/lib/catalog';

export type BrowseSort = 'recommended' | 'popular' | 'recent' | 'az';

type BrowseGroup = {
    detail: string;
    featured: string[];
    popular: string[];
    recommended?: string[];
    worksWith?: Record<string, string[]>;
    rest?: string;
};

type BrowseFilter = { label: string; hits: ToolHit[] };

const DATA: Record<string, BrowseGroup> = BROWSE;
const ON_DEVICE = 'Tools that run a model on your device; files and text stay here';

const isHit = (hit: ToolHit | undefined): hit is ToolHit => hit !== undefined;

const rankIn = (ids: readonly string[], hit: ToolHit) => {
    const at = ids.indexOf(hit.tool.id);
    return at < 0 ? ids.length : at;
};

export const browseText = (id: string) => DATA[id]?.detail ?? ON_DEVICE;

export function browseHits(group: CatalogGroup): ToolHit[] {
    const ids = browseSections(group).flatMap((section) => section.tools.map((tool) => tool.id));
    return [...new Set(ids)].map(findTool).filter(isHit);
}

export function browseFilters(group: CatalogGroup, hits: ToolHit[]): BrowseFilter[] {
    const all = { label: 'All', hits };
    const { worksWith, rest } = DATA[group.id] ?? {};
    if (worksWith) {
        const named = new Set(Object.values(worksWith).flat());
        return [
            all,
            ...(rest
                ? [
                      {
                          label: `Works with ${rest}`,
                          hits: hits.filter((hit) => !named.has(hit.tool.id)),
                      },
                  ]
                : []),
            ...Object.entries(worksWith).map(([label, ids]) => ({
                label: `Works with ${label}`,
                hits: hits.filter((hit) => ids.includes(hit.tool.id)),
            })),
        ];
    }
    const sections = new Map<string, Set<string>>();
    for (const { name, tools } of browseSections(group))
        for (const tool of tools)
            sections.set(name, (sections.get(name) ?? new Set()).add(tool.id));
    if (sections.size < 2) return [all];
    return [
        all,
        ...[...sections].map(([label, ids]) => ({
            label,
            hits: hits.filter((hit) => ids.has(hit.tool.id)),
        })),
    ];
}

export function browseOrder(id: string, hits: ToolHit[], sort: BrowseSort, recent: string[]) {
    const { featured = [], popular = [], recommended } = DATA[id] ?? {};
    const first = [...featured, ...popular];
    const ids =
        sort === 'az'
            ? []
            : sort === 'recent'
              ? recent
              : sort === 'popular'
                ? first
                : (recommended ?? first);
    return [...hits].sort(
        (a, b) =>
            rankIn(ids, a) - rankIn(ids, b) ||
            (sort === 'az' || !recommended
                ? byName(a.tool.name, b.tool.name)
                : rankIn(recommended, a) - rankIn(recommended, b)),
    );
}

export function browseHighlights(id: string, hits: ToolHit[]) {
    const { featured = [], popular = [] } = DATA[id] ?? {};
    const spare = browseOrder(id, hits, 'recommended', []).map((hit) => hit.tool.id);
    const fill = (ids: string[], size: number, used: string[]) =>
        [...ids, ...spare.filter((tool) => !ids.includes(tool) && !used.includes(tool))]
            .slice(0, size)
            .map(findTool)
            .filter(isHit);
    const top = fill(featured, 3, popular);
    const used = top.map((hit) => hit.tool.id);
    return {
        featured: top,
        popular: fill(popular, Math.max(2, popular.length + (popular.length % 2)), used),
    };
}

console.assert(
    Object.values(DATA).every(({ featured, popular, recommended = [], worksWith = {} }) =>
        [...featured, ...popular, ...recommended, ...Object.values(worksWith).flat()].every((id) =>
            isHit(findTool(id)),
        ),
    ),
    'every tool named on a browse page exists',
);
