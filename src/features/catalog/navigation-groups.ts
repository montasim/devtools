import type { IconSvgElement } from '@hugeicons/react';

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

export const NAVIGATION_GROUPS = COLLECTION_IDS.map((collection) => ({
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
