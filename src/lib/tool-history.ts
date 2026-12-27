import { newDraft, type BizDraft } from '@/lib/biz-paper';
import { isSecretField, settingsFor, type SettingField } from '@/lib/tool-settings';
import type { ValueChange, ValueStep } from '@/lib/value-steps';

export type HistoryEntry = {
    index: number;
    at: Date;
    label: string;
    detail: string;
    isOwnWords: boolean;
    field?: SettingField;
};

const LONGEST = 80;
const HELD_KEY = '$text';
const FORM_KEY = 'draft';
const LEADS = [HELD_KEY, 'url'];
const HELD: Record<string, string> = {
    [HELD_KEY]: 'Private key',
    $typed: 'Secret value',
    $marks: 'Marks',
    $pages: 'Pages',
    $details: 'Details',
};
const TEXTS: Record<string, string> = {
    text: 'Text',
    a: 'Original',
    b: 'Changed',
    html: 'HTML',
    css: 'CSS',
    js: 'JavaScript',
};
const WORDS: Record<string, string> = {
    ...TEXTS,
    [FORM_KEY]: 'Form',
    steps: 'Steps',
    libraries: 'Libraries',
    'list-side-by-side': 'View',
};
export const OWN_WORDS: Record<string, Record<string, string>> = {
    'combine-tables': Object.fromEntries([
        ['tableNames', 'Table names'],
        ...[...'abcdefghijkl'].map((key, at) => [key, `Table ${at + 1}`]),
    ]),
    'docker-checker': { text: 'Compose' },
    'resume-builder': { resume: 'Resume', photo: 'Photo' },
    'kubernetes-checker': { text: 'Files' },
    'database-studio': { text: 'SQL' },
};
const TAX_TYPES: Record<BizDraft['taxMode'], string> = {
    exclusive: 'Added on top',
    inclusive: 'Included in the prices',
};
const SIGN_IN = /^([a-z][\w+.-]*:\/\/)[^/?#\s]*@|^[^\s/:@]+:[^\s/@]+@/i;

const inOneLine = (value: string) => {
    const line = value
        .slice(0, LONGEST * 4)
        .replace(SIGN_IN, '$1')
        .replace(/^([a-z][\w+.-]*:\/\/[^\s?#]*)[?#]\S*/i, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    return line.length > LONGEST ? `${line.slice(0, LONGEST)}…` : line;
};

function changedPart(from: unknown, to: unknown): unknown {
    if (typeof to !== 'object' || to === null) return from === to ? undefined : (to ?? '');
    const was = (from ?? {}) as Record<string, unknown>;
    return Object.entries(to)
        .filter(([key]) => key !== 'id')
        .map(([key, value]) => changedPart(was[key], value))
        .find((part) => part !== undefined);
}

const dayOf = (at: number) =>
    new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

const NO_DETAIL = { detail: '', isOwnWords: false };

function formDetail({ from, to, at }: ValueChange) {
    if (typeof to !== 'string') return NO_DETAIL;
    try {
        const was = typeof from === 'string' ? JSON.parse(from) : newDraft(dayOf(at));
        const { taxMode, ...typed } = JSON.parse(to) as BizDraft;
        const part = changedPart(was, typed);
        if (part === undefined && was.taxMode !== taxMode)
            return { detail: TAX_TYPES[taxMode] ?? '', isOwnWords: false };
        const detail = inOneLine(String(part ?? ''));
        return { detail, isOwnWords: Boolean(detail) };
    } catch {
        return NO_DETAIL;
    }
}

const sizeOf = (text: string) =>
    text ? `${text.length} ${text.length === 1 ? 'character' : 'characters'}` : 'Empty';

function detailOf(key: string, change: ValueChange, field?: SettingField) {
    const own = (detail: string) => ({ detail: detail || 'Empty', isOwnWords: Boolean(detail) });
    const said = (detail: string) => ({ detail, isOwnWords: false });
    const value = String(change.shows ?? '');
    if (!field) {
        if (key in TEXTS || /^[c-l]$/.test(key)) return said(sizeOf(value));
        return key === FORM_KEY || key === 'resume' ? formDetail(change) : NO_DETAIL;
    }
    if (isSecretField(field)) return said('');
    if (field.k === 'multiline') return said(sizeOf(value));
    if (field.k === 'switch') return said(value === 'true' ? 'On' : 'Off');
    if (field.k === 'choice') return said(value);
    return ['text', 'number', 'color', 'range'].includes(field.k)
        ? own(inOneLine(value))
        : said('');
}

export function historyEntry(
    step: ValueStep,
    index: number,
    tool: string,
    fields: SettingField[],
): HistoryEntry {
    const changes = Object.entries(step).filter(([, { shown, shows }]) => shown !== shows);
    const [key, change] = changes.find(([name]) => LEADS.includes(name)) ??
        changes.find(([name]) => !(name in HELD)) ??
        changes[0] ?? ['', undefined];
    const field = [...fields, ...(settingsFor(tool, '')?.f ?? [])].find((one) => one.key === key);
    return {
        index,
        at: new Date(Math.max(...Object.values(step).map(({ at }) => at))),
        label: HELD[key] ?? field?.l ?? OWN_WORDS[tool]?.[key] ?? WORDS[key] ?? 'Settings',
        field,
        ...(change && !(key in HELD) ? detailOf(key, change, field) : NO_DETAIL),
    };
}

const DAY_MS = 86_400_000;

function startOfDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function historyDay(at: Date, now = new Date()) {
    const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return at.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
}

export function historyTime(at: Date) {
    return at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function historyStamp(at: Date) {
    return at.toLocaleString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function historyGroups<T extends { at: Date }>(entries: T[], now = new Date()) {
    const groups: { day: string; entries: T[] }[] = [];
    for (const entry of entries) {
        const day = historyDay(entry.at, now);
        const last = groups.at(-1);
        if (last?.day === day) last.entries.push(entry);
        else groups.push({ day, entries: [entry] });
    }
    return groups;
}

const NOW = new Date(2026, 11, 12, 10, 45);
console.assert(historyDay(new Date(2026, 11, 12, 8, 0), NOW) === 'Today', 'same day is Today');
console.assert(
    historyDay(new Date(2026, 11, 11, 23, 0), NOW) === 'Yesterday',
    'day before is Yesterday',
);
console.assert(
    historyDay(new Date(2026, 11, 7, 9, 0), NOW) === 'Mon 7 Dec',
    'older days show the date',
);
console.assert(historyTime(new Date(2026, 11, 12, 9, 5)) === '09:05', 'times are 24-hour');
console.assert(
    historyGroups(
        [1500, 5, 1].map((ago) => ({ at: new Date(NOW.getTime() - ago * 60_000) })),
        NOW,
    )
        .map((group) => group.entries.length)
        .join() === '1,2',
    'entries group by day in order',
);

const FIELDS: SettingField[] = [
    { key: 'size', l: 'Size', k: 'number' },
    { key: 'token', l: 'API token', k: 'text' },
    { key: 'url', l: 'URL', k: 'text' },
    { key: 'headers', l: 'Headers', k: 'multiline' },
];
const entryOf = (key: string, shows: unknown, more: ValueStep = {}) =>
    historyEntry(
        { ...more, [key]: { from: '', to: shows, shown: undefined, shows, at: NOW.getTime() } },
        1,
        '',
        FIELDS,
    );
console.assert(
    formDetail({
        from: '{"a":"1","rows":[{"n":"x"}]}',
        to: '{"a":"1","rows":[{"n":"y"}]}',
        shown: '',
        shows: '',
        at: 1,
    }).detail === 'y',
    'a form step shows the box that changed',
);
console.assert(entryOf('size', '80').detail === '80', 'a step shows the new value');
console.assert(entryOf('token', 'abc').detail === '', 'a secret value is never listed');
console.assert(
    entryOf('text', '', {
        $text: { from: undefined, to: 'key', shown: undefined, shows: 'key', at: 1 },
    }).label === 'Private key',
    'a held private key is named, not shown',
);
console.assert(
    entryOf('text', 'pin 4821').detail === '8 characters' &&
        entryOf('headers', 'Cookie: a').detail === '9 characters',
    'long text is listed by its size, as it may hold a secret',
);
console.assert(
    entryOf('url', 'https://ada:pw@a.dev/x?api_key=1').detail === 'https://a.dev/x' &&
        entryOf('url', 'ann@a.dev').detail === 'ann@a.dev',
    'an address is listed without its sign-in and query',
);

const formStep = (from: string | undefined, to: object) =>
    formDetail({ from, to: JSON.stringify(to), shown: '', shows: '', at: 0 }).detail;
const START = newDraft(dayOf(0));
console.assert(
    formStep(undefined, { ...START, values: { ...START.values, number: 'INV-7' } }) === 'INV-7' &&
        formStep(undefined, { ...START, items: [{ id: 0, cells: { quantity: '3' } }] }) === '3' &&
        formStep(JSON.stringify(START), {
            ...START,
            items: [...START.items, { id: 1, cells: {} }],
        }) === '' &&
        formStep(JSON.stringify(START), { ...START, taxMode: 'inclusive' }) ===
            'Included in the prices',
    'the first thing typed in a form is shown, and a new empty row has no value, and a tax type has its name',
);
