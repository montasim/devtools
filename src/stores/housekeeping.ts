import { removeUnusedModels } from '@/lib/model-storage';
import { askToKeep } from '@/lib/persist-storage';
import { useChatsStore } from '@/stores/chats';
import { useLibraryStore } from '@/stores/library';
import { fetchModelOnFirstVisit } from '@/stores/first-visit-model';
import { readSetting } from '@/stores/settings';

const DAY_MS = 86_400_000;

export function daysIn(label: string) {
    const count = Number(label.match(/^\d+/)?.[0]);
    if (!count) return null;
    return /year/.test(label) ? count * 365 : count;
}

console.assert(
    daysIn('30 days') === 30 &&
        daysIn('1 year') === 365 &&
        daysIn('Never') === null &&
        daysIn('Forever') === null,
    'a keep-for label reads as days',
);

export function pruneChats(before: number) {
    const chats = useChatsStore.getState();
    for (const chat of chats.started) {
        const last = chats.threads[chat]?.at(-1)?.at;
        if (last !== undefined && last < before) useChatsStore.getState().remove(chat);
    }
}

export function pruneRecent(before: number) {
    useLibraryStore
        .getState()
        .setRecent((items) => items.filter((item) => item.at === undefined || item.at >= before));
}

let done = false;

export function tidyOnStart(now = Date.now()) {
    if (done || typeof window === 'undefined') return;
    done = true;
    const models = daysIn(readSetting<string>('AI models: Remove models not used for', 'Never'));
    if (models) void removeUnusedModels(models, now).catch(() => undefined);
    const chats = daysIn(readSetting<string>('AI workspace: Keep chats for', '90 days'));
    if (chats) pruneChats(now - chats * DAY_MS);
    const recent = daysIn(readSetting<string>('Storage: Keep Recent for', '30 days'));
    if (recent) pruneRecent(now - recent * DAY_MS);
    if (readSetting<boolean>('Storage: Keep this data when space runs low', true) !== false)
        void askToKeep();
    fetchModelOnFirstVisit();
}
