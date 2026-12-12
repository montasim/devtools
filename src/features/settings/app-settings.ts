import { useEffect } from 'react';

import { usePreference, useUtilityPreferences } from '@/features/utilities/preferences';

/*
 * The app-wide settings on /settings that are plain values: their labels, choices and defaults, and
 * where each one takes effect. Settings with their own UI (the models, the shortcuts switch, the AI
 * workspace's learning) stay with that UI.
 */

export type SettingCategory =
    | 'general'
    | 'appearance'
    | 'editors'
    | 'ai-models'
    | 'ai-workspace'
    | 'data'
    | 'keyboard'
    | 'api'
    | 'about';

interface Choice {
    value: string;
    label: string;
}

export interface SettingDef {
    id: string;
    cat: SettingCategory;
    name: string;
    about: string;
    /** Choices for a segmented control; none means an on/off switch. */
    choices?: Choice[];
    fallback: string | boolean;
}

const choices = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

export const SETTINGS = [
    {
        id: 'start',
        cat: 'general',
        name: 'Start page',
        about: 'What opens when you come back to DevTools.',
        choices: choices(['home', 'Home'], ['last', 'Last tool'], ['ai', 'AI workspace']),
        fallback: 'home',
    },
    {
        id: 'update-results',
        cat: 'general',
        name: 'Update results',
        about: 'Most tools work as you type. Slow ones (hashing, AI, big files) always wait for Run.',
        choices: choices(['type', 'As you type'], ['pause', 'After a pause'], ['run', 'On Run']),
        fallback: 'type',
    },
    {
        id: 'recent-tools',
        cat: 'general',
        name: 'Recent tools in the sidebar',
        about: 'How many recent tools the sidebar lists under Favourites.',
        choices: choices(['0', 'None'], ['3', '3'], ['5', '5'], ['10', '10']),
        fallback: '5',
    },
    {
        id: 'home-drop',
        cat: 'general',
        name: 'A file dropped on Home',
        about: 'Suggest the tool that fits it, or open it in the AI workspace.',
        choices: choices(['suggest', 'Suggest a tool'], ['ai', 'AI workspace']),
        fallback: 'suggest',
    },
    {
        id: 'notices',
        cat: 'general',
        name: 'Notices',
        about: 'Where they appear on larger screens. Phones always show them at the top.',
        choices: choices(['bottom', 'Bottom right'], ['top', 'Top right']),
        fallback: 'bottom',
    },
    {
        id: 'notices-longer',
        cat: 'general',
        name: 'Keep notices longer',
        about: 'Undo and error notices stay 10 s instead of 5 s.',
        fallback: false,
    },
    {
        id: 'done-sound',
        cat: 'general',
        name: 'Sound when long work finishes',
        about: 'A short sound when a compress, convert or AI run is done and the tab is in the background.',
        fallback: false,
    },
    {
        id: 'unsaved-warning',
        cat: 'general',
        name: 'Ask before leaving unsaved work',
        about: 'Warns when you close a tool with work that isn’t saved in your Library.',
        fallback: true,
    },
    {
        id: 'whats-new',
        cat: 'general',
        name: 'Show what’s new after an update',
        about: 'A short card on Home, once per update.',
        fallback: true,
    },
    {
        id: 'accent',
        cat: 'appearance',
        name: 'Accent colour',
        about: 'Buttons, selections and focus rings.',
        choices: choices(
            ['green', 'Green'],
            ['blue', 'Blue'],
            ['violet', 'Violet'],
            ['pink', 'Pink'],
            ['orange', 'Orange'],
            ['amber', 'Amber'],
        ),
        fallback: 'green',
    },
    {
        id: 'ui-size',
        cat: 'appearance',
        name: 'Interface size',
        about: 'Text and controls everywhere, without the browser’s zoom.',
        choices: choices(['90', '90%'], ['100', '100%'], ['110', '110%'], ['125', '125%']),
        fallback: '100',
    },
    {
        id: 'group-colours',
        cat: 'appearance',
        name: 'Group colours',
        about: 'Each group’s own colour on its icons, on Home and in search.',
        fallback: true,
    },
    {
        id: 'contrast',
        cat: 'appearance',
        name: 'Contrast',
        about: 'Stronger borders and text for low-contrast screens.',
        choices: choices(['standard', 'Standard'], ['more', 'More']),
        fallback: 'standard',
    },
    {
        id: 'editor-font',
        cat: 'editors',
        name: 'Font',
        about: 'Code and text editors.',
        choices: choices(['jetbrains', 'JetBrains Mono'], ['system', 'System monospace']),
        fallback: 'jetbrains',
    },
    {
        id: 'editor-line-height',
        cat: 'editors',
        name: 'Line height',
        about: 'Space between lines in the editors.',
        choices: choices(['tight', 'Tight'], ['normal', 'Normal'], ['roomy', 'Roomy']),
        fallback: 'normal',
    },
    {
        id: 'editor-ligatures',
        cat: 'editors',
        name: 'Ligatures',
        about: 'Join characters like => and != into one glyph.',
        fallback: false,
    },
    {
        id: 'editor-indent',
        cat: 'editors',
        name: 'Indent with',
        about: 'What the Tab key types in an editor.',
        choices: choices(['spaces', 'Spaces'], ['tabs', 'Tabs']),
        fallback: 'spaces',
    },
    {
        id: 'editor-close-brackets',
        cat: 'editors',
        name: 'Close brackets and quotes',
        about: 'Typing ( [ { or " adds the closing one.',
        fallback: true,
    },
    {
        id: 'editor-current-line',
        cat: 'editors',
        name: 'Highlight the current line',
        about: 'A band behind the line the caret is on (when lines don’t wrap).',
        fallback: true,
    },
    {
        id: 'editor-whitespace',
        cat: 'editors',
        name: 'Show whitespace',
        about: 'Spaces as · and tabs as →, at the ends of lines or everywhere.',
        choices: choices(['none', 'None'], ['trailing', 'Trailing'], ['all', 'All']),
        fallback: 'trailing',
    },
    {
        id: 'editor-format-json',
        cat: 'editors',
        name: 'Format JSON on paste',
        about: 'Pasting JSON into a JSON input pretty-prints it.',
        fallback: false,
    },
    {
        id: 'editor-keys',
        cat: 'editors',
        name: 'Key bindings',
        about: 'The common Emacs or Vim moves in the editors (Esc for Vim’s normal mode).',
        choices: choices(['default', 'Default'], ['vim', 'Vim'], ['emacs', 'Emacs']),
        fallback: 'default',
    },
    {
        id: 'model-ask',
        cat: 'ai-models',
        name: 'Ask before every download',
        about: 'Models over 100 MB (the Translator) always ask first; this asks for every model.',
        fallback: false,
    },
    {
        id: 'model-unused',
        cat: 'ai-models',
        name: 'Remove models not used for',
        about: 'Frees space; a tool downloads the model again when it needs it.',
        choices: choices(['0', 'Never'], ['30', '30 days'], ['90', '90 days'], ['180', '180 days']),
        fallback: '0',
    },
    {
        id: 'ai-step-settings',
        cat: 'ai-workspace',
        name: 'Each step’s settings',
        about: 'How a proposed tool shows its settings in the chat.',
        choices: choices(['collapsed', 'Collapsed'], ['open', 'Open']),
        fallback: 'collapsed',
    },
    {
        id: 'ai-open-tool',
        cat: 'ai-workspace',
        name: 'Open a tool from the chat',
        about: 'Beside the chat keeps the conversation on screen on wide windows; smaller ones always open the full page.',
        choices: choices(['beside', 'Beside the chat'], ['page', 'Full page']),
        fallback: 'beside',
    },
    {
        id: 'ai-voice',
        cat: 'ai-workspace',
        name: 'Voice typing',
        about: 'Speak requests. Needs the Voice typing model.',
        fallback: true,
    },
    {
        id: 'ai-keep-chats',
        cat: 'ai-workspace',
        name: 'Keep chats for',
        about: 'Older chats are removed from this browser; pinned chats stay.',
        choices: choices(['0', 'Always'], ['30', '30 days'], ['90', '90 days'], ['365', '1 year']),
        fallback: '0',
    },
    {
        id: 'ai-decided',
        cat: 'ai-workspace',
        name: 'Show how it decided',
        about: 'The steps and scores behind each proposed tool, above the answer.',
        choices: choices(['folded', 'Folded'], ['opened', 'Opened'], ['hidden', 'Hidden']),
        fallback: 'folded',
    },
] as const satisfies readonly SettingDef[];

export type SettingId = (typeof SETTINGS)[number]['id'];
type ValueOf<I extends SettingId> = Extract<
    (typeof SETTINGS)[number],
    { id: I }
>['fallback'] extends boolean
    ? boolean
    : string;

const key = (id: SettingId) => 'settings.' + id;
const def = (id: SettingId) => SETTINGS.find((s) => s.id === id)!;

/** A setting's value and setter, for React. */
export function useSetting<I extends SettingId>(id: I) {
    return usePreference<ValueOf<I>>(key(id), def(id).fallback as ValueOf<I>);
}

/** A setting's value outside React (event handlers, timers). */
export function readSetting<I extends SettingId>(id: I): ValueOf<I> {
    return (useUtilityPreferences.getState().values[key(id)] ?? def(id).fallback) as ValueOf<I>;
}

const LINE_HEIGHT = { tight: '1.25rem', normal: '1.5rem', roomy: '1.75rem' } as const;
const LAST_TOOL = 'devtools:last-tool';
const STARTED = 'devtools:started';

/** Applies the appearance and editor settings to the page; mounted once in the shell. */
export function useApplySettings(pathname: string) {
    const [size] = useSetting('ui-size');
    const [contrast] = useSetting('contrast');
    const [font] = useSetting('editor-font');
    const [lineHeight] = useSetting('editor-line-height');
    const [ligatures] = useSetting('editor-ligatures');
    const [accent] = useSetting('accent');
    const [groupColours] = useSetting('group-colours');
    useEffect(() => {
        const root = document.documentElement;
        root.style.fontSize = size === '100' ? '' : `${size}%`;
        root.toggleAttribute('data-contrast-more', contrast === 'more');
        root.style.setProperty(
            '--editor-font',
            font === 'system' ? 'ui-monospace, monospace' : 'var(--font-mono)',
        );
        root.style.setProperty(
            '--editor-lh',
            LINE_HEIGHT[lineHeight as keyof typeof LINE_HEIGHT] ?? LINE_HEIGHT.normal,
        );
        root.style.setProperty('--editor-liga', ligatures ? 'normal' : 'none');
        if (accent === 'green') root.removeAttribute('data-accent');
        else root.setAttribute('data-accent', accent);
        root.toggleAttribute('data-group-colours-off', !groupColours);
    }, [size, contrast, font, lineHeight, ligatures, accent, groupColours]);
    // Settings → Remove models not used for: once a visit, when the page is quiet
    useEffect(() => {
        const t = window.setTimeout(
            () => void import('@/features/ai/models').then((m) => m.removeUnusedModels()),
            15_000,
        );
        return () => window.clearTimeout(t);
    }, []);
    // A visit that starts anywhere but Home never redirects later (Home's own check runs first)
    useEffect(() => {
        if (pathname !== '/') markStarted();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first page counts
    }, []);
    // Remember the last tool page, for Start page → Last tool
    useEffect(() => {
        if (!pathname.startsWith('/tools/')) return;
        try {
            localStorage.setItem(LAST_TOOL, pathname);
        } catch {
            /* storage unavailable */
        }
    }, [pathname]);
}

/**
 * Where Start page sends a visit that begins on Home: undefined to stay. Only the first page of a
 * browser session moves, so Home stays reachable afterwards.
 */
export function startDestination(): string | undefined {
    try {
        if (sessionStorage.getItem(STARTED)) return undefined;
        sessionStorage.setItem(STARTED, '1');
        const start = readSetting('start');
        if (start === 'ai') return '/ai-workspace';
        if (start === 'last') return localStorage.getItem(LAST_TOOL) ?? undefined;
    } catch {
        /* storage unavailable */
    }
    return undefined;
}

/** Marks the session as started from any page, so opening Home later never redirects. */
export function markStarted() {
    try {
        sessionStorage.setItem(STARTED, '1');
    } catch {
        /* storage unavailable */
    }
}
