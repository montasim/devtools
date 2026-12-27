import { currentLanguage, t } from '@/lib/language';
import { ownFields, pretty, settingsFor, valueText, type SettingField } from '@/lib/tool-settings';

export type ToolAboutText = {
    title: string;
    lead: string;
    stages: [string, string, string][];
    facts: [string, string, string][];
    faq: [string, string, string, string][];
};

export type AboutSetting = {
    label: string;
    kind: 'text' | 'choice' | 'color' | 'range' | 'switch';
    detail: string;
    choices: string[];
    first: string;
    when: string;
};

export type AboutSettingGroup = { name: string; icon: string; settings: AboutSetting[] };

const aboutLabel = (label: string) =>
    label
        .replace(
            /^Drop (?:an? )?(.)(.+) here or browse$/,
            (_, first: string, rest: string) => first.toUpperCase() + rest,
        )
        .replace(/<(.+?)>/, 'each $1');

console.assert(
    aboutLabel('Drop a HAR file here or browse') === 'HAR file' &&
        aboutLabel('Drop files or a folder here or browse') === 'Files or a folder' &&
        aboutLabel('jq filter') === 'jq filter',
    'the page text names a file setting, not its drop hint',
);

const GROUPS: [string, string, string[]][] = [
    ['Photo and words', 'photo', ['photo', 'title', 'secondary', 'marker', 'markerColor']],
    ['Text style', 'text', ['font', 'scale', 'foreground', 'alignment', 'position', 'panel']],
    [
        'Background',
        'background',
        ['backgroundMode', 'background', 'accent', 'accent2', 'accent3', 'angle'],
    ],
    ['Photo placement', 'soft', ['showPhoto', 'fit', 'zoom', 'x', 'y', 'overlay']],
    ['Shape', 'round', ['round']],
];

export function whenWords(when: string): string {
    const whole = t(when);
    if (currentLanguage() === 'en' || whole.replace(/[\u2066-\u2069]/g, '') !== when) return whole;
    for (const word of ['or', 'and']) {
        const at = when.indexOf(` ${word} `);
        if (at > 0)
            return t(`{{a}} ${word} {{b}}`, {
                a: whenWords(when.slice(0, at)),
                b: whenWords(when.slice(at + word.length + 2)),
            });
    }
    const [, name, link, value] = /^(.+?) (=|is not|is|>) (.+)$/.exec(when) ?? [];
    if (!name) return when;
    if (link === 'is' && value === 'set') return `${t(name)} ≠ ${t('empty')}`;
    const sign = link === 'is not' ? '≠' : link === 'is' ? '=' : link;
    return `${t(name)} ${sign} ${t(value.replace(/(?<=[a-z])-(?=[a-z])/g, ' '))}`;
}

function describe(field: SettingField): AboutSetting {
    const first = valueText(field.i);
    const base = {
        label: aboutLabel(field.l),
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
    if (field.k === 'choice' && (field.c?.length ?? 0) > 100)
        return {
            ...base,
            kind: 'text',
            detail: `${first} at first. Search a list of ${field.c?.length} choices.`,
        };
    if (field.k === 'choice')
        return {
            ...base,
            kind: 'choice',
            detail: '',
            choices: (field.c ?? []).map(pretty),
            first: pretty(first),
        };
    if (field.k === 'color') return { ...base, kind: 'color', detail: first };
    if (field.k === 'switch')
        return { ...base, kind: 'switch', detail: field.i ? 'On at first' : 'Off at first' };
    if (field.k === 'number') {
        const unit = field.u ?? '';
        return {
            ...base,
            kind: 'range',
            detail:
                (field.max === Number.MAX_SAFE_INTEGER
                    ? 'Any whole number'
                    : field.max === undefined
                      ? `${field.min ?? 0}${unit} or more`
                      : `${field.min ?? 0}–${field.max}${unit}`) +
                (first ? `, starts at ${first}${unit}` : ''),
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
    if (field.k === 'password')
        return {
            ...base,
            kind: 'text',
            detail: 'Never saved; hidden when shared unless you include it',
        };
    if (field.k === 'list')
        return {
            ...base,
            kind: 'text',
            detail:
                field.c || field.key === 'selected' ? 'Tick the ones you want' : 'Your own list',
        };
    const detail = field.max
        ? `Up to ${field.max} characters`
        : first
          ? t('Starts as {{a}}', { a: first })
          : 'Your own text';
    return { ...base, kind: 'text', detail };
}

export function aboutSettingsFor(toolId: string): AboutSettingGroup[] {
    const fields = ownFields(toolId);
    const used = new Set<string>();
    const photo = fields.some((field) => field.key === 'photo');
    const groups = GROUPS.map(([name, icon, keys]) => {
        const settings = fields.filter((field) => keys.includes(field.key));
        settings.forEach((field) => used.add(field.key));
        return {
            name: photo ? name : name.replace('Photo and words', 'Words'),
            icon,
            settings: settings.map(describe),
        };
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
