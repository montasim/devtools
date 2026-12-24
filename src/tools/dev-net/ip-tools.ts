import { z } from 'zod';

import { ipKind, ipText, networkOf, parseIp, v4Text, v6Groups, v6Text } from '@/lib/ip';
import { defineTool, ToolError } from '@/tools/define';
import { NET_DOWNLOADS, reportSummary, reportText, type NetReport } from '@/tools/dev-net/report';

const ipOptions = z.object({
    ip: z.string().default('').describe('An IPv4 or IPv6 address, or a range such as 10.0.0.0/22'),
});

type IpData = {
    address: string;
    family: 'IPv4' | 'IPv6';
    kind: string;
    public: boolean;
    integer: string;
    hex: string;
    network: string;
    prefix: number;
    first: string;
    last: string;
    addresses: string;
    usable: string;
};

const grouped = (value: bigint) => value.toLocaleString('en-US');

const IP_IN_TEXT =
    /(?:\d{1,3}\.){3}\d{1,3}(?:\/\d+)?|(?=[0-9a-f:.]*:[0-9a-f:.]*:)[0-9a-f:.]+(?:\/\d+)?/i;

export function ipReport(typed: string): NetReport<IpData> {
    const [text = '', prefixText, extra] = typed.trim().split('/');
    const ip = parseIp(text);
    if (!ip)
        throw new ToolError(
            'Not an IP address',
            `“${typed.trim().slice(0, 100)}” isn’t an IPv4 address (four numbers from 0 to 255) or an IPv6 address.`,
        );
    const v4 = ip.family === 4;
    const bits = v4 ? 32 : 128;
    const prefix = prefixText === undefined ? (v4 ? 24 : 64) : Number(prefixText);
    if (
        extra !== undefined ||
        (prefixText !== undefined && !/^\d{1,3}$/.test(prefixText)) ||
        prefix > bits
    )
        throw new ToolError(
            'Not a network size',
            `The part after the slash is a whole number from 0 to ${bits}.`,
        );
    const kind = ipKind(ip);
    const start = networkOf(ip, prefix);
    const size = 1n << BigInt(bits - prefix);
    const end = start + size - 1n;
    const show = v4 ? v4Text : v6Text;
    const edges = v4 && prefix < 31;
    const usable = edges ? size - 2n : size;
    const address = ipText(ip);
    const hex = ip.value.toString(16).padStart(bits / 4, '0');
    const family = v4 ? 'IPv4' : 'IPv6';
    const expanded = v6Groups(ip.value)
        .map((group) => group.toString(16).padStart(4, '0'))
        .join(':');
    const reverse = v4
        ? `${address.split('.').reverse().join('.')}.in-addr.arpa`
        : `${hex.split('').reverse().join('.')}.ip6.arpa`;
    return {
        tone: kind.public ? 'success' : 'neutral',
        verdict: kind.name,
        note: `${address} · ${family}`,
        columns: ['Field', 'Value'],
        rows: [
            ['Version', family],
            ['Range', kind.public ? kind.range : `${kind.range} · ${kind.name}`],
            ['Reachable from the internet', kind.public ? 'Yes' : 'No'],
            ...(v4
                ? [
                      [
                          'Binary',
                          address
                              .split('.')
                              .map((part) => Number(part).toString(2).padStart(8, '0'))
                              .join('.'),
                      ],
                      ['IPv6 mapped', `::ffff:${address}`],
                  ]
                : [
                      ['Short form', address],
                      ['Expanded', expanded],
                  ]),
            ['Integer', String(ip.value)],
            ['Hex', `0x${hex}`],
            ['Reverse DNS name', reverse],
        ],
        factsTitle: `Network /${prefix}`,
        facts: [
            ['Network', show(start)],
            [v4 && edges ? 'Broadcast' : 'Last address', show(end)],
            ...(v4
                ? ([
                      [
                          'Mask',
                          v4Text(
                              (((1n << 32n) - 1n) >> BigInt(32 - prefix)) << BigInt(32 - prefix),
                          ),
                      ],
                  ] as [string, string][])
                : []),
            ['First host', show(edges ? start + 1n : start)],
            ['Last host', show(edges ? end - 1n : end)],
            ['Hosts', usable > 10n ** 15n ? `2^${bits - prefix}` : grouped(usable)],
        ],
        data: {
            address,
            family,
            kind: kind.name,
            public: kind.public,
            integer: String(ip.value),
            hex: `0x${hex}`,
            network: `${show(start)}/${prefix}`,
            prefix,
            first: show(start),
            last: show(end),
            addresses: String(size),
            usable: String(usable),
        },
    };
}

export const ipToolsTool = defineTool<typeof ipOptions, unknown, NetReport<IpData>>({
    id: 'ip-tools',
    description:
        'What kind of address an IPv4 or IPv6 address is (public, private, loopback…), every way to write it, and the network around it.',
    input: 'none',
    output: 'json',
    options: ipOptions,
    run: (input, options) => {
        const typed =
            options.ip.trim() ||
            (typeof input === 'string' ? (IP_IN_TEXT.exec(input)?.[0] ?? input.trim()) : '');
        if (!typed)
            throw new ToolError('No IP address', 'Type an address, such as 192.168.1.10 or ::1.');
        return ipReport(typed);
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'ip', slug: 'analyze' },
    examples: [
        { input: null, options: { ip: '192.168.1.10/22' }, result: ipReport('192.168.1.10/22') },
    ],
});

const sample = ipReport('10.0.1.7/22').data;
console.assert(
    sample.first === '10.0.0.0' && sample.last === '10.0.3.255' && sample.usable === '1022',
    'a /22 has 1,022 hosts',
);
console.assert(ipReport('1.2.3.4/32').data.usable === '1', 'a /32 is one host');
console.assert(ipReport('10.0.0.0/31').data.usable === '2', 'a /31 link has two hosts');
console.assert(ipReport('203.0.113.42').data.integer === '3405803818', 'IPv4 as an integer');
