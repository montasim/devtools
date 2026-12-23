export function readIpv6(source: string): bigint | undefined {
    let text = source.trim().replace(/^\[(.*)\]$/, '$1');
    const v4 = /^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
    if (v4) {
        const [a = 0, b = 0, c = 0, d = 0] = v4.slice(2).map(Number);
        if ([a, b, c, d].some((part) => part > 255)) return undefined;
        text = `${v4[1]}${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
    }
    const halves = text.split('::');
    if (halves.length > 2) return undefined;
    const [head = [], tail = []] = halves.map((half) => (half ? half.split(':') : []));
    const gap = 8 - head.length - tail.length;
    if (halves.length === 2 ? gap < 1 : gap !== 0) return undefined;
    const groups = [...head, ...Array.from({ length: gap }, () => '0'), ...tail];
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return undefined;
    return groups.reduce((sum, group) => (sum << 16n) | BigInt(`0x${group}`), 0n);
}

const groupsOf = (ip: bigint) =>
    Array.from({ length: 8 }, (_, index) => Number((ip >> BigInt(112 - index * 16)) & 0xffffn));

export const expandIpv6 = (ip: bigint) =>
    groupsOf(ip)
        .map((group) => group.toString(16).padStart(4, '0'))
        .join(':');

export function compressIpv6(ip: bigint) {
    const groups = groupsOf(ip);
    if (ip >> 32n === 0xffffn)
        return `::ffff:${groups
            .slice(6)
            .flatMap((group) => [group >> 8, group & 255])
            .join('.')}`;
    let best = { at: -1, size: 1 };
    for (let at = 0; at < 8; at += 1) {
        let size = 0;
        while (at + size < 8 && groups[at + size] === 0) size += 1;
        if (size > best.size) best = { at, size };
    }
    const hex = groups.map((group) => group.toString(16));
    return best.at < 0
        ? hex.join(':')
        : `${hex.slice(0, best.at).join(':')}::${hex.slice(best.at + best.size).join(':')}`;
}

const KINDS: [string, number, string][] = [
    ['::', 128, 'Unspecified address'],
    ['::1', 128, 'Loopback'],
    ['::ffff:0:0', 96, 'IPv4-mapped address'],
    ['64:ff9b::', 96, 'IPv4 translation (NAT64)'],
    ['100::', 64, 'Discard only'],
    ['2001:db8::', 32, 'Documentation (never routed)'],
    ['3fff::', 20, 'Documentation (never routed)'],
    ['2001::', 32, 'Teredo tunnel'],
    ['2002::', 16, '6to4 tunnel'],
    ['fc00::', 7, 'Unique local (private)'],
    ['fe80::', 10, 'Link-local'],
    ['ff00::', 8, 'Multicast'],
    ['2000::', 3, 'Global unicast (public)'],
];

export function ipv6Kind(ip: bigint) {
    const found = KINDS.find(([base, prefix]) => {
        const shift = BigInt(128 - prefix);
        return (readIpv6(base) ?? 0n) >> shift === ip >> shift;
    });
    return found?.[2] ?? 'Reserved';
}

console.assert(
    compressIpv6(readIpv6('2001:0db8:0000:0000:0001:0000:0000:0001') ?? 0n) ===
        '2001:db8::1:0:0:1' &&
        compressIpv6(readIpv6('2001:db8:0:1:1:1:1:1') ?? 0n) === '2001:db8:0:1:1:1:1:1' &&
        readIpv6('1::2::3') === undefined,
    'RFC 5952 examples',
);
