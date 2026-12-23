import ABOUT from '@/data/tool-about.json' with { type: 'json' };
import { GROUPS as CATALOG_GROUPS } from '@/lib/catalog';
import { ownFields, settingsFor, valueText, type SettingField } from '@/lib/tool-settings';

export type ToolAboutText = {
    title: string;
    lead: string;
    stages: [string, string, string][];
    facts: [string, string, string][];
    faq: [string, string, string, string][];
};

const ABOUTS = ABOUT as unknown as Record<string, ToolAboutText>;

export const toolAboutFor = (toolId: string): ToolAboutText | undefined => ABOUTS[toolId];

const CATALOG_IDS = CATALOG_GROUPS.flatMap((group) =>
    group.sections.flatMap((section) => section.tools.map((tool) => tool.id)),
);

console.assert(
    new Set(CATALOG_IDS).size === Object.keys(ABOUTS).length &&
        CATALOG_IDS.every((toolId) => ABOUTS[toolId]),
    'every catalog tool has dedicated tool-about content',
);

console.assert(
    Object.values(ABOUTS).every(
        (about) =>
            about.title &&
            about.lead &&
            about.stages.length === 4 &&
            about.stages.every((row) => row.length === 3) &&
            about.facts.every((row) => row.length === 3) &&
            [5, 7, 8].includes(about.faq.length) &&
            about.faq.every((row) => row.length === 4),
    ),
    'every tool page text has a title, a lead, four stages with scenes, facts, and five, seven or eight questions with icons and scenes',
);
export type AboutSetting = {
    label: string;
    kind: 'text' | 'choice' | 'color' | 'range' | 'switch';
    detail: string;
    choices: string[];
    first: string;
    when: string;
};

export type AboutSettingGroup = { name: string; icon: string; settings: AboutSetting[] };

const GROUPS: [string, string, string[]][] = [
    ['Photo and words', 'photo', ['photo', 'title', 'secondary', 'marker', 'markerColor']],
    ['Text style', 'text', ['font', 'scale', 'foreground', 'alignment', 'position', 'panel']],
    [
        'Background',
        'background',
        ['backgroundMode', 'background', 'accent', 'accent2', 'accent3', 'angle'],
    ],
    ['Photo placement', 'soft', ['fit', 'zoom', 'x', 'y', 'overlay']],
    ['Shape', 'round', ['round']],
];

function describe(field: SettingField): AboutSetting {
    const first = valueText(field.i);
    const base = {
        label: field.l.replace(/<(.+?)>/, 'each $1'),
        choices: [],
        first,
        when: (field.when ?? '').replace(/\s*\(.*\)$/, ''),
    };
    if (
        field.l === 'Filter results' ||
        field.l === 'Filter files' ||
        field.key === 'filter-results'
    )
        return {
            ...base,
            kind: 'text',
            detail: 'Searches names, types or folders. The placeholder says “name, type or folder”.',
        };
    if (field.k === 'choice')
        return { ...base, kind: 'choice', detail: '', choices: field.c ?? [] };
    if (field.k === 'color') return { ...base, kind: 'color', detail: first };
    if (field.k === 'switch')
        return { ...base, kind: 'switch', detail: field.i ? 'On at first' : 'Off at first' };
    if (field.k === 'number') {
        const unit = field.u ?? '';
        return {
            ...base,
            kind: 'range',
            detail: `${field.min ?? 0}–${field.max ?? ''}${unit}, starts at ${first}${unit}`,
        };
    }
    if (field.k === 'file') {
        const limit = field.u ?? '';
        const detail =
            field.key === 'photo'
                ? `Any image, ${limit}`
                : limit.charAt(0).toUpperCase() + limit.slice(1);
        return { ...base, kind: 'text', detail };
    }
    if (field.k === 'password') return { ...base, kind: 'text', detail: 'Never saved or shared' };
    if (field.k === 'list') return { ...base, kind: 'text', detail: 'Tick the ones you want' };
    const detail = field.max
        ? `Up to ${field.max} characters`
        : first
          ? `Starts as ${first}`
          : 'Your own text';
    return { ...base, kind: 'text', detail };
}

export function aboutSettingsFor(toolId: string): AboutSettingGroup[] {
    const fields = ownFields(toolId);
    const used = new Set<string>();
    const groups = GROUPS.map(([name, icon, keys]) => {
        const settings = fields.filter((field) => keys.includes(field.key));
        settings.forEach((field) => used.add(field.key));
        return { name, icon, settings: settings.map(describe) };
    });
    const rest = fields.filter((field) => !used.has(field.key)).map(describe);
    const formats = settingsFor(toolId, '')?.out ?? [];
    const download: AboutSetting[] = formats.length
        ? [{ label: 'Formats', kind: 'choice', detail: '', choices: formats, first: '', when: '' }]
        : [];
    return [
        ...groups,
        {
            name: groups.some((group) => group.settings.length) ? 'More' : 'Settings',
            icon: 'help',
            settings: rest,
        },
        { name: 'Download', icon: 'download', settings: download },
    ].filter((group) => group.settings.length > 0);
}

const designer = aboutSettingsFor('instagram-post');
console.assert(
    designer.map((group) => group.name).join() ===
        'Photo and words,Text style,Background,Photo placement,Shape,Download' &&
        designer.flatMap((group) => group.settings).find((one) => one.label === 'Text size')
            ?.detail === '2–25%, starts at 9%',
    'designer settings group by what they change, with their real ranges',
);
