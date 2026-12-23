import { byteLabel } from '@/lib/text-counts';

type Raw = Record<string, unknown>;
export type HarPair = { name: string; value: string };
export type HarEntry = {
    id: string;
    method: string;
    url: string;
    host: string;
    path: string;
    bare: string;
    status: number;
    statusText: string;
    type: string;
    mime: string;
    protocol: string;
    sent?: number;
    size?: number;
    startedAt: number;
    start: number;
    time: number;
    timings: [string, number][];
    request: HarPair[];
    response: HarPair[];
};
export type Har = { entries: HarEntry[]; creator: string; duration: number; bytes: number };

export const HAR_LIMIT_BYTES = 50 * 1024 * 1024;
export const HIDDEN = 'hidden';

const SECRET =
    /authoriz|auth(?!or)|cookie|token|secret|passw|credential|session|api[-_]?key|access[-_]?key|private|signature|jwt|csrf|xsrf|client[-_]?cert/i;
const SECRET_PARAMETER = /^(?:code|state|sig|key|pwd|pass|sid|assertion|nonce|otp|pin)$/i;
const ADDRESS_HEADER = /^(?:referer|location|content-location|origin|link|:path)$/i;

const record = (value: unknown): Raw =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Raw) : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const amount = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

const decoded = (value: string) => {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
};

export const safeAddress = (address: string) =>
    address
        .replace(/^([a-z][a-z\d+.-]*:\/\/)[^/?#@]*@/i, '$1')
        .replace(/([?&#;])([^=&#;?]+)=([^&#;]*)/g, (whole, mark: string, name: string) => {
            const plain = decoded(name);
            return SECRET.test(plain) || SECRET_PARAMETER.test(plain)
                ? `${mark}${name}=${HIDDEN}`
                : whole;
        });

const pairs = (value: unknown): HarPair[] =>
    list(value).map((one) => {
        const { name, value: held } = record(one);
        const label = text(name);
        return {
            name: label,
            value: SECRET.test(label)
                ? HIDDEN
                : ADDRESS_HEADER.test(label)
                  ? safeAddress(text(held))
                  : text(held),
        };
    });

const KINDS: [RegExp, string][] = [
    [/html/, 'document'],
    [/javascript|ecmascript/, 'script'],
    [/css/, 'stylesheet'],
    [/^image\//, 'image'],
    [/^font\/|font-/, 'font'],
    [/^(?:audio|video)\//, 'media'],
    [/json/, 'json'],
    [/xml/, 'xml'],
    [/^text\//, 'text'],
];

const TIMINGS: [string, string][] = [
    ['blocked', 'Blocked'],
    ['dns', 'DNS lookup'],
    ['connect', 'Connecting'],
    ['ssl', 'TLS, part of connecting'],
    ['send', 'Sending'],
    ['wait', 'Waiting'],
    ['receive', 'Receiving'],
];

function entryOf(value: unknown, index: number): HarEntry {
    const entry = record(value);
    const request = record(entry.request);
    const response = record(entry.response);
    const content = record(response.content);
    const timings = record(entry.timings);
    const url = text(request.url);
    const mime = text(content.mimeType).split(';')[0]?.trim().toLowerCase() ?? '';
    const parsed = URL.canParse(url) ? new URL(url) : undefined;
    const body = amount(response.bodySize);
    const kind = text(entry._resourceType);
    return {
        id: String(index + 1),
        method: text(request.method) || 'GET',
        url: safeAddress(url),
        host: parsed?.host ?? '',
        path: safeAddress(
            parsed && /^(?:https?|wss?):$/.test(parsed.protocol)
                ? parsed.pathname + parsed.search
                : url.slice(0, 100),
        ),
        bare:
            parsed && /^(?:https?|wss?):$/.test(parsed.protocol)
                ? parsed.origin + parsed.pathname
                : `${parsed?.protocol ?? ''}`,
        status: amount(response.status) ?? 0,
        statusText: text(response.statusText),
        type: kind || (KINDS.find(([mark]) => mark.test(mime))?.[1] ?? 'other'),
        mime,
        protocol: text(response.httpVersion) || text(request.httpVersion),
        sent:
            amount(response._transferSize) ??
            (body === undefined ? undefined : body + (amount(response.headersSize) ?? 0)),
        size: amount(content.size),
        startedAt: Date.parse(text(entry.startedDateTime)),
        start: 0,
        time: amount(entry.time) ?? 0,
        timings: TIMINGS.flatMap(([key, label]): [string, number][] => {
            const spent = amount(timings[key]);
            return spent === undefined ? [] : [[label, spent]];
        }),
        request: pairs(request.headers),
        response: pairs(response.headers),
    };
}

export class HarError extends Error {
    title: string;
    constructor(title: string, detail: string) {
        super(detail);
        this.title = title;
    }
}

export function parseHar(source: string): Har {
    let data: unknown;
    try {
        data = JSON.parse(source.replace(/^\uFEFF/, ''));
    } catch {
        throw new HarError(
            'This file isn’t valid JSON',
            'A HAR file is JSON. It may be cut off: export it again from the browser’s Network panel.',
        );
    }
    const log = record(record(data).log);
    if (!Array.isArray(log.entries))
        throw new HarError(
            'This isn’t a HAR file',
            'It is JSON, but it has no log.entries list. In the browser’s Network panel choose Export HAR.',
        );
    if (!log.entries.length)
        throw new HarError(
            'This HAR file has no requests',
            'Open the Network panel, reload the page, then export again.',
        );
    const entries = log.entries.map(entryOf);
    const starts = entries.map(({ startedAt }) => startedAt).filter(Number.isFinite);
    const first = starts.reduce((low, at) => Math.min(low, at), Infinity);
    const placed = entries.map((entry) => ({
        ...entry,
        start: Number.isFinite(entry.startedAt) ? entry.startedAt - first : 0,
    }));
    const creator = record(log.creator);
    return {
        entries: placed,
        creator: [text(creator.name), text(creator.version)].filter(Boolean).join(' '),
        duration: placed.reduce((high, { start, time }) => Math.max(high, start + time), 0),
        bytes: placed.reduce((sum, { sent }) => sum + (sent ?? 0), 0),
    };
}

export const harMs = (time: number) =>
    time >= 1000 ? `${(time / 1000).toFixed(2)} s` : `${Math.round(time)} ms`;

export const harSize = (size: number | undefined) =>
    size === undefined ? 'unknown' : byteLabel(size);

export const harStatus = ({ status, statusText }: HarEntry) =>
    status ? `${status} ${statusText}`.trim() : 'No response';

export const HAR_COLUMNS = ['#', 'method', 'url', 'status', 'type', 'size', 'time'];

export const harRow = (entry: HarEntry) => [
    entry.id,
    entry.method,
    entry.path,
    entry.status ? String(entry.status) : 'failed',
    entry.type,
    harSize(entry.sent),
    harMs(entry.time),
];

export function filterHar(entries: HarEntry[], query: string) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return entries;
    return entries.filter((entry) => {
        const all = [entry.method, entry.url, harStatus(entry), entry.type, entry.mime]
            .join(' ')
            .toLowerCase();
        return words.every((word) => all.includes(word));
    });
}

const rounded = (value: number) => Math.round(value * 100) / 100;

export const timingOnly = ({ entries }: Har) => ({
    log: {
        version: '1.2',
        creator: { name: 'DevTools HAR viewer', version: '1' },
        entries: entries.map((entry) => ({
            startedDateTime: new Date(
                Number.isFinite(entry.startedAt) ? entry.startedAt : 0,
            ).toISOString(),
            time: rounded(entry.time),
            request: {
                method: entry.method,
                url: entry.bare,
                httpVersion: entry.protocol,
                cookies: [],
                headers: [],
                queryString: [],
                headersSize: -1,
                bodySize: -1,
            },
            response: {
                status: entry.status,
                statusText: entry.statusText,
                httpVersion: entry.protocol,
                cookies: [],
                headers: [],
                content: { size: entry.size ?? 0, mimeType: entry.mime },
                redirectURL: '',
                headersSize: -1,
                bodySize: entry.sent ?? -1,
            },
            cache: {},
            timings: Object.fromEntries(
                TIMINGS.map(([key, label]) => [
                    key,
                    rounded(entry.timings.find(([name]) => name === label)?.[1] ?? -1),
                ]),
            ),
        })),
    },
});

console.assert(
    safeAddress('https://me:pw@a.b/x?q=1&access_token=abc&code=9#id_token=z') ===
        'https://a.b/x?q=1&access_token=hidden&code=hidden#id_token=hidden',
    'secrets in addresses are hidden',
);
