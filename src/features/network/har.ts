import { isObject } from '@/features/json/engine/types';

export interface HarRequest {
    id: number;
    method: string;
    url: string;
    status: number;
    duration: number;
    offset: number;
}

const numeric = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 8.64e15
        ? value
        : 0;

export function readHar(input: string): HarRequest[] {
    let data: unknown;
    try {
        data = JSON.parse(input);
    } catch {
        throw new Error('The file does not contain valid JSON.');
    }
    if (!isObject(data) || !isObject(data.log) || !Array.isArray(data.log.entries))
        throw new Error('Choose a HAR file with a log.entries array.');
    if (data.log.entries.length > 20_000)
        throw new Error('Choose a HAR file with at most 20,000 requests.');

    let first = Infinity;
    const requests = data.log.entries.map((entry: unknown, id: number) => {
        if (!isObject(entry) || !isObject(entry.request))
            throw new Error(`Request ${id + 1} has no request object.`);
        const { method, url } = entry.request;
        if (typeof method !== 'string' || typeof url !== 'string' || !method || !url)
            throw new Error(`Request ${id + 1} needs a method and URL.`);
        const start =
            typeof entry.startedDateTime === 'string' ? Date.parse(entry.startedDateTime) : NaN;
        if (Number.isFinite(start)) first = Math.min(first, start);
        return {
            id,
            method,
            url,
            status: isObject(entry.response) ? numeric(entry.response.status) : 0,
            duration: numeric(entry.time),
            start,
        };
    });
    return requests.map(({ start, ...request }) => ({
        ...request,
        offset: Number.isFinite(start) ? start - first : 0,
    }));
}

const standardMethods = new Set([
    'GET',
    'HEAD',
    'POST',
    'PUT',
    'DELETE',
    'CONNECT',
    'OPTIONS',
    'TRACE',
    'PATCH',
]);

/** Build a fresh HAR using a fixed allowlist. Original strings and absolute timestamps stay local. */
export function timingHar(requests: HarRequest[]) {
    const entries = requests.map(({ id, method, status, duration, offset }) => ({
        startedDateTime: new Date(Math.min(offset, 8.64e15)).toISOString(),
        time: duration,
        request: {
            method: standardMethods.has(method) ? method : 'OTHER',
            url: `https://redacted.invalid/request/${id + 1}`,
            httpVersion: '',
            cookies: [],
            headers: [],
            queryString: [],
            headersSize: -1,
            bodySize: -1,
        },
        response: {
            status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0,
            statusText: '',
            httpVersion: '',
            cookies: [],
            headers: [],
            content: { size: 0, mimeType: 'application/octet-stream' },
            redirectURL: '',
            headersSize: -1,
            bodySize: -1,
        },
        cache: {},
        timings: { send: 0, wait: duration, receive: 0 },
    }));
    return JSON.stringify({
        log: { version: '1.2', creator: { name: 'DevTools', version: '1' }, entries },
    });
}
