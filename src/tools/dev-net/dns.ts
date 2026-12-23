import { z } from 'zod';

import { parseIp, v6Groups } from '@/lib/ip';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import {
    addressFrom,
    hostFrom,
    msText,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    type NetReport,
} from '@/tools/dev-net/report';

const CODES = {
    A: 1,
    AAAA: 28,
    CNAME: 5,
    MX: 15,
    TXT: 16,
    NS: 2,
    SOA: 6,
    CAA: 257,
    SRV: 33,
    PTR: 12,
} as const;

export type DnsType = keyof typeof CODES;

const COMMON: DnsType[] = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];
const NAMES = Object.fromEntries(Object.entries(CODES).map(([name, code]) => [code, name]));

const RESOLVERS = [
    { name: 'Cloudflare 1.1.1.1', url: 'https://cloudflare-dns.com/dns-query' },
    { name: 'Google 8.8.8.8', url: 'https://dns.google/resolve' },
];

type RawAnswer = { name: string; type: number; TTL: number; data: string };
type RawReply = { Status: number; AD?: boolean; Answer?: RawAnswer[] };

export type DnsRecord = { type: string; name: string; value: string; ttl: number };
export type DnsReply = { status: number; signed: boolean; records: DnsRecord[]; resolver: string };

const DNS_TIMEOUT = 8000;

const textValue = (data: string) => {
    const parts = [...data.matchAll(/"((?:[^"\\]|\\.)*)"/g)];
    return parts.length
        ? parts
              .map(([, part = '']) =>
                  part.replace(/\\(\d{3}|.)/g, (_all, code: string) =>
                      code.length === 3 ? String.fromCharCode(Number(code)) : code,
                  ),
              )
              .join('')
        : data;
};

const bare = (name: string) => name.replace(/(.)\.$/, '$1');

const cleanValue = (type: string, data: string) =>
    type === 'TXT'
        ? textValue(data)
        : ['CNAME', 'NS', 'PTR', 'MX', 'SRV'].includes(type)
          ? bare(data).replace(/^(\d+) \.?$/, '$1 . (takes no mail)')
          : data;

export async function queryDns(
    name: string,
    type: DnsType,
    signal: AbortSignal,
): Promise<DnsReply> {
    for (const resolver of RESOLVERS) {
        try {
            const response = await fetch(
                `${resolver.url}?name=${encodeURIComponent(name)}&type=${type}`,
                {
                    headers: { Accept: 'application/dns-json' },
                    signal: AbortSignal.any([signal, AbortSignal.timeout(DNS_TIMEOUT)]),
                },
            );
            if (!response.ok) continue;
            const reply = (await response.json()) as RawReply;
            return {
                status: reply.Status,
                signed: Boolean(reply.AD),
                resolver: resolver.name,
                records: (reply.Answer ?? []).map((answer) => {
                    const kind = NAMES[answer.type] ?? `TYPE${answer.type}`;
                    return {
                        type: kind,
                        name: bare(answer.name),
                        value: cleanValue(kind, answer.data),
                        ttl: answer.TTL,
                    };
                }),
            };
        } catch {
            if (signal.aborted) throw new ToolError('Stopped', 'The lookup was stopped.');
        }
    }
    throw new ToolError(
        'No DNS resolver answered',
        'Neither Cloudflare nor Google could be reached. Check your connection, or whether a blocker stops DNS over HTTPS.',
    );
}

const reverseName = (text: string) => {
    const ip = parseIp(text);
    if (!ip) return undefined;
    return ip.family === 4
        ? `${text.split('.').reverse().join('.')}.in-addr.arpa`
        : `${v6Groups(ip.value)
              .map((group) => group.toString(16).padStart(4, '0'))
              .join('')
              .split('')
              .reverse()
              .join('.')}.ip6.arpa`;
};

const STATUS: Record<number, string> = {
    1: 'The name server couldn’t read the question',
    2: 'The domain’s name servers failed or its DNSSEC is broken',
    3: 'This name doesn’t exist',
    5: 'The name server refused to answer',
};

const dnsOptions = z.object({
    domain: z
        .string()
        .default('')
        .describe('The domain to look up, such as example.com; an IP address with type PTR'),
    type: z
        .enum(['All common', 'A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'SRV', 'PTR'])
        .default('All common')
        .describe('Which records to get; All common gets A, AAAA, CNAME, MX, TXT, NS, SOA and CAA'),
});

type DnsData = {
    domain: string;
    exists: boolean;
    resolver: string;
    signed: boolean;
    records: DnsRecord[];
};

export const dnsLookupTool = defineTool<typeof dnsOptions, unknown, NetReport<DnsData>>({
    id: 'dns-lookup',
    description:
        'A domain’s DNS records from public resolvers (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA, SRV, PTR), with SPF, DMARC and DNSSEC.',
    input: 'none',
    output: 'json',
    options: dnsOptions,
    run: async (input, options, { signal, stage }) => {
        const typed = options.domain.trim();
        const reverse = reverseName(typed);
        const domain = reverse ?? hostFrom(addressFrom(options.domain, input, 'domain'));
        const types: DnsType[] = reverse
            ? ['PTR']
            : options.type === 'All common'
              ? COMMON
              : [options.type];
        stage?.(`Asking for the records of ${typed || domain}`);
        const started = performance.now();
        const [replies, dmarc] = await Promise.all([
            Promise.all(types.map((type) => queryDns(domain, type, signal))),
            options.type === 'All common' && !reverse
                ? queryDns(`_dmarc.${domain}`, 'TXT', signal).catch(() => undefined)
                : undefined,
        ]);
        const time = performance.now() - started;
        const seen = new Set<string>();
        const records = replies
            .flatMap((reply) => reply.records)
            .filter((record) => {
                const key = `${record.type} ${record.name} ${record.value}`;
                return record.type in CODES && !seen.has(key) && Boolean(seen.add(key));
            });
        const status = replies.find((reply) => reply.status)?.status ?? 0;
        const resolver = replies[0]?.resolver ?? '';
        const signed = replies.some((reply) => reply.signed);
        const spf = records.some((record) => /^v=spf1\b/i.test(record.value));
        const hasDmarc = dmarc?.records.some((record) => /^v=DMARC1/i.test(record.value));
        const all = options.type === 'All common' && !reverse;
        const wanted = reverse ? 'PTR' : options.type;
        return {
            tone: records.length ? 'success' : status ? 'danger' : 'neutral',
            verdict: records.length
                ? countOf(records.length, 'record')
                : status
                  ? (STATUS[status] ?? `DNS error ${status}`)
                  : `No ${all ? 'common' : wanted} records`,
            note: `${typed || domain} · ${resolver} · ${msText(time)}`,
            columns: ['Type', 'Name', 'Value', 'TTL'],
            rows: records.map((record) => [
                record.type,
                record.name,
                record.value || '(empty)',
                `${record.ttl} s`,
            ]),
            factsTitle: 'Domain',
            facts: [
                ['Exists', status === 3 ? 'No' : status ? 'Unknown' : 'Yes'],
                ['DNSSEC', signed ? 'Signed and checked' : 'Not signed'],
                ...(all && records.length
                    ? ([
                          ['SPF', spf ? 'Found' : 'None'],
                          ['DMARC', dmarc ? (hasDmarc ? 'Found' : 'None') : 'Couldn’t check'],
                          ['IPv6', records.some((record) => record.type === 'AAAA') ? 'Yes' : 'No'],
                      ] as [string, string][])
                    : []),
            ],
            data: { domain, exists: status !== 3, resolver, signed, records },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'dns', slug: 'lookup' },
    examples: [],
});

console.assert(textValue('"v=spf1 " "-all"') === 'v=spf1 -all', 'TXT parts are joined');
console.assert(textValue('"a\\"b\\226\\128\\162"').startsWith('a"b'), 'TXT escapes are read');
console.assert(reverseName('8.8.4.4') === '4.4.8.8.in-addr.arpa', 'PTR names are reversed');
