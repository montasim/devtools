import { z } from 'zod';

import { HOOK_LIMITS_TEXT } from '@/lib/webhook-limits';
import { byteLabel } from '@/lib/text-counts';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { callNet, type WebhookInbox } from '@/tools/dev-net/caller';
import {
    msText,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    type NetReport,
} from '@/tools/dev-net/report';

export type SocketEntry = {
    at: number;
    kind: 'sent' | 'received' | 'open' | 'closed';
    text: string;
};

const CLOSE_CODES: Record<number, string> = {
    1000: 'closed normally',
    1001: 'the server is going away',
    1005: 'closed without a reason',
    1006: 'the connection was lost',
    1008: 'refused by the server’s rules',
    1009: 'a message was too big',
    1011: 'the server had an error',
};

export const closeText = (event: { code: number; reason: string }) =>
    `${event.reason || (CLOSE_CODES[event.code] ?? 'closed')} (${event.code})`;

export const clockText = (at: number) =>
    `${new Date(at).toLocaleTimeString('en-GB')}.${String(at % 1000).padStart(3, '0')}`;

export function socketUrl(text: string) {
    const typed = text.trim().replace(/^http(s?):/i, 'ws$1:');
    const full = /^wss?:\/\//i.test(typed) ? typed : `wss://${typed}`;
    if (
        !typed ||
        /\s/.test(typed) ||
        !URL.canParse(full) ||
        /^[a-z]+:(?!\/\/)/i.test(typed.replace(/:\d+/, ''))
    )
        throw new ToolError(
            'Not a WebSocket address',
            `“${text.trim().slice(0, 200)}” should start with wss:// or ws://.`,
        );
    if (
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        full.toLowerCase().startsWith('ws:') &&
        !/^ws:\/\/(?:localhost|127\.0\.0\.1)\b/i.test(full)
    )
        throw new ToolError(
            'Use wss://',
            'A secure page can’t open an unencrypted ws:// connection, except to this computer.',
        );
    return full;
}

export function openSocket(
    address: string,
    onEntry: (entry: SocketEntry) => void,
    onFail: (error: ToolError) => void,
) {
    const url = socketUrl(address);
    if (typeof window === 'undefined')
        throw new ToolError('Runs in a browser', 'Open the WebSocket tester page to connect.');
    const socket = new WebSocket(url);
    socket.binaryType = 'arraybuffer';
    const add = (kind: SocketEntry['kind'], text: string) =>
        onEntry({ at: Date.now(), kind, text });
    let opened = false;
    let closed = false;
    socket.onopen = () => {
        opened = true;
        add('open', socket.protocol ? `Connected · protocol ${socket.protocol}` : 'Connected');
    };
    socket.onmessage = (event: MessageEvent<string | ArrayBuffer>) =>
        add(
            'received',
            typeof event.data === 'string'
                ? event.data
                : `(binary, ${byteLabel(event.data.byteLength)})`,
        );
    socket.onclose = (event) => {
        if (closed) return;
        closed = true;
        if (opened) add('closed', closeText(event));
        else
            onFail(
                new ToolError(
                    'Couldn’t connect',
                    `${new URL(url).host} didn’t accept a WebSocket. Check the address and path; the browser doesn’t say more than that.`,
                ),
            );
    };
    return {
        send: (text: string) => {
            socket.send(text);
            add('sent', text);
        },
        close: () => {
            socket.close(1000);
            socket.onmessage = null;
            if (closed) return;
            closed = true;
            if (opened) add('closed', 'Disconnected from this side');
        },
    };
}

const ARROWS = { sent: '↑ sent', received: '↓ received', open: 'Opened', closed: 'Closed' };

export function socketReport(
    url: string,
    entries: SocketEntry[],
    began: number,
): NetReport<{ url: string; entries: SocketEntry[] }> {
    const sent = entries.filter((entry) => entry.kind === 'sent');
    const received = entries.filter((entry) => entry.kind === 'received');
    const opened = entries.find((entry) => entry.kind === 'open');
    const closed = entries.find((entry) => entry.kind === 'closed');
    const first = sent[0];
    const reply = first && received.find((entry) => entry.at >= first.at);
    return {
        tone: closed ? 'neutral' : opened ? 'success' : 'neutral',
        verdict: closed ? 'Closed' : opened ? 'Connected' : 'Connecting',
        note: `${url} · ${countOf(sent.length + received.length, 'message')}`,
        columns: ['Time', 'Direction', 'Message'],
        rows: entries.map((entry) => [
            clockText(entry.at),
            ARROWS[entry.kind],
            entry.text || '(empty message)',
        ]),
        factsTitle: 'Connection',
        facts: [
            ['Encryption', url.toLowerCase().startsWith('wss') ? 'TLS (wss)' : 'None (ws)'],
            ['Connected in', opened ? msText(opened.at - began) : 'Not yet'],
            ['First reply', reply ? msText(reply.at - first.at) : 'None yet'],
            ['Messages', `${sent.length} sent · ${received.length} received`],
        ],
        data: { url, entries },
    };
}

const socketOptions = z.object({
    url: z.string().default('').describe('The WebSocket address, starting with wss:// or ws://'),
    draft: z.string().default('').describe('A message to send once connected'),
});

const CONNECT_MS = 10_000;
const QUIET_MS = 3000;
const LISTEN_MS = 10_000;

export const websocketTool = defineTool<
    typeof socketOptions,
    unknown,
    NetReport<{ url: string; entries: SocketEntry[] }>
>({
    id: 'websocket-tester',
    description:
        'Connect to a WebSocket address from this browser, send a message and log what comes back.',
    input: 'none',
    output: 'json',
    options: socketOptions,
    run: (input, options, { signal, stage }) =>
        new Promise((resolve, reject) => {
            const address =
                options.url.trim() ||
                (typeof input === 'string' ? (/wss?:\/\/\S+/i.exec(input)?.[0] ?? '') : '');
            if (!address)
                throw new ToolError(
                    'No address',
                    'Type a WebSocket address, such as wss://example.com/socket.',
                );
            const began = Date.now();
            const entries: SocketEntry[] = [];
            const socket = openSocket(
                address,
                (entry) => {
                    entries.push(entry);
                    if (entry.kind === 'open') {
                        clearTimeout(connecting);
                        stage?.('Listening for messages');
                        listening.most = setTimeout(finish, LISTEN_MS);
                        if (options.draft) socket.send(options.draft);
                    }
                    clearTimeout(listening.quiet);
                    if (entry.kind === 'closed') finish();
                    else listening.quiet = setTimeout(finish, QUIET_MS);
                },
                (error) => {
                    clearTimeout(connecting);
                    reject(error);
                },
            );
            const connecting = setTimeout(() => {
                socket.close();
                reject(new ToolError('No answer in time', 'It didn’t connect within 10 seconds.'));
            }, CONNECT_MS);
            const listening = { quiet: connecting, most: connecting };
            const finish = () => {
                clearTimeout(listening.quiet);
                clearTimeout(listening.most);
                resolve(socketReport(address, [...entries], began));
                socket.close();
            };
            signal.addEventListener('abort', finish);
        }),
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    examples: [],
});

const stunOptions = z.object({
    url: z
        .string()
        .default('')
        .describe('A STUN or TURN address, such as stun:stun.example.com:3478'),
    username: z.string().default('').describe('The TURN user name; STUN needs none'),
    turnPassword: z
        .string()
        .default('')
        .describe('The TURN password. Never saved; hidden when shared unless you include it'),
});

type Candidate = { type: string; address: string; protocol: string; time: number };

const ICE_MS = 10_000;

export function iceUrl(text: string) {
    const typed = text.trim();
    const full = /^[a-z]+:/i.test(typed) && !/^[^:]+:\d+$/.test(typed) ? typed : `stun:${typed}`;
    const parsed =
        /^(stuns?|turns?):((?:\[[0-9a-f:]+\]|[^:?\s/@[\]]+))(?::(\d{1,5}))?(?:\?transport=(udp|tcp))?$/i.exec(
            full,
        );
    if (!parsed || Number(parsed[3] ?? 1) < 1 || Number(parsed[3] ?? 1) > 65535)
        throw new ToolError(
            'Not a STUN or TURN address',
            `“${typed.slice(0, 200)}” should look like stun:host:3478 or turn:host:3478?transport=udp.`,
        );
    return { full, scheme: (parsed[1] ?? 'stun').toLowerCase(), udp: parsed[4] !== 'tcp' };
}

const CANDIDATE_NAMES: Record<string, string> = {
    host: 'This device',
    srflx: 'Public address (srflx)',
    prflx: 'Seen by the other side (prflx)',
    relay: 'Relay (TURN)',
};

export const stunTool = defineTool<
    typeof stunOptions,
    unknown,
    NetReport<{ url: string; reachable: boolean; candidates: Candidate[]; errors: string[] }>
>({
    id: 'stun-turn-tester',
    description:
        'Test a STUN or TURN server from this browser with WebRTC and list the address candidates it returns.',
    input: 'none',
    output: 'json',
    options: stunOptions,
    run: async (input, options, { signal, stage }) => {
        const given =
            options.url.trim() ||
            (typeof input === 'string' ? (/(?:stun|turn)s?:\S+/i.exec(input)?.[0] ?? '') : '');
        if (!given)
            throw new ToolError(
                'No server address',
                'Type a STUN or TURN address, such as stun:stun.example.com:3478.',
            );
        const { full, scheme } = iceUrl(given);
        const turn = scheme.startsWith('turn');
        if (turn && (!options.username.trim() || !options.turnPassword))
            throw new ToolError(
                'TURN needs a sign-in',
                'Fill in the user name and password of the TURN server. STUN servers need none.',
            );
        if (typeof RTCPeerConnection === 'undefined')
            throw new ToolError(
                'Runs in a browser',
                'This test uses WebRTC. Open the STUN / TURN page in a browser that has it switched on.',
            );
        stage?.('Collecting address candidates');
        const started = performance.now();
        const peer = new RTCPeerConnection({
            iceServers: [
                {
                    urls: full,
                    ...(turn
                        ? { username: options.username.trim(), credential: options.turnPassword }
                        : {}),
                },
            ],
            iceTransportPolicy: turn ? 'relay' : 'all',
        });
        const candidates: Candidate[] = [];
        const errors = new Set<string>();
        try {
            await new Promise<void>((resolve, reject) => {
                const limit = setTimeout(resolve, ICE_MS);
                signal.addEventListener('abort', () => {
                    clearTimeout(limit);
                    reject(new ToolError('Stopped', 'The test was stopped.'));
                });
                peer.onicecandidate = ({ candidate }) => {
                    if (!candidate) {
                        clearTimeout(limit);
                        return resolve();
                    }
                    if (!candidate.candidate) return;
                    candidates.push({
                        type: candidate.type ?? 'host',
                        address: `${candidate.address ?? 'hidden'}:${candidate.port ?? 0}`,
                        protocol: (candidate.protocol ?? 'udp').toUpperCase(),
                        time: performance.now() - started,
                    });
                };
                peer.onicecandidateerror = (event) =>
                    errors.add(`${event.errorText || 'No answer'} (${event.errorCode})`);
                peer.createDataChannel('check');
                peer.createOffer()
                    .then((offer) => peer.setLocalDescription(offer))
                    .catch(reject);
            });
        } finally {
            peer.close();
        }
        const found = candidates.find(({ type }) => type === (turn ? 'relay' : 'srflx'));
        const problems = [...errors];
        const publicOnes = [
            ...new Set(
                candidates
                    .filter(({ type }) => type === 'srflx')
                    .map(({ address }) => address.replace(/:\d+$/, '')),
            ),
        ];
        return {
            tone: found ? 'success' : 'danger',
            verdict: found ? (turn ? 'Relay works' : 'Reachable') : 'No answer',
            note: `${full} · ${countOf(candidates.length, 'candidate')}`,
            columns: ['Candidate', 'Address', 'Protocol', 'Time'],
            rows: candidates.map((candidate) => [
                CANDIDATE_NAMES[candidate.type] ?? candidate.type,
                candidate.address,
                candidate.protocol,
                msText(candidate.time),
            ]),
            factsTitle: 'Result',
            facts: [
                ...(turn
                    ? []
                    : ([['Public address', publicOnes.join(', ') || 'Not found']] as [
                          string,
                          string,
                      ][])),
                [
                    'TURN relay',
                    turn ? (found ? 'Works' : 'No relay address') : 'Not tested · STUN only',
                ],
                ...(found
                    ? []
                    : ([
                          [
                              'Why',
                              problems.join('; ') ||
                                  'Nothing came back: the server is down, or a firewall blocks it',
                          ],
                      ] as [string, string][])),
                ...(candidates.some(({ address }) => address.includes('.local'))
                    ? ([['.local addresses', 'The browser hides this device’s address']] as [
                          string,
                          string,
                      ][])
                    : []),
            ],
            data: { url: full, reachable: Boolean(found), candidates, errors: problems },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    examples: [],
});

const webhookOptions = z.object({
    id: z
        .string()
        .regex(/^(?:[0-9a-f]{32})?$/, 'An inbox id is 32 letters and digits')
        .default('')
        .describe('The id of an inbox made before; leave it empty to make a new one'),
    clear: z.boolean().default(false).describe('Empty the inbox with this id'),
});

export const webhookTool = defineTool<typeof webhookOptions, unknown, WebhookInbox>({
    id: 'webhook-inbox',
    description:
        'Make an address that catches every request sent to it, and list what it caught: method, path, headers and body.',
    input: 'none',
    output: 'json',
    options: webhookOptions,
    run: (_input, options, { signal }) =>
        options.id
            ? callNet<'webhook-list' | 'webhook-clear'>(
                  { kind: options.clear ? 'webhook-clear' : 'webhook-list', id: options.id },
                  signal,
              )
            : callNet<'webhook-new'>({ kind: 'webhook-new' }, signal),
    summary: (inbox) => [countOf(inbox.requests.length, 'request')],
    downloads: ['JSON', 'Text'],
    emailText: (inbox) =>
        [
            inbox.url,
            `Send any request to this address. ${HOOK_LIMITS_TEXT}. Anyone with the address can send to it.`,
            '',
            ...(inbox.requests.length
                ? inbox.requests.flatMap((request) => [
                      `${request.at} ${request.method} ${request.path} from ${request.from} (${byteLabel(request.size)})`,
                      ...request.headers.map(([name, value]) => `${name}: ${value}`),
                      '',
                      request.body,
                      '',
                  ])
                : ['No requests yet']),
        ].join('\n'),
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'webhook', slug: 'requests' },
    examples: [],
});

console.assert(
    iceUrl('stun.a.dev:3478').full === 'stun:stun.a.dev:3478' &&
        iceUrl('turn:a.dev?transport=tcp').udp === false,
    'STUN and TURN addresses are read',
);
console.assert(
    socketUrl('https://a.dev/x') === 'wss://a.dev/x' && socketUrl('a.dev:81') === 'wss://a.dev:81',
    'web addresses become WebSocket ones',
);
