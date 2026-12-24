import type { RefEntry } from '@/tools/dev-ref/reference';

export type KeyRecord = {
    number: number;
    type: 'keydown' | 'keyup';
    key: string;
    code: string;
    keyCode: number;
    location: number;
    repeat: boolean;
    isComposing: boolean;
    modifiers: string[];
};

const GLYPHS: Record<string, string> = {
    ' ': '␣',
    Enter: '↵',
    Tab: '⇥',
    Shift: '⇧',
    Control: '⌃',
    Alt: '⌥',
    AltGraph: '⌥',
    Meta: '⌘',
    CapsLock: '⇪',
    Backspace: '⌫',
    Delete: '⌦',
    Escape: 'Esc',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    PageUp: '⇞',
    PageDown: '⇟',
    Home: '↖',
    End: '↘',
    Dead: '´',
};
const LOCATIONS = ['Standard', 'Left', 'Right', 'Number pad'];
const MODIFIERS: Record<string, string> = {
    Control: 'ctrlKey',
    Shift: 'shiftKey',
    Alt: 'altKey',
    Meta: 'metaKey',
};
const HELD = [...Object.keys(MODIFIERS), 'AltGraph', 'CapsLock', 'NumLock'];

export const recordOf = (event: KeyboardEvent, number: number): KeyRecord => ({
    number,
    type: event.type === 'keyup' ? 'keyup' : 'keydown',
    key: event.key,
    code: event.code,
    keyCode: event.keyCode,
    location: event.location,
    repeat: event.repeat,
    isComposing: event.isComposing,
    modifiers: HELD.filter((name) => event.getModifierState(name)),
});

export function keyEntry(record: KeyRecord): RefEntry {
    const { key, code, modifiers, number, type } = record;
    const shown = key === ' ' ? 'Space' : key || 'Unidentified';
    const others = modifiers.filter((name) => name !== key && !name.endsWith('Lock'));
    const checks = [
        code ? `event.code === '${code}'` : `event.key === ${JSON.stringify(key)}`,
        ...others.flatMap((name) => (MODIFIERS[name] ? [`event.${MODIFIERS[name]}`] : [])),
    ];
    return {
        value: GLYPHS[key] ?? (key.length <= 3 ? key.toUpperCase() : key.slice(0, 3)),
        name: `${type} · ${[...others, shown].join(' + ')}`,
        detail: `code ${code || 'none'} · keyCode ${record.keyCode}${record.repeat ? ' · repeat' : ''} · #${number}`,
        category: type,
        about:
            record.keyCode === 229
                ? 'An on-screen or language keyboard typed this, so the browser doesn’t say which key it was.'
                : undefined,
        facts: {
            key: key === ' ' ? '" " (space)' : shown,
            code: code || 'Not sent',
            keyCode: `${record.keyCode} (old)`,
            Location: LOCATIONS[record.location] ?? String(record.location),
            Held: others.join(', ') || 'None',
            Locks: modifiers.filter((name) => name.endsWith('Lock')).join(', ') || 'None',
            repeat: String(record.repeat),
            isComposing: String(record.isComposing),
        },
        example: [checks.join(' && ')],
    };
}

const PASSED = new Set(['Tab', 'F5', 'F12']);
const FIELDS = 'input, textarea, select, [contenteditable="true"], [role="combobox"]';
const OVERLAYS = '[role="dialog"], [role="menu"], [role="listbox"]';

export function keyTreatment(event: KeyboardEvent): 'ignore' | 'record' | 'hold' {
    const target = event.target instanceof Element ? event.target : undefined;
    if (target?.closest(OVERLAYS)) return 'ignore';
    if (PASSED.has(event.key) || target?.closest(FIELDS)) return 'record';
    if ((event.key === 'Enter' || event.key === ' ') && target?.closest('button, a'))
        return 'record';
    if ((event.ctrlKey || event.metaKey) && /^[crw+=0-]$/i.test(event.key)) return 'record';
    return 'hold';
}

const pressed: KeyRecord = {
    number: 4,
    type: 'keydown',
    key: 'K',
    code: 'KeyK',
    keyCode: 75,
    location: 0,
    repeat: false,
    isComposing: false,
    modifiers: ['Control', 'Shift', 'NumLock'],
};
console.assert(
    keyEntry(pressed).example?.[0] === "event.code === 'KeyK' && event.ctrlKey && event.shiftKey" &&
        keyEntry(pressed).name === 'keydown · Control + Shift + K',
    'the check names the key and the keys held with it',
);
