import type { LibraryItem } from '@/components/app-pages/library-data';
import type { SettingAction, SettingValue } from '@/components/app-pages/settings-data';
import { openApiDocument } from '@/lib/api-docs';
import { downloadText } from '@/lib/download';
import { useChatsStore } from '@/stores/chats';
import { useLearntChoices } from '@/stores/learnt-choices';
import { isLibraryItem, useLibraryStore } from '@/stores/library';

function pickJson(): Promise<File | undefined> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.addEventListener('cancel', () => resolve(undefined));
        input.addEventListener('change', () => resolve(input.files?.[0]));
        input.click();
    });
}

export function libraryItemsIn(text: string): LibraryItem[] | null {
    try {
        const parsed: unknown = JSON.parse(text);
        const list = Array.isArray(parsed)
            ? parsed
            : parsed && typeof parsed === 'object' && 'saved' in parsed
              ? [parsed.saved, 'recent' in parsed ? parsed.recent : []].flat()
              : null;
        return list ? list.filter(isLibraryItem) : null;
    } catch {
        return null;
    }
}

export function importedNote(name: string, found: number | null, added: number) {
    if (found === null || found === 0) return `${name} isn’t a Library export`;
    const skipped = found - added;
    return `Added ${added} ${added === 1 ? 'item' : 'items'} from ${name}${skipped ? ` · ${skipped} already there` : ''}`;
}

console.assert(libraryItemsIn('not json') === null, 'a broken file has no items');
console.assert(
    libraryItemsIn('{"saved":[{"title":"x"}]}')?.length === 0,
    'partial items are skipped',
);
console.assert(
    importedNote('a.json', 3, 2) === 'Added 2 items from a.json · 1 already there',
    'an import says what it added',
);

export function runSettingAction(
    action: SettingAction | undefined,
    onChange: (value: SettingValue) => void,
) {
    const library = useLibraryStore.getState();
    if (action === 'export-library')
        downloadText(
            'devtools-library.json',
            JSON.stringify({ saved: library.saved, recent: library.recent }, null, 2),
            'application/json',
        );
    if (action === 'openapi')
        downloadText(
            'openapi.json',
            JSON.stringify(openApiDocument(), null, 2),
            'application/json',
        );
    if (action === 'clear-chats') {
        useChatsStore.getState().clear();
        onChange(true);
    }
    if (action === 'clear-learnt') useLearntChoices.getState().clear();
    if (action === 'clear-library') {
        library.clear();
        onChange(true);
    }
    if (action === 'import-library')
        void pickJson().then((file) =>
            file?.text().then((text) => {
                const items = libraryItemsIn(text);
                const added = items ? useLibraryStore.getState().addAll(items) : 0;
                onChange(importedNote(file.name, items?.length ?? null, added));
            }),
        );
}
