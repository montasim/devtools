import { ToolError } from '@/tools/define';

export type Pair = [string, string];

export type RequestJob = {
    kind: 'request';
    method: string;
    url: string;
    headers: Pair[];
    body?: string;
    follow: boolean;
    base64?: boolean;
};

export type NetJob =
    | RequestJob
    | { kind: 'tls'; host: string; port: number }
    | { kind: 'webhook-new' }
    | { kind: 'webhook-list'; id: string }
    | { kind: 'webhook-clear'; id: string };

export type NetTiming = {
    dns: number;
    connect: number;
    tls: number;
    wait: number;
    download: number;
    total: number;
};

export type NetResponse = {
    url: string;
    status: number;
    statusText: string;
    headers: Pair[];
    body: string;
    binary: boolean;
    size: number;
    truncated: boolean;
    redirects: { status: number; url: string }[];
    dropped: string[];
    address: string;
    timing: NetTiming;
};

export type TlsCertificate = {
    subject: string;
    issuer: string;
    names: string[];
    from: string;
    to: string;
    serial: string;
    sha256: string;
    signature: string;
    key: string;
};

export type TlsReport = {
    address: string;
    trusted: boolean;
    problem: string;
    protocol: string;
    cipher: string;
    stapled: boolean;
    chain: TlsCertificate[];
    versions: { name: string; accepted: boolean }[];
};

export type CaughtRequest = {
    id: string;
    at: string;
    method: string;
    path: string;
    from: string;
    headers: Pair[];
    body: string;
    size: number;
    truncated: boolean;
};

export type WebhookInbox = {
    id: string;
    url: string;
    expires: string;
    requests: CaughtRequest[];
};

type Replies = {
    request: NetResponse;
    tls: TlsReport;
    'webhook-new': WebhookInbox;
    'webhook-list': WebhookInbox;
    'webhook-clear': WebhookInbox;
};

type NetCaller = (job: NetJob, signal: AbortSignal) => Promise<unknown>;

async function fromBrowser(job: NetJob, signal: AbortSignal): Promise<unknown> {
    let response: Response;
    try {
        response = await fetch('/api/net', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(job),
            signal,
        });
    } catch {
        throw new ToolError(
            'Couldn’t reach DevTools',
            'The request goes through the DevTools server, which didn’t answer. Check your connection, then try again.',
        );
    }
    const answer = (await response.json().catch(() => undefined)) as
        { result?: unknown; error?: { title: string; detail: string } } | undefined;
    if (answer?.error) throw new ToolError(answer.error.title, answer.error.detail);
    if (!answer || !('result' in answer))
        throw new ToolError(
            'DevTools couldn’t run this',
            `The server answered ${response.status}. Try again in a moment.`,
        );
    return answer.result;
}

const held: { call: NetCaller } = { call: fromBrowser };

export const setNetCaller = (call: NetCaller) => {
    held.call = call;
};

export const callNet = <Kind extends NetJob['kind']>(
    job: Extract<NetJob, { kind: Kind }>,
    signal: AbortSignal,
) => held.call(job, signal) as Promise<Replies[Kind]>;

export const fetchPage = (
    url: string,
    signal: AbortSignal,
    more: Partial<Omit<RequestJob, 'kind' | 'url'>> = {},
) =>
    callNet<'request'>(
        { kind: 'request', method: 'GET', headers: [], follow: true, url, ...more },
        signal,
    );

export const headerOf = (headers: Pair[], name: string) =>
    headers
        .filter(([key]) => key.toLowerCase() === name.toLowerCase())
        .map(([, value]) => value)
        .join(', ');
