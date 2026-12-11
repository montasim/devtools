import { usePreference } from '@/features/utilities/preferences';

/** One shortcut: what it does and its keys (`mod` is ⌘ on Apple devices, Ctrl elsewhere). */
export interface Shortcut {
    label: string;
    keys: string[];
    /** A single key: works only while not typing, and the Single-key setting can turn it off. */
    single?: string;
}

/** Every shortcut, grouped by where it works, as the spec's shortcut sheet lists them. */
export const SHORTCUT_GROUPS: [string, Shortcut[]][] = [
    [
        'Everywhere',
        [
            { label: 'Search everything', keys: ['mod', 'K'] },
            { label: 'Show this list', keys: ['?'] },
            { label: 'Switch theme', keys: ['mod', 'Shift', 'L'] },
            { label: 'Show or hide the sidebar', keys: ['['], single: 'toggle-sidebar' },
        ],
    ],
    [
        'On a tool',
        [
            { label: 'Copy result', keys: ['mod', 'Shift', 'C'] },
            { label: 'Save to Library', keys: ['mod', 'S'] },
            { label: 'Import a file or URL', keys: ['mod', 'O'] },
            { label: 'Next / previous task', keys: ['Alt', '↓', '/', '↑'] },
            { label: 'Open the guide', keys: ['H'], single: 'guide' },
            { label: 'Download', keys: ['D'], single: 'download' },
            { label: 'Copy a share link', keys: ['L'], single: 'share' },
        ],
    ],
    ['In editors', [{ label: 'Undo · Redo', keys: ['mod', 'Z', '·', 'mod', 'Shift', 'Z'] }]],
];

/** The flat list (the developer page's reference table). */
export const SHORTCUTS: [string, string[]][] = SHORTCUT_GROUPS.flatMap(([, list]) =>
    list.map((s): [string, string[]] => [s.label, s.keys]),
);

export const SINGLE_KEYS_PREFERENCE = 'shortcuts.single-keys';

/** Whether D, L, H and [ are on (Settings → Keyboard shortcuts). On by default. */
export const useSingleKeys = () => usePreference(SINGLE_KEYS_PREFERENCE, true);

/**
 * The control a single-key shortcut presses: the page's own Download, Share, Guide and sidebar
 * buttons, so a key does exactly what the button does. Returns false when the page has none.
 */
export function runShortcut(action: string): boolean {
    const selector: Record<string, string> = {
        download: 'main [aria-label="Download"]:not(:disabled)',
        // shortcut: opens the Share panel; the one-press "copy a 7-day link" comes with Phase 6's Share
        share: '[aria-label="Task bar"] [aria-label="Share"]:not(:disabled)',
        guide: '[aria-label="Task bar"] [aria-label="Guide"]',
        'toggle-sidebar': '[data-action="toggle-sidebar"], [aria-label="Open the tools menu"]',
    };
    const target = [...document.querySelectorAll<HTMLElement>(selector[action] ?? '')].find(
        (el) => el.offsetParent !== null,
    );
    target?.click();
    return !!target;
}

/** The single key pressed, if it is one of ours (no modifiers). */
export function singleKeyAction(e: KeyboardEvent): string | undefined {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    for (const [, list] of SHORTCUT_GROUPS)
        for (const s of list) if (s.single && s.keys[0] === key) return s.single;
}
