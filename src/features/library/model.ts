import type { TaskId } from '@/features/json/tasks/registry';

/** Saved and Recent stay on this device; shared links live in Postgres (we keep a local index of yours). */
export interface SavedItem {
    id: string;
    title: string;
    task: TaskId;
    content: string;
    /** Compare only. */
    contentB?: string;
    createdAt: number;
}

export interface RecentItem {
    id: string;
    task: TaskId;
    content: string;
    contentB?: string;
    createdAt: number;
}

/** A link you created. The owner token proves it's yours when revoking. */
export interface OwnedLink {
    code: string;
    title: string | null;
    task: TaskId;
    createdAt: number;
    /** Epoch ms, or null = never expires. */
    expiresAt: number | null;
    protected: boolean;
    ownerToken: string;
    revoked?: boolean;
    /** Epoch ms when it was stopped here. */
    endedAt?: number;
    /** URL shortener: the destination page's title and site, when it could be read. */
    page?: { title: string; site: string };
    /** Share: the format the text was shared as. */
    format?: string;
}

export const LIBRARY_KEYS = {
    saved: 'library:saved',
    recent: 'library:recent',
    links: 'library:links',
} as const;
export const RECENT_LIMIT = 20;
/** Recent work older than this drops out of the library. */
export const RECENT_DAYS = 7;

export type LibraryTab = 'saved' | 'shared' | 'recent';
