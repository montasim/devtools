import {
    ArrowExpandIcon,
    AudioWave01Icon,
    BlurIcon,
    CpuIcon,
    DocumentValidationIcon,
    FaceIdIcon,
    ImageRemoveIcon,
    Mic01Icon,
    Search01Icon,
    TextIcon,
    TranslateIcon,
    Database02Icon,
    HardDriveIcon,
    InformationCircleIcon,
    Key01Icon,
    KeyboardIcon,
    LaptopIcon,
    Moon02Icon,
    Settings02Icon,
    SourceCodeIcon,
    SparklesIcon,
    Sun03Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useMemo } from 'react';

import { useStoredModels } from '@/hooks/use-stored-models';
import { type Theme, useTheme } from '@/hooks/use-theme';
import { ART_HUES } from '@/lib/tool-art';
import { useKeptStorage } from '@/hooks/use-kept-storage';
import { keptText } from '@/lib/persist-storage';
import { useChatsStore } from '@/stores/chats';
import { useLearntChoices } from '@/stores/learnt-choices';
import { useLibraryStore } from '@/stores/library';
import { useSettingsStore, type SettingValue } from '@/stores/settings';
import { useSharedLinks } from '@/stores/shared-links';
import { useToolValuesStore } from '@/stores/tool-values';

export type SettingsKey =
    | 'general'
    | 'appear'
    | 'editors'
    | 'models'
    | 'aiws'
    | 'storage'
    | 'data'
    | 'keys'
    | 'api'
    | 'about';

export const SETTINGS_CATEGORIES: {
    key: SettingsKey;
    icon: IconSvgElement;
    label: string;
    group: string;
    hue: string;
}[] = [
    {
        key: 'general',
        icon: Settings02Icon,
        label: 'General',
        group: 'Preferences',
        hue: ART_HUES.slate,
    },
    {
        key: 'appear',
        icon: Sun03Icon,
        label: 'Appearance',
        group: 'Preferences',
        hue: ART_HUES.amber,
    },
    {
        key: 'editors',
        icon: SourceCodeIcon,
        label: 'Editors',
        group: 'Preferences',
        hue: ART_HUES.indigo,
    },
    {
        key: 'keys',
        icon: KeyboardIcon,
        label: 'Keyboard shortcuts',
        group: 'Preferences',
        hue: ART_HUES.sky,
    },
    { key: 'models', icon: CpuIcon, label: 'AI models', group: 'AI', hue: ART_HUES.green },
    { key: 'aiws', icon: SparklesIcon, label: 'AI workspace', group: 'AI', hue: ART_HUES.violet },
    {
        key: 'storage',
        icon: HardDriveIcon,
        label: 'Storage',
        group: 'Data and access',
        hue: ART_HUES.cyan,
    },
    {
        key: 'data',
        icon: Database02Icon,
        label: 'Data and privacy',
        group: 'Data and access',
        hue: ART_HUES.teal,
    },
    {
        key: 'api',
        icon: Key01Icon,
        label: 'API and MCP',
        group: 'Data and access',
        hue: ART_HUES.orange,
    },
    {
        key: 'about',
        icon: InformationCircleIcon,
        label: 'About',
        group: 'DevTools',
        hue: ART_HUES.blue,
    },
];

export type SettingAction =
    | 'export-library'
    | 'import-library'
    | 'clear-library'
    | 'clear-chats'
    | 'clear-learnt'
    | 'openapi';

export type SegOption = string | { label: string; icon: IconSvgElement };

export type SettingControl =
    | { kind: 'seg'; options: SegOption[]; on: number }
    | { kind: 'switch'; on: boolean }
    | { kind: 'select'; value: string; options: string[]; width?: number }
    | { kind: 'swatches'; colours: string[] }
    | { kind: 'checks'; items: string[] }
    | {
          kind: 'buttons';
          buttons: {
              label: string;
              icon?: 'download' | 'upload' | 'trash';
              confirmation?: { title: string; action: string };
              clearedDescription?: string;
              href?: string;
              reset?: boolean;
              action?: SettingAction;
          }[];
      }
    | { kind: 'address'; value: string };

export type SettingRow = {
    type: 'row';
    name: string;
    description?: string;
    isNew?: boolean;
    control: SettingControl;
};

export type Shortcut = {
    label: string;
    keys: string[][];
    separator?: string;
    isNew?: boolean;
};

export type SettingItem =
    | SettingRow
    | { type: 'group'; label: string }
    | { type: 'models-storage' }
    | { type: 'models' }
    | { type: 'data-storage' }
    | { type: 'callout' }
    | { type: 'key-search'; groups: { group: string; rows: Shortcut[] }[] }
    | { type: 'api-key' }
    | { type: 'about' }
    | { type: 'news' }
    | { type: 'links' };

const seg = (options: SegOption[], on: number): SettingControl => ({ kind: 'seg', options, on });
const toggle = (on: boolean): SettingControl => ({ kind: 'switch', on });
const select = (value: string, options: string[], width?: number): SettingControl => ({
    kind: 'select',
    value,
    options,
    width,
});
const row = (
    name: string,
    description: string,
    control: SettingControl,
    flags: { isNew?: boolean } = {},
): SettingRow => ({ type: 'row', name, description, control, ...flags });
const NEW = { isNew: true };
const group = (label: string): SettingItem => ({ type: 'group', label });

export const SETTINGS: Record<SettingsKey, SettingItem[]> = {
    general: [
        group('Starting and working'),
        row(
            'Start page',
            'What opens when you come back to DevTools.',
            seg(['Home', 'Last tool', 'AI workspace'], 0),
            NEW,
        ),
        row(
            'Update results',
            'Most tools work as you type. Slow ones (hashing, AI, big files) always wait for Run.',
            seg(['As you type', 'After a pause', 'On Run'], 0),
            NEW,
        ),
        row(
            'Recent tools in the sidebar',
            'How many recent tools the sidebar lists under Favourites.',
            select('5 tools', ['3 tools', '5 tools', '8 tools', '10 tools'], 120),
            NEW,
        ),
        row(
            'A file dropped on Home',
            'Suggest the tool that fits it, or open it in the AI workspace.',
            seg(['Suggest a tool', 'AI workspace'], 0),
            NEW,
        ),
        group('Notices'),
        row(
            'Notices',
            'Where they appear on larger screens. Phones always show them at the top.',
            seg(['Bottom right', 'Top right'], 0),
            NEW,
        ),
        row(
            'Keep notices longer',
            'Undo and error notices stay 10 s instead of 6 s.',
            toggle(false),
            NEW,
        ),
        row(
            'Sound when long work finishes',
            'A short sound when a compress, convert or AI run is done and the tab is in the background.',
            toggle(false),
            NEW,
        ),
        group('Reminders'),
        row(
            'Ask before leaving unsaved work',
            'Warns when you close a tool with work that isn’t in your Library.',
            toggle(false),
            NEW,
        ),
        row(
            'Show what’s new after an update',
            'A short card on Home, once per update.',
            toggle(true),
            NEW,
        ),
    ],
    appear: [
        group('Colour'),
        row(
            'Theme',
            'Light, dark, or follow this device.',
            seg(
                [
                    { label: 'Light', icon: Sun03Icon },
                    { label: 'Dark', icon: Moon02Icon },
                    { label: 'System', icon: LaptopIcon },
                ],
                2,
            ),
        ),
        row(
            'Accent colour',
            'Buttons, selections and focus rings.',
            {
                kind: 'swatches',
                colours: ['#21804f', '#3e63dd', '#8e4ec6', '#d6409f', '#e54d2e', '#ab6400'],
            },
            NEW,
        ),
        row(
            'Group colours',
            'Each group’s own colour on its icons, on Home and in search.',
            toggle(true),
            NEW,
        ),
        group('Size and layout'),
        row(
            'Interface size',
            'Text and controls everywhere, without the browser’s zoom.',
            seg(['90%', '100%', '110%', '125%'], 1),
            NEW,
        ),
        row(
            'Density',
            'Comfortable spacing, or more on screen at once.',
            seg(['Comfortable', 'Compact'], 0),
        ),
        row(
            'Sidebar',
            'Start with the sidebar expanded or as icons.',
            seg(['Expanded', 'Icons'], 0),
        ),
        group('Accessibility'),
        row(
            'Motion',
            'Animations when pages and results change. Follows the device’s Reduce motion unless set here.',
            seg(['Device', 'Full', 'Reduced'], 0),
        ),
        row(
            'Contrast',
            'Stronger borders and text for low-contrast screens.',
            seg(['Standard', 'More'], 0),
            NEW,
        ),
    ],
    editors: [
        group('Text'),
        row(
            'Font',
            'Code and text editors.',
            select('JetBrains Mono', ['JetBrains Mono', 'Fira Code', 'System mono'], 170),
            NEW,
        ),
        row('Font size', '', select('14 px', ['12 px', '13 px', '14 px', '15 px', '16 px'], 100)),
        row('Line height', '', seg(['Tight', 'Normal', 'Roomy'], 1), NEW),
        row('Ligatures', 'Join characters like => and != into one glyph.', toggle(false), NEW),
        group('Indentation'),
        row('Tab size', '', seg(['2', '4', '8'], 0)),
        row('Indent with', '', seg(['Spaces', 'Tabs'], 0), NEW),
        group('View'),
        row('Word wrap', 'Wrap long lines instead of scrolling sideways.', toggle(true)),
        row('Line numbers', '', toggle(true)),
        row('Highlight the current line', '', toggle(true), NEW),
        row('Show whitespace', '', seg(['None', 'Trailing', 'All'], 1), NEW),
        group('Typing'),
        row(
            'Close brackets and quotes',
            'Typing ( [ { or " adds the closing one.',
            toggle(true),
            NEW,
        ),
        row(
            'Format JSON on paste',
            'Pasting into a JSON input pretty-prints it.',
            toggle(false),
            NEW,
        ),
        row(
            'Key bindings',
            'Every code and text editor, such as the input of the text tools.',
            seg(['Default', 'Vim', 'Emacs'], 0),
            NEW,
        ),
    ],
    models: [
        { type: 'models-storage' },
        group('Models'),
        { type: 'models' },
        group('Downloads'),
        row(
            'Ask before every download',
            'Every on-device model asks once before its first download. Turn off to download without asking.',
            toggle(true),
            NEW,
        ),
        row(
            'Remove models not used for',
            'Frees space; a tool downloads the model again when it needs it.',
            select('Never', ['Never', '30 days', '90 days'], 110),
            NEW,
        ),
    ],
    aiws: [
        group('Learning'),
        row(
            'Learn from my choices in the AI workspace',
            'When you pick another tool than the one proposed, a similar request puts it first next time. Only the request words are kept, on this device.',
            toggle(true),
        ),
        row('What it has learnt', '', {
            kind: 'buttons',
            buttons: [
                {
                    label: 'Clear',
                    icon: 'trash',
                    confirmation: {
                        title: 'Clear learned AI workspace choices?',
                        action: 'Clear choices',
                    },
                    action: 'clear-learnt',
                },
            ],
        }),
        group('In the chat'),
        row(
            'Each step’s settings',
            'How a proposed tool shows its settings in the chat.',
            seg(['Collapsed', 'Open'], 0),
            NEW,
        ),
        row(
            'Show how it decided',
            'The steps and scores behind each proposed tool, above the answer.',
            seg(['Folded', 'Opened', 'Hidden'], 0),
            NEW,
        ),
        row('Open a tool from the chat', '', seg(['Beside the chat', 'Full page'], 0), NEW),
        row(
            'Voice typing',
            'Shows the microphone in the chat and search. Its model (about 63 MB) downloads the first time you use it, after you agree.',
            toggle(true),
            NEW,
        ),
        group('History and assistants'),
        row(
            'Keep chats for',
            'Older chats are removed from this browser.',
            select('90 days', ['30 days', '90 days', '1 year', 'Forever'], 110),
            NEW,
        ),
        row(
            'Work with',
            'The assistants offered in Share and in right-click menus.',
            { kind: 'checks', items: ['ChatGPT', 'Claude', 'Gemini'] },
            NEW,
        ),
    ],
    storage: [
        { type: 'data-storage' },
        group('Space'),
        row(
            'Keep this data when space runs low',
            'Asks the browser not to clear your Library and models on its own.',
            toggle(true),
            NEW,
        ),
        row(
            'Library',
            '',
            {
                kind: 'buttons',
                buttons: [
                    { label: 'Export', icon: 'download', action: 'export-library' },
                    { label: 'Import', icon: 'upload', action: 'import-library' },
                    {
                        label: 'Clear…',
                        confirmation: {
                            title: 'Clear all items from your Library?',
                            action: 'Clear Library',
                        },
                        action: 'clear-library',
                        clearedDescription: '0 items · 0 MB',
                    },
                ],
            },
            NEW,
        ),
        row('Keep Recent for', '', select('30 days', ['7 days', '30 days', '90 days'], 110)),
        row('AI models', '', {
            kind: 'buttons',
            buttons: [{ label: 'Manage', href: '/settings?section=models' }],
        }),
        row('Chats', '', {
            kind: 'buttons',
            buttons: [
                {
                    label: 'Clear…',
                    confirmation: {
                        title: 'Delete every chat from this browser?',
                        action: 'Delete chats',
                    },
                    action: 'clear-chats',
                    clearedDescription: '0 chats · 0 MB',
                },
            ],
        }),
    ],
    data: [
        group('Your data'),
        row(
            'Your shared links',
            'Manage them in Library → Shared.',
            { kind: 'buttons', buttons: [{ label: 'Open', href: '/library' }] },
            NEW,
        ),
        group('Privacy'),
        { type: 'callout' },
        group('Start over'),
        row('Reset all settings', 'Puts every setting back. Your Library and models stay.', {
            kind: 'buttons',
            buttons: [
                {
                    label: 'Reset…',
                    confirmation: {
                        title: 'Reset all settings to their defaults?',
                        action: 'Reset settings',
                    },
                    reset: true,
                },
            ],
        }),
    ],
    keys: [
        group('Behaviour'),
        row(
            'Single-key shortcuts',
            'D, L, H and [ work when you’re not typing. Turn off if you use speech input or press keys by accident.',
            toggle(true),
            NEW,
        ),
        group('Shortcuts'),
        {
            type: 'key-search',
            groups: [
                {
                    group: 'Everywhere',
                    rows: [
                        { label: 'Search everything', keys: [['⌘', 'K']] },
                        { label: 'Show this list', keys: [['?']] },
                        { label: 'Switch theme', keys: [['⌘', '⇧', 'L']], isNew: true },
                        { label: 'Show or hide the sidebar', keys: [['[']], isNew: true },
                    ],
                },
                {
                    group: 'On a tool',
                    rows: [
                        { label: 'Copy result', keys: [['⌘', '⇧', 'C']] },
                        { label: 'Save to Library', keys: [['⌘', 'S']] },
                        { label: 'Import a file or URL', keys: [['⌘', 'O']] },
                        {
                            label: 'Next / previous task',
                            keys: [['Alt', '↓'], ['↑']],
                            separator: ' / ',
                        },
                        { label: 'Open the guide', keys: [['H']], isNew: true },
                        { label: 'Show or hide the side panel', keys: [[']']], isNew: true },
                        { label: 'Download', keys: [['D']], isNew: true },
                        { label: 'Copy a share link', keys: [['L']], isNew: true },
                    ],
                },
                {
                    group: 'In editors',
                    rows: [
                        {
                            label: 'Undo · Redo',
                            keys: [
                                ['⌘', 'Z'],
                                ['⌘', '⇧', 'Z'],
                            ],
                            separator: ' · ',
                        },
                        { label: 'Command palette', keys: [['⌘', '⇧', 'P']] },
                        { label: 'Go to line', keys: [['⌘', 'G']] },
                    ],
                },
            ],
        },
    ],
    api: [
        group('Your key'),
        { type: 'api-key' },
        group('Connect'),
        row('REST API', 'Every tool with an API, its examples and the OpenAPI file.', {
            kind: 'buttons',
            buttons: [
                { label: 'openapi.json', icon: 'download', action: 'openapi' },
                { label: 'Docs', href: '/tools/json-studio?api=1' },
            ],
        }),
        row('MCP server', 'The same tools for Claude, Cursor and VS Code, with the same key.', {
            kind: 'buttons',
            buttons: [
                { label: 'Set it up', href: '/mcp' },
                { label: 'See the tools', href: '/mcp?view=tools' },
            ],
        }),
        row('Server address', '', {
            kind: 'address',
            value: 'https://devtoolsn.vercel.app/api/mcp',
        }),
    ],
    about: [
        { type: 'about' },
        group('What’s new'),
        { type: 'news' },
        group('Links'),
        { type: 'links' },
    ],
};

export const SHORTCUT_COUNT = SETTINGS.keys.reduce(
    (sum, item) =>
        item.type === 'key-search'
            ? sum + item.groups.reduce((total, group) => total + group.rows.length, 0)
            : sum,
    0,
);

export type { SettingValue };

const settingKey = (category: string, name: string) => `${category}: ${name}`;

function initialValue(control: SettingControl): SettingValue | undefined {
    if (control.kind === 'seg') {
        const option = control.options[control.on];
        return typeof option === 'string' ? option : option.label;
    }
    if (control.kind === 'switch') return control.on;
    if (control.kind === 'select') return control.value;
    if (control.kind === 'swatches') return control.colours[0];
    if (control.kind === 'checks') return control.items;
    return undefined;
}

const INITIAL: Record<string, SettingValue> = Object.fromEntries(
    SETTINGS_CATEGORIES.flatMap((category) =>
        SETTINGS[category.key].flatMap((item) => {
            const value = item.type === 'row' ? initialValue(item.control) : undefined;
            return item.type === 'row' && value !== undefined
                ? [[settingKey(category.label, item.name), value]]
                : [];
        }),
    ),
);

const DEFAULTS: Record<string, SettingValue> = INITIAL;

const THEME_KEY = 'Appearance: Theme';
const THEMES: Theme[] = ['system', 'light', 'dark'];
const THEME_LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const KEEP_KEY = 'Storage: Keep this data when space runs low';

const same = (a: SettingValue | undefined, b: SettingValue | undefined) => String(a) === String(b);

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export const sizeText = (bytes: number) =>
    bytes >= 1e9
        ? `${(bytes / 1e9).toFixed(1)} GB`
        : bytes >= 1e6
          ? `${Math.round(bytes / 1e6)} MB`
          : `${Math.round(bytes / 1e3)} KB`;

console.assert(
    sizeText(2.1e9) === '2.1 GB' && sizeText(31e6) === '31 MB' && sizeText(400) === '0 KB',
    'sizes read in the largest whole unit',
);

const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

const keptOnReset = (changes: Record<string, SettingValue>) =>
    Object.fromEntries(
        Object.entries(changes).filter(
            ([key]) => key !== 'api:revoked' && !key.startsWith('model:'),
        ),
    );

console.assert(
    Object.keys(keptOnReset({ 'api:revoked': true, 'model:Translator': 'ok', a: 'b' })).join() ===
        'a',
    'reset clears the old key and model flags',
);

export function useSettings() {
    const current = useSettingsStore((state) => state.changes);
    const patch = useSettingsStore((state) => state.patch);
    const savedTools = useToolValuesStore((state) => Object.keys(state.tools).length);
    const saved = useLibraryStore((state) => state.saved);
    const recent = useLibraryStore((state) => state.recent);
    const started = useChatsStore((state) => state.started);
    const threads = useChatsStore((state) => state.threads);
    const links = useSharedLinks((state) => state.links);
    const learnt = useLearntChoices((state) => state.choices.length);
    const kept = useKeptStorage();
    const { theme, set: applyTheme } = useTheme();
    const stored = useStoredModels();
    const libraryBytes = useMemo(() => bytesOf({ saved, recent }), [saved, recent]);
    const chatsBytes = useMemo(() => bytesOf({ started, threads }), [started, threads]);
    const modelBytes = stored.models.reduce((sum, model) => sum + model.bytes, 0);
    const get = (key: string): SettingValue | undefined =>
        key === THEME_KEY ? THEME_LABELS[theme] : key in current ? current[key] : INITIAL[key];
    const isModified = (key: string) => key in DEFAULTS && !same(get(key), DEFAULTS[key]);
    const setTheme = (label: SettingValue) => {
        applyTheme(THEMES.find((option) => THEME_LABELS[option] === label) ?? 'system');
    };
    const active = links.filter((link) => !link.ended);
    const locked = active.filter((link) => link.password).length;
    const libraryCount = saved.length + recent.length;
    const live: Record<string, string | undefined> = {
        [settingKey('Storage', 'Library')]:
            `${count(libraryCount, 'item')} · ${sizeText(libraryBytes)}`,
        [settingKey('Storage', 'AI models')]: stored.loaded
            ? `${sizeText(modelBytes)} · ${count(stored.models.length, 'downloaded model')}`
            : undefined,
        [settingKey('Storage', 'Chats')]:
            `${count(started.length, 'chat')} · ${sizeText(chatsBytes)}`,
        [settingKey('AI workspace', 'What it has learnt')]: `${count(learnt, 'choice')}.`,
        [settingKey('Data and privacy', 'Your shared links')]: links.length
            ? `${active.length} active, ${locked} with a password. Manage them in Library → Shared.`
            : 'None shared from this browser yet. Links you share appear in Library → Shared.',
        [KEEP_KEY]: get(KEEP_KEY) === false ? undefined : keptText(kept.kept),
    };
    const otherBytes = Math.max(0, stored.usage - modelBytes);
    const usedBytes = libraryBytes + chatsBytes + modelBytes + otherBytes;
    return {
        key: settingKey,
        get,
        set: (key: string, value: SettingValue) => {
            if (key === THEME_KEY) return setTheme(value);
            patch({ [key]: value });
            if (key === KEEP_KEY && value === true) kept.request();
        },
        reset: () => {
            useSettingsStore.setState({
                changes: { ...keptOnReset(useSettingsStore.getState().changes), ...DEFAULTS },
            });
            useToolValuesStore.getState().clear();
            setTheme(DEFAULTS[THEME_KEY]);
        },
        isModified,
        live: (key: string) => live[key],
        modifiedCount: Object.keys(DEFAULTS).filter(isModified).length + savedTools,
        modelsHere: {
            count: stored.models.length,
            size: Math.round(modelBytes / 1e6),
            quota: stored.quota,
            models: stored.models,
            uses: stored.uses,
            loaded: stored.loaded,
        },
        storage: {
            used: usedBytes,
            quota: stored.quota,
            loaded: stored.loaded,
            parts: [
                { label: 'Library', bytes: libraryBytes },
                { label: 'AI models', bytes: modelBytes },
                { label: 'Chats', bytes: chatsBytes },
                { label: 'Other', bytes: otherBytes },
            ],
        },
    };
}

export type Settings = ReturnType<typeof useSettings>;

export const AI_MODELS: {
    name: string;
    icon: IconSvgElement;
    hue: string;
    detail: string;
    size: number;
}[] = [
    {
        name: 'Search by meaning',
        icon: Search01Icon,
        hue: ART_HUES.green,
        detail: 'Find tools and Library items, and group text, by meaning',
        size: 23,
    },
    {
        name: 'Face finder',
        icon: FaceIdIcon,
        hue: ART_HUES.pink,
        detail: 'Mark every face to blur in image redaction',
        size: 16,
    },
    {
        name: 'Text reader',
        icon: TextIcon,
        hue: ART_HUES.blue,
        detail: 'Read English text in images',
        size: 7,
    },
    {
        name: 'Document reader',
        icon: DocumentValidationIcon,
        hue: ART_HUES.teal,
        detail: 'Read scanned PDF pages in Latin, CJK, Arabic, Hebrew and 17 more scripts',
        size: 52,
    },
    {
        name: 'Background remover',
        icon: ImageRemoveIcon,
        hue: ART_HUES.violet,
        detail: 'Cut people out of photos',
        size: 7,
    },
    {
        name: 'Depth reader',
        icon: BlurIcon,
        hue: ART_HUES.indigo,
        detail: 'Blur photo backgrounds like a portrait lens',
        size: 27,
    },
    {
        name: 'Image upscaler',
        icon: ArrowExpandIcon,
        hue: ART_HUES.orange,
        detail: 'Enlarge small images 2× with sharper detail',
        size: 8,
    },
    {
        name: 'Speech to text',
        icon: AudioWave01Icon,
        hue: ART_HUES.amber,
        detail: 'Transcribe audio and video',
        size: 41,
    },
    {
        name: 'Voice typing',
        icon: Mic01Icon,
        hue: ART_HUES.red,
        detail: 'Speak requests and searches (English)',
        size: 63,
    },
    {
        name: 'Translator',
        icon: TranslateIcon,
        hue: ART_HUES.sky,
        detail: 'Translate text between 34 languages when the browser can’t',
        size: 632,
    },
];
