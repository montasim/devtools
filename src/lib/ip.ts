export type Ip = { family: 4 | 6; value: bigint };

export type IpKind = { range: string; name: string; public: boolean };

const V4_PART = /^(0|[1-9]\d{0,2})$/;

function parseV4(text: string) {
    const parts = text.split('.');
    if (parts.length !== 4 || parts.some((part) => !V4_PART.test(part) || Number(part) > 255))
        return undefined;
    return parts.reduce((sum, part) => sum * 256n + BigInt(part), 0n);
}

function parseV6(text: string) {
    let source = text.toLowerCase();
    const tail = source.slice(source.lastIndexOf(':') + 1);
    if (tail.includes('.')) {
        const v4 = parseV4(tail);
        if (v4 === undefined) return undefined;
        source = `${source.slice(0, -tail.length)}${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`;
    }
    const halves = source.split('::');
    if (halves.length > 2) return undefined;
    const [left = [], right] = halves.map((half) => (half ? half.split(':') : []));
    const missing = 8 - left.length - (right?.length ?? 0);
    if (right ? missing < 1 : missing !== 0) return undefined;
    const groups = [...left, ...Array<string>(missing).fill('0'), ...(right ?? [])];
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return undefined;
    return groups.reduce((sum, group) => sum * 65536n + BigInt(`0x${group}`), 0n);
}

export function parseIp(text: string): Ip | undefined {
    const v4 = parseV4(text);
    if (v4 !== undefined) return { family: 4, value: v4 };
    const v6 = text.includes(':') ? parseV6(text) : undefined;
    return v6 === undefined ? undefined : { family: 6, value: v6 };
}

export const v4Text = (value: bigint) =>
    [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join('.');

export const v6Groups = (value: bigint) =>
    Array.from({ length: 8 }, (_, at) => (value >> BigInt(112 - at * 16)) & 0xffffn);

export function v6Text(value: bigint) {
    const groups = v6Groups(value).map((group) => group.toString(16));
    let best = { at: -1, length: 1 };
    for (let at = 0; at < 8; at += 1) {
        let length = 0;
        while (groups[at + length] === '0') length += 1;
        if (length > best.length) best = { at, length };
        at += length;
    }
    if (best.at < 0) return groups.join(':');
    return `${groups.slice(0, best.at).join(':')}::${groups.slice(best.at + best.length).join(':')}`;
}

export const ipText = (ip: Ip) => (ip.family === 4 ? v4Text(ip.value) : v6Text(ip.value));

const SPECIAL: [string, string][] = [
    ['0.0.0.0/8', 'This network'],
    ['10.0.0.0/8', 'Private network'],
    ['100.64.0.0/10', 'Carrier-grade NAT'],
    ['127.0.0.0/8', 'Loopback'],
    ['169.254.0.0/16', 'Link-local'],
    ['172.16.0.0/12', 'Private network'],
    ['192.0.0.0/24', 'IETF protocol use'],
    ['192.0.2.0/24', 'Documentation'],
    ['192.88.99.0/24', 'Old 6to4 relay'],
    ['192.168.0.0/16', 'Private network'],
    ['198.18.0.0/15', 'Benchmark tests'],
    ['198.51.100.0/24', 'Documentation'],
    ['203.0.113.0/24', 'Documentation'],
    ['224.0.0.0/4', 'Multicast'],
    ['255.255.255.255/32', 'Broadcast'],
    ['240.0.0.0/4', 'Reserved'],
    ['::/128', 'Unspecified'],
    ['::1/128', 'Loopback'],
    ['::ffff:0:0/96', 'IPv4-mapped'],
    ['64:ff9b::/96', 'IPv4 translation (NAT64)'],
    ['64:ff9b:1::/48', 'Local IPv4 translation'],
    ['100::/64', 'Discard only'],
    ['2001::/32', 'Teredo tunnel'],
    ['2001:db8::/32', 'Documentation'],
    ['2001::/23', 'IETF protocol use'],
    ['2002::/16', '6to4 tunnel'],
    ['3fff::/20', 'Documentation'],
    ['5f00::/16', 'Segment routing'],
    ['fc00::/7', 'Unique local (private)'],
    ['fe80::/10', 'Link-local'],
    ['fec0::/10', 'Old site-local'],
    ['ff00::/8', 'Multicast'],
];

const RANGES = SPECIAL.map(([range, name]) => {
    const [text = '', prefix] = range.split('/');
    const start = parseIp(text);
    if (!start) throw new Error(`Not a range: ${range}`);
    return { range, name, start, prefix: Number(prefix) };
});

const bitsOf = (family: 4 | 6) => (family === 4 ? 32 : 128);

export const networkOf = (ip: Ip, prefix: number) => {
    const host = BigInt(bitsOf(ip.family) - prefix);
    return (ip.value >> host) << host;
};

export function ipKind(ip: Ip): IpKind {
    const found = RANGES.find(
        ({ start, prefix }) => start.family === ip.family && networkOf(ip, prefix) === start.value,
    );
    if (found) return { range: found.range, name: found.name, public: false };
    if (ip.family === 6 && ip.value >> 125n !== 1n)
        return { range: 'Unassigned', name: 'Reserved', public: false };
    return { range: 'Public internet', name: 'Public address', public: true };
}

export function isPublicIp(text: string) {
    const ip = parseIp(text);
    return Boolean(ip && ipKind(ip).public && text !== '168.63.129.16');
}

console.assert(v6Text(parseIp('2001:db8:0:0:1:0:0:1')?.value ?? 0n) === '2001:db8::1:0:0:1');
console.assert(v6Text(1n) === '::1' && v6Text(0n) === '::', 'short IPv6 forms');
console.assert(
    ['8.8.8.8', '93.184.216.34', '2606:4700:4700::1111'].every(isPublicIp),
    'public addresses are allowed',
);
console.assert(
    [
        '127.0.0.1',
        '10.1.2.3',
        '172.31.255.255',
        '192.168.0.1',
        '169.254.169.254',
        '100.100.100.200',
        '168.63.129.16',
        '0.0.0.0',
        '224.0.0.1',
        '255.255.255.255',
        '::1',
        '::',
        '::ffff:127.0.0.1',
        '::ffff:7f00:1',
        '::ffff:8.8.8.8',
        '::127.0.0.1',
        '64:ff9b::7f00:1',
        '2002:7f00:1::',
        '2001:0:7f00:1::',
        'fe80::1',
        'fe80::1%eth0',
        'fd00:ec2::254',
        'ff02::1',
        '0177.0.0.1',
        '0x7f000001',
        '2130706433',
    ].every((text) => !isPublicIp(text)),
    'private, local and disguised addresses are refused',
);
