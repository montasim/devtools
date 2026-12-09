import type { IconSvgElement } from '@hugeicons/react';

import { isAiTask } from '@/features/ai/ai-tasks';
import { taskLink } from '@/features/json/tasks/registry';

import {
    COLLECTION_IDS,
    COLLECTIONS,
    collectionCount,
    collectionLink,
    featuredTools,
    type CollectionId,
} from './collections';
import { CATALOG, catalogGroupId, type CatalogTool } from './tools';

export interface NavigationGroup {
    id: string;
    group: string;
    icon: IconSvgElement;
    items: CatalogTool[];
    collection?: CollectionId;
}

export const CATALOG_NAVIGATION_GROUPS: NavigationGroup[] = CATALOG.map((group) => ({
    ...group,
    id: catalogGroupId(group.group),
    icon: group.items[0].icon,
}));

// AI tools first: the rest keep the catalogue's order
const NAVIGATION_ORDER = ['ai', ...COLLECTION_IDS.filter((id) => id !== 'ai')] as const;

export const NAVIGATION_GROUPS = NAVIGATION_ORDER.map((collection) => ({
    id: 'browse-' + collection,
    collection,
    group: COLLECTIONS[collection].label,
    icon: COLLECTIONS[collection].icon,
    items: featuredTools(collection).map(({ task, name, description, icon }) => ({
        name,
        description,
        icon,
        route: taskLink(task),
        tabs: [],
        ai: isAiTask(task),
    })),
})) satisfies NavigationGroup[];

export function navigationGroupCount(group: NavigationGroup) {
    return group.collection ? collectionCount(group.collection) : group.items.length;
}

export function allWorkflowsLink(collection: CollectionId) {
    return {
        route: { ...collectionLink(collection), hash: 'all' },
        label: `All ${collectionCount(collection)} workflows`,
    };
}
