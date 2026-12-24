import { noteSettingChange } from '@/stores/settings-history';
import { useShortcutsStore } from '@/stores/shortcuts';

const SECTION = 'Keyboard shortcuts: ';

const keysNow = (label: string) =>
    useShortcutsStore.getState().overrides[label]?.map((keys) => keys.join(' '));

export function useShortcutBindings() {
    return useShortcutsStore((state) => state.overrides);
}

export function saveShortcut(label: string, keys: string[][]) {
    const before = keysNow(label);
    useShortcutsStore.getState().save(label, keys);
    noteSettingChange(SECTION + label, before, keysNow(label));
}

export function resetShortcut(label: string) {
    const before = keysNow(label);
    useShortcutsStore.getState().reset(label);
    noteSettingChange(SECTION + label, before);
}

export function resetShortcuts() {
    Object.keys(useShortcutsStore.getState().overrides).forEach(resetShortcut);
}

export function putShortcutBack(key: string, keys?: string[]) {
    if (!key.startsWith(SECTION) || (keys !== undefined && !Array.isArray(keys))) return false;
    const label = key.slice(SECTION.length);
    if (keys)
        saveShortcut(
            label,
            keys.map((one) => one.split(' ')),
        );
    else resetShortcut(label);
    return true;
}

export function pressedKeys(
    event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
) {
    if (
        [
            'Control',
            'Meta',
            'Alt',
            'Shift',
            'Tab',
            'Escape',
            'Dead',
            'Process',
            'Unidentified',
        ].includes(event.key)
    )
        return [];
    const names: Record<string, string> = {
        ArrowUp: '↑',
        ArrowDown: '↓',
        ArrowLeft: '←',
        ArrowRight: '→',
        ' ': 'Space',
    };
    return [
        event.ctrlKey || event.metaKey ? '⌘' : '',
        event.altKey ? 'Alt' : '',
        event.shiftKey && !(event.key.length === 1 && /[^a-z0-9 ]/i.test(event.key)) ? '⇧' : '',
        names[event.key] ?? event.key.toUpperCase(),
    ].filter(Boolean);
}
