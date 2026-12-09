/*
 * IP addresses and subnets, IPv4 and IPv6 alike (BigInt arithmetic, so /0 to /128 all work).
 * Kinds follow the IANA special-purpose registries.
 */

export type IpFamily = 4 | 6;
export interface Ip {
    family: IpFamily;
    value: bigint;
}

const V4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** "192.168.1.10" or "2001:db8::1" (an IPv6 may end in a dotted IPv4, and carry %zone). */
export function parseIp(text: string): Ip | null {
    const s = text
        .trim()
        .replace(/^\[|\]$/g, '')
        .replace(/%.*$/, '');
    if (V4.test(s))
        return { family: 4, value: s.split('.').reduce((n, p) => (n << 8n) | BigInt(p), 0n) };
    if (!s.includes(':') || !/^[\da-f:.]+$/i.test(s)) return null;
    // An IPv4 at the end (::ffff:1.2.3.4) is two groups: ::ffff:102:304
    let text6 = s;
    const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (dotted) {
        const v4 = parseIp(dotted[1]);
        if (!v4 || !/:$/.test(s.slice(0, -dotted[1].length))) return null;
        text6 = `${s.slice(0, -dotted[1].length)}${(v4.value >> 16n).toString(16)}:${(v4.value & 0xffffn).toString(16)}`;
    }
    const parts = text6.split('::');
    if (parts.length > 2) return null;
    const read = (p: string) => (p ? p.split(':') : []);
    const left = read(parts[0]);
    const right = parts.length === 2 ? read(parts[1]) : [];
    if ([...left, ...right].some((g) => !/^[\da-f]{1,4}$/i.test(g))) return null;
    const given = left.length + right.length;
    if (parts.length === 1 ? given !== 8 : given > 7) return null;
    const all = [
        ...left,
        ...Array<string>(parts.length === 2 ? 8 - given : 0).fill('0'),
        ...right,
    ].map((g) => BigInt(parseInt(g, 16)));
    return { family: 6, value: all.reduce((n, g) => (n << 16n) | g, 0n) };
}

const bits = (f: IpFamily) => (f === 4 ? 32 : 128);

/** Shortest standard form (RFC 5952 for IPv6: longest zero run as ::, lower case). */
export function formatIp({ family, value }: Ip): string {
    if (family === 4) return [24n, 16n, 8n, 0n].map((s) => String((value >> s) & 255n)).join('.');
    const g = Array.from({ length: 8 }, (_, i) =>
        Number((value >> BigInt((7 - i) * 16)) & 0xffffn),
    );
    let best = { at: -1, len: 1 };
    for (let i = 0; i < 8;) {
        if (g[i] !== 0) {
            i++;
            continue;
        }
        let j = i;
        while (j < 8 && g[j] === 0) j++;
        if (j - i > best.len) best = { at: i, len: j - i };
        i = j;
    }
    const hex = g.map((x) => x.toString(16));
    if (best.at < 0) return hex.join(':');
    return `${hex.slice(0, best.at).join(':')}::${hex.slice(best.at + best.len).join(':')}`;
}

export const expandIp = ({ family, value }: Ip) =>
    family === 4
        ? formatIp({ family, value })
        : Array.from({ length: 8 }, (_, i) =>
              ((value >> BigInt((7 - i) * 16)) & 0xffffn).toString(16).padStart(4, '0'),
          ).join(':');

/** Groups of 8 (IPv4) or 16 (IPv6) bits. */
export const binaryIp = ({ family, value }: Ip) => {
    const s = value.toString(2).padStart(bits(family), '0');
    const size = family === 4 ? 8 : 16;
    return s.match(new RegExp(`.{${size}}`, 'g'))!.join(family === 4 ? '.' : ':');
};

interface Range {
    net: string;
    prefix: number;
    kind: string;
    note: string;
    public?: boolean;
}
const RANGES: Record<IpFamily, Range[]> = {
    4: [
        {
            net: '0.0.0.0',
            prefix: 8,
            kind: 'This network',
            note: 'Means “this host” as a source; not routable',
        },
        { net: '10.0.0.0', prefix: 8, kind: 'Private', note: 'RFC 1918 private network' },
        {
            net: '100.64.0.0',
            prefix: 10,
            kind: 'Shared (carrier-grade NAT)',
            note: 'Used by ISPs behind CGNAT; not reachable from the internet',
        },
        { net: '127.0.0.0', prefix: 8, kind: 'Loopback', note: 'This machine' },
        {
            net: '169.254.0.0',
            prefix: 16,
            kind: 'Link-local',
            note: 'Self-assigned when there is no DHCP; also cloud metadata (169.254.169.254)',
        },
        { net: '172.16.0.0', prefix: 12, kind: 'Private', note: 'RFC 1918 private network' },
        { net: '192.0.0.0', prefix: 24, kind: 'IETF protocol assignments', note: 'Reserved' },
        { net: '192.0.2.0', prefix: 24, kind: 'Documentation', note: 'TEST-NET-1, for examples' },
        {
            net: '192.88.99.0',
            prefix: 24,
            kind: '6to4 relay (deprecated)',
            note: 'Formerly anycast 6to4 relays',
        },
        { net: '192.168.0.0', prefix: 16, kind: 'Private', note: 'RFC 1918 private network' },
        {
            net: '198.18.0.0',
            prefix: 15,
            kind: 'Benchmarking',
            note: 'For network performance tests',
        },
        {
            net: '198.51.100.0',
            prefix: 24,
            kind: 'Documentation',
            note: 'TEST-NET-2, for examples',
        },
        { net: '203.0.113.0', prefix: 24, kind: 'Documentation', note: 'TEST-NET-3, for examples' },
        { net: '224.0.0.0', prefix: 4, kind: 'Multicast', note: 'One sender, many receivers' },
        { net: '255.255.255.255', prefix: 32, kind: 'Broadcast', note: 'Limited broadcast' },
        { net: '240.0.0.0', prefix: 4, kind: 'Reserved', note: 'Reserved for future use' },
    ],
    6: [
        { net: '::', prefix: 128, kind: 'Unspecified', note: 'No address' },
        { net: '::1', prefix: 128, kind: 'Loopback', note: 'This machine' },
        {
            net: '::ffff:0:0',
            prefix: 96,
            kind: 'IPv4-mapped',
            note: 'An IPv4 address written as IPv6',
        },
        { net: '64:ff9b::', prefix: 96, kind: 'IPv4/IPv6 translation', note: 'NAT64' },
        { net: '100::', prefix: 64, kind: 'Discard-only', note: 'Traffic is dropped' },
        {
            net: '2001::',
            prefix: 32,
            kind: 'Teredo',
            note: 'IPv6 tunnelled over IPv4 UDP',
            public: true,
        },
        { net: '2001:db8::', prefix: 32, kind: 'Documentation', note: 'For examples' },
        { net: '2002::', prefix: 16, kind: '6to4', note: 'IPv6 tunnelled over IPv4', public: true },
        {
            net: 'fc00::',
            prefix: 7,
            kind: 'Unique local (private)',
            note: 'Like IPv4 private networks',
        },
        { net: 'fe80::', prefix: 10, kind: 'Link-local', note: 'Valid on one network link only' },
        { net: 'ff00::', prefix: 8, kind: 'Multicast', note: 'One sender, many receivers' },
        {
            net: '2000::',
            prefix: 3,
            kind: 'Public',
            note: 'Global unicast: reachable on the internet',
            public: true,
        },
    ],
};
/** How many special-purpose ranges an address is checked against (shown on the page). */
export const RANGE_COUNT = RANGES[4].length + RANGES[6].length;

const mask = (family: IpFamily, prefix: number) => {
    const n = BigInt(bits(family));
    return ((1n << n) - 1n) ^ ((1n << (n - BigInt(prefix))) - 1n);
};
const inRange = (ip: Ip, r: Range) => {
    const net = parseIp(r.net)!;
    const m = mask(ip.family, r.prefix);
    return (ip.value & m) === (net.value & m);
};

/** What kind of address it is, and whether it is reachable on the internet. */
export function kindOf(ip: Ip): { kind: string; note: string; public: boolean } {
    // Most specific range first
    const hit = [...RANGES[ip.family]]
        .sort((a, b) => b.prefix - a.prefix)
        .find((r) => inRange(ip, r));
    if (hit) return { kind: hit.kind, note: hit.note, public: !!hit.public };
    return ip.family === 4
        ? { kind: 'Public', note: 'Reachable on the internet', public: true }
        : { kind: 'Reserved', note: 'Not in a range assigned for use', public: false };
}

/** For a PTR lookup: 4.3.2.1.in-addr.arpa, or nibbles of IPv6 under ip6.arpa. */
export function reverseName(ip: Ip): string {
    if (ip.family === 4) return `${formatIp(ip).split('.').reverse().join('.')}.in-addr.arpa`;
    return `${expandIp(ip).replace(/:/g, '').split('').reverse().join('.')}.ip6.arpa`;
}

export interface Subnet {
    family: IpFamily;
    prefix: number;
    input: Ip;
    network: Ip;
    last: Ip;
    mask: Ip;
    wildcard: Ip;
    size: bigint;
    /** First and last address hosts can use (IPv4 sets aside network and broadcast below /31). */
    firstHost: Ip;
    lastHost: Ip;
    usable: bigint;
}

/** "192.168.1.10/24", "2001:db8::/48", or an IPv4 with a dotted mask ("10.0.0.0 255.255.0.0"). */
export function parseSubnet(text: string): Subnet | { error: string } {
    const s = text.trim();
    let addr = s;
    let prefix: number | null = null;
    const slash = s.indexOf('/');
    const space = /^(\S+)\s+(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (slash >= 0) {
        addr = s.slice(0, slash);
        const p = s.slice(slash + 1);
        if (!/^\d{1,3}$/.test(p)) return { error: `“/${p}” isn’t a prefix length` };
        prefix = Number(p);
    } else if (space) {
        addr = space[1];
        const m = parseIp(space[2]);
        if (!m || m.family !== 4) return { error: 'That mask isn’t an IPv4 mask' };
        const b = m.value.toString(2).padStart(32, '0');
        if (!/^1*0*$/.test(b))
            return { error: 'A mask’s 1s must all come first (like 255.255.255.0)' };
        prefix = b.indexOf('0') < 0 ? 32 : b.indexOf('0');
    }
    const ip = parseIp(addr);
    if (!ip) return { error: `“${addr}” isn’t an IP address` };
    const n = bits(ip.family);
    prefix ??= n;
    if (prefix > n) return { error: `An IPv${ip.family} prefix goes up to /${n}` };
    const m = mask(ip.family, prefix);
    const all = (1n << BigInt(n)) - 1n;
    const network = ip.value & m;
    const last = network | (all ^ m);
    const size = 1n << BigInt(n - prefix);
    const reserve = ip.family === 4 && prefix < 31;
    const wrap = (value: bigint): Ip => ({ family: ip.family, value });
    return {
        family: ip.family,
        prefix,
        input: ip,
        network: wrap(network),
        last: wrap(last),
        mask: wrap(m),
        wildcard: wrap(all ^ m),
        size,
        firstHost: wrap(reserve ? network + 1n : network),
        lastHost: wrap(reserve ? last - 1n : last),
        usable: reserve ? size - 2n : size,
    };
}

/** 1,234,567 or 2^80 for numbers too long to read. */
export const countLabel = (n: bigint) =>
    n < 10n ** 15n ? n.toLocaleString('en-US') : `2^${n.toString(2).length - 1}`;
