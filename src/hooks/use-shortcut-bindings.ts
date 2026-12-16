import { useShortcutsStore } from '@/stores/shortcuts';

export function useShortcutBindings() {
    return useShortcutsStore((state) => state.overrides);
}

export function saveShortcut(label: string, keys: string[][]) {
    useShortcutsStore.getState().save(label, keys);
}

export function resetShortcut(label: string) {
    useShortcutsStore.getState().reset(label);
}

export function resetShortcuts() {
    useShortcutsStore.getState().resetAll();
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
