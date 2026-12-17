import { RECENT_ITEMS, SAVED_ITEMS } from '@/components/app-pages/library-data';
import type { SettingAction, SettingValue } from '@/components/app-pages/settings-data';
import { openApiDocument } from '@/lib/api-docs';
import { downloadText } from '@/lib/download';
import { useChatsStore } from '@/stores/chats';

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

export function importedNote(name: string, text: string) {
    try {
        const parsed: unknown = JSON.parse(text);
        const items = Array.isArray(parsed)
            ? parsed
            : parsed && typeof parsed === 'object' && 'saved' in parsed
              ? [parsed.saved, 'recent' in parsed ? parsed.recent : []].flat()
              : null;
        if (!items) return `${name} isn’t a Library export`;
        return `Imported ${items.length} ${items.length === 1 ? 'item' : 'items'} from ${name}`;
    } catch {
        return `${name} isn’t a Library export`;
    }
}

console.assert(
    importedNote('a.json', '{"saved":[1,2],"recent":[3]}') === 'Imported 3 items from a.json',
    'an export counts saved and recent items',
);
console.assert(
    importedNote('b.json', 'not json') === 'b.json isn’t a Library export',
    'a broken file says so',
);

export function runSettingAction(
    action: SettingAction | undefined,
    onChange: (value: SettingValue) => void,
) {
    if (action === 'export-library')
        downloadText(
            'devtools-library.json',
            JSON.stringify({ saved: SAVED_ITEMS, recent: RECENT_ITEMS }, null, 2),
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
    if (action === 'import-library')
        void pickJson().then((file) =>
            file?.text().then((text) => onChange(importedNote(file.name, text))),
        );
}
