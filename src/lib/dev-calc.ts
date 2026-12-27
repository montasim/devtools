import { compressIpv6, expandIpv6, ipv6Kind, readIpv6 } from '@/lib/ipv6';

type Value = string | number | boolean;
type Values = Record<string, Value | undefined>;
export type DevCalcResult = { value: string; detail?: string; rows?: [string, string][] };

const s = (v: Value | undefined) => String(v ?? '').trim();
const n = (v: Value | undefined) => {
    const x = typeof v === 'number' ? v : parseFloat(s(v).replace(/,/g, ''));
    return Number.isFinite(x) ? x : NaN;
};
const fmt = (x: number, digits = 3) =>
    Number.isFinite(x) ? x.toLocaleString('en-GB', { maximumFractionDigits: digits }) : '—';

export function ipv4(text: string) {
    const parts = text.trim().split('.');
    if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || +p > 255)) return NaN;
    return parts.reduce((sum, p) => sum * 256 + +p, 0);
}
export const dotted = (x: number) =>
    [24, 16, 8, 0].map((shift) => Math.floor(x / 2 ** shift) % 256).join('.');
const block = (prefix: number) => 2 ** (32 - prefix);

function cidr(text: string) {
    const [address = '', bits = '32'] = text.trim().split('/');
    const ip = ipv4(address);
    const prefix = Number(bits);
    if (!Number.isFinite(ip) || !/^\d{1,2}$/.test(bits) || prefix > 32) return undefined;
    const network = ip - (ip % block(prefix));
    return { ip, prefix, network, broadcast: network + block(prefix) - 1 };
}

const hosts = (prefix: number) => (prefix >= 31 ? block(prefix) : block(prefix) - 2);

function privacy(ip: number) {
    const [a = 0, b = 0] = dotted(ip).split('.').map(Number);
    if (a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168))
        return 'Private (RFC 1918)';
    if (a === 127) return 'Loopback';
    if (a === 169 && b === 254) return 'Link-local';
    if (a === 100 && b >= 64 && b < 128) return 'Carrier-grade NAT';
    if (a >= 224 && a < 240) return 'Multicast';
    return 'Public';
}

function cover(start: number, end: number) {
    const out: string[] = [];
    let at = start;
    while (at <= end) {
        let prefix = 32;
        while (prefix > 0 && at % block(prefix - 1) === 0 && at + block(prefix - 1) - 1 <= end)
            prefix--;
        out.push(`${dotted(at)}/${prefix}`);
        at += block(prefix);
    }
    return out;
}

type Semver = { major: number; minor: number; patch: number; pre: string[] };

function semver(text: string): Semver | undefined {
    const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(
        text.trim(),
    );
    if (!m) return undefined;
    return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [] };
}
const show = (v: Semver) =>
    `${v.major}.${v.minor}.${v.patch}${v.pre.length ? `-${v.pre.join('.')}` : ''}`;

function compare(a: Semver, b: Semver) {
    const main = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
    if (main) return Math.sign(main);
    if (!a.pre.length && !b.pre.length) return 0;
    if (!a.pre.length) return 1;
    if (!b.pre.length) return -1;
    for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
        const x = a.pre[i];
        const y = b.pre[i];
        if (x === undefined) return -1;
        if (y === undefined) return 1;
        if (x === y) continue;
        const nx = /^\d+$/.test(x);
        const ny = /^\d+$/.test(y);
        if (nx && ny) return Math.sign(+x - +y);
        if (nx !== ny) return nx ? -1 : 1;
        return x < y ? -1 : 1;
    }
    return 0;
}

export function bump(v: Semver, kind: string, preid: string): Semver {
    const pre = (base: Semver) => ({ ...base, pre: preid ? [preid, '0'] : ['0'] });
    if (kind === 'major')
        return {
            major: v.pre.length && !v.minor && !v.patch ? v.major : v.major + 1,
            minor: 0,
            patch: 0,
            pre: [],
        };
    if (kind === 'minor')
        return {
            major: v.major,
            minor: v.pre.length && !v.patch ? v.minor : v.minor + 1,
            patch: 0,
            pre: [],
        };
    if (kind === 'patch') return { ...v, patch: v.pre.length ? v.patch : v.patch + 1, pre: [] };
    if (kind === 'premajor') return pre({ major: v.major + 1, minor: 0, patch: 0, pre: [] });
    if (kind === 'preminor') return pre({ major: v.major, minor: v.minor + 1, patch: 0, pre: [] });
    if (kind === 'prepatch') return pre({ ...v, patch: v.patch + 1 });
    if (!v.pre.length) return pre({ ...v, patch: v.patch + 1 });
    const last = v.pre[v.pre.length - 1] ?? '';
    if (preid && v.pre[0] !== preid) return pre(v);
    return /^\d+$/.test(last)
        ? { ...v, pre: [...v.pre.slice(0, -1), String(+last + 1)] }
        : { ...v, pre: [...v.pre, '0'] };
}

type Bound = { op: string; to: Semver };
const NUMBER = String.raw`(?:0|[1-9]\d*)`;
const PLACE = `(${NUMBER}|[xX*])`;
const LABEL = String.raw`(?:${NUMBER}|\d*[A-Za-z-][0-9A-Za-z-]*)`;
const BUILD = /\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*$/;
const RANGE_PART = new RegExp(
    String.raw`^(\^|~>?|>=|<=|>|<|=)?([v=]*)${PLACE}(?:\.${PLACE}(?:\.${PLACE}(?:-(${LABEL}(?:\.${LABEL})*))?)?)?$`,
);
const at = (major: number, minor: number, patch: number, pre: string[] = []): Semver => ({
    major,
    minor,
    patch,
    pre,
});
const under = (v: Semver): Bound => ({ op: '<', to: { ...v, pre: ['0'] } });

function bounds(part: string): Bound[] | undefined {
    const m = RANGE_PART.exec(part.replace(BUILD, ''));
    if (!m) return undefined;
    const [, op = '', prefix = '', a = '', b = 'x', c = 'x', tail] = m;
    const wild = (x: string) => /[xX*]/.test(x);
    if (wild(a)) return op === '>' || op === '<' ? [under(at(0, 0, 0))] : [];
    const partial = wild(b) || wild(c);
    if (!partial && !/^[~^]/.test(op) && !/^v?$/.test(prefix)) return undefined;
    const low = at(+a, wild(b) ? 0 : +b, partial ? 0 : +c, tail && !partial ? tail.split('.') : []);
    const past = wild(b) ? at(low.major + 1, 0, 0) : at(low.major, low.minor + 1, 0);
    const from: Bound = { op: '>=', to: low };
    if (op === '^') {
        if (low.major > 0 || wild(b)) return [from, under(at(low.major + 1, 0, 0))];
        if (low.minor > 0 || partial) return [from, under(at(0, low.minor + 1, 0))];
        return [from, under(at(0, 0, low.patch + 1))];
    }
    if (op.startsWith('~')) return [from, under(past)];
    if (!partial) return [{ op: op || '=', to: low }];
    if (op === '>') return [{ op: '>=', to: past }];
    if (op === '<=') return [under(past)];
    if (op === '<') return [under(low)];
    return op === '>=' ? [from] : [from, under(past)];
}

const meets = (v: Semver, { op, to }: Bound) => {
    const cmp = compare(v, to);
    return op === '='
        ? cmp === 0
        : op === '>'
          ? cmp > 0
          : op === '>='
            ? cmp >= 0
            : op === '<'
              ? cmp < 0
              : cmp <= 0;
};

export function satisfies(v: Semver, range: string) {
    const sets = range.split('||').map((set) => {
        const hyphen = /^\s*(\S+)\s+-\s+(\S+)\s*$/.exec(set);
        const parts = hyphen
            ? [`>=${hyphen[1]}`, `<=${hyphen[2]}`]
            : set
                  .trim()
                  .replace(/(~>|>=|<=|>|<|=|\^|~)\s+/g, '$1')
                  .split(/\s+/)
                  .filter(Boolean);
        return parts.map(bounds);
    });
    if (sets.flat().includes(undefined)) return false;
    return sets.some((set) => {
        const all = set.flatMap((bound) => bound ?? []);
        const named = all.some(
            ({ to }) =>
                to.pre.length &&
                to.major === v.major &&
                to.minor === v.minor &&
                to.patch === v.patch,
        );
        return (!v.pre.length || named) && all.every((bound) => meets(v, bound));
    });
}

const PERMS = ['r', 'w', 'x'];
const SPECIAL: [RegExp, number, string][] = [
    [/setuid|suid|4/i, 4, 'setuid'],
    [/setgid|sgid|2/i, 2, 'setgid'],
    [/sticky|1/i, 1, 'sticky'],
];

export function symbolicOf(mode: number) {
    const chars = [6, 3, 0].flatMap((shift) =>
        PERMS.map((p, i) => ((mode >> (shift + 2 - i)) & 1 ? p : '-')),
    );
    const special = mode >> 9;
    if (special & 4) chars[2] = chars[2] === 'x' ? 's' : 'S';
    if (special & 2) chars[5] = chars[5] === 'x' ? 's' : 'S';
    if (special & 1) chars[8] = chars[8] === 'x' ? 't' : 'T';
    return chars.join('');
}

const LETTERS: Record<string, number> = { r: 0o444, w: 0o222, x: 0o111, s: 0o6000, t: 0o1000 };
const WHO: Record<string, number> = { u: 0o4700, g: 0o2070, o: 0o1007, a: 0o7777 };

function fromClauses(text: string) {
    let mode = 0;
    for (const clause of text.replace(/\s+/g, '').split(',')) {
        const [, who = '', what = ''] = /^([ugoa]*)=([rwxst]*)$/.exec(clause) ?? [];
        if (!clause.includes('=') || (!who && !what)) return NaN;
        const mask = [...(who || 'a')].reduce((sum, one) => sum | (WHO[one] ?? 0), 0);
        const bits = [...what].reduce((sum, one) => sum | (LETTERS[one] ?? 0), 0);
        mode = (mode & ~mask) | (bits & mask);
    }
    return mode;
}

function fromSymbolic(text: string) {
    if (text.includes('=')) return fromClauses(text);
    const t = text.replace(/^[-dl]/, (c) => (text.length === 10 ? '' : c));
    if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t)) return NaN;
    let mode = 0;
    [...t].forEach((c, i) => {
        if (c !== '-' && c !== 'S' && c !== 'T') mode |= 1 << (8 - i);
    });
    if (/[sS]/.test(t[2] ?? '')) mode |= 0o4000;
    if (/[sS]/.test(t[5] ?? '')) mode |= 0o2000;
    if (/[tT]/.test(t[8] ?? '')) mode |= 0o1000;
    return mode;
}

const fromOctal = (text: string) => (/^[0-7]{3,4}$/.test(text) ? parseInt(text, 8) : NaN);

export function chmodMode(v: Values) {
    const problems: string[] = [];
    let mode = NaN;
    let from = '';
    for (const [key, label, read] of [
        ['octal', 'Octal', fromOctal],
        ['symbolic', 'Symbolic', fromSymbolic],
        ['common-modes', 'Common mode', (t: string) => fromOctal(/\d{3,4}/.exec(t)?.[0] ?? '')],
    ] as const) {
        const text = s(v[key]);
        if (!text) continue;
        const read2 = read(text);
        if (Number.isNaN(read2)) problems.push(`${label} “${text}” isn’t a mode`);
        else if (Number.isNaN(mode)) {
            mode = read2;
            from = label;
        }
    }
    if (Number.isNaN(mode)) {
        mode = 0o644;
        from = 'Default';
    }
    const special = s(v.special);
    if (special) {
        const bits = SPECIAL.filter(([test]) => test.test(special));
        if (bits.length) mode = (mode & 0o777) | (bits.reduce((sum, [, bit]) => sum | bit, 0) << 9);
        else problems.push(`Special “${special}” isn’t setuid, setgid or sticky`);
    }
    return { mode, from, problems };
}

function permissionRows(mode: number): [string, string][] {
    const does = ['read', 'write', 'run'];
    return ['Owner', 'Group', 'Everyone else'].map((who, row) => {
        const can = does.filter((_, at) => mode & (1 << (8 - row * 3 - at)));
        const said = can.length > 1 ? `${can.slice(0, -1).join(', ')} and ${can.at(-1)}` : can[0];
        return [who, said ? `Can ${said}` : 'No access'];
    });
}

const octalText = (mode: number) =>
    mode >> 9 ? mode.toString(8).padStart(4, '0') : mode.toString(8).padStart(3, '0');

function parseBig(text: string, base: number) {
    const t = text.replace(/[\s_]/g, '').toLowerCase();
    const neg = t.startsWith('-');
    const body = t.replace(/^-/, '').replace(/^0[xbo]/, '');
    const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, base);
    if (!body || [...body].some((c) => !digits.includes(c))) return undefined;
    const value = [...body].reduce((sum, c) => sum * BigInt(base) + BigInt(digits.indexOf(c)), 0n);
    return neg ? -value : value;
}
const group = (text: string, size: number) =>
    text.replace(new RegExp(`\\B(?=(.{${size}})+$)`, 'g'), ' ');

const cssSizes = (v: Values): Record<string, number> => {
    const root = n(v.rootFontSize);
    const vw = n(v.viewportWidth);
    const vh = n(v.viewportHeight);
    return {
        px: 1,
        pt: 4 / 3,
        cm: 96 / 2.54,
        mm: 96 / 25.4,
        in: 96,
        rem: root,
        em: root,
        vw: vw / 100,
        vh: vh / 100,
        vmin: Math.min(vw, vh) / 100,
        vmax: Math.max(vw, vh) / 100,
        '%': root / 100,
    };
};

export const DEV_CALCS: Record<string, (v: Values) => DevCalcResult> = {
    'subnet-calculator': (v) => {
        const c = cidr(s(v.cidr));
        if (!c)
            return { value: '—', detail: `“${s(v.cidr)}” isn’t an IPv4 CIDR like 192.168.10.0/24` };
        const mask = 2 ** 32 - block(c.prefix);
        return {
            value: `${dotted(c.network)}/${c.prefix}`,
            detail: `${hosts(c.prefix).toLocaleString('en-GB')} usable hosts · ${privacy(c.network)}`,
            rows: [
                ['Network', dotted(c.network)],
                ['Broadcast', dotted(c.broadcast)],
                ['Netmask', dotted(mask)],
                ['Wildcard', dotted(block(c.prefix) - 1)],
                ['First host', dotted(c.prefix >= 31 ? c.network : c.network + 1)],
                ['Last host', dotted(c.prefix >= 31 ? c.broadcast : c.broadcast - 1)],
                ['Addresses', block(c.prefix).toLocaleString('en-GB')],
            ],
        };
    },
    'ipv6-calculator': (v) => {
        const typedText = s(v.address);
        const [address = '', bits] = typedText.replace(/%[^/]*/, '').split('/');
        const ip = readIpv6(address);
        const prefix = bits === undefined ? 128 : /^\d{1,3}$/.test(bits) ? Number(bits) : NaN;
        if (ip === undefined)
            return {
                value: '—',
                detail: `“${typedText}” isn’t an IPv6 address like 2001:db8::1/64`,
            };
        if (!(prefix <= 128))
            return { value: '—', detail: 'The prefix must be between /0 and /128' };
        const size = 1n << BigInt(128 - prefix);
        const network = ip - (ip % size);
        const full = expandIpv6(ip);
        return {
            value: `${compressIpv6(ip)}${bits === undefined ? '' : `/${prefix}`}`,
            detail: ipv6Kind(ip),
            rows: [
                ['Expanded', full],
                ...(bits === undefined
                    ? []
                    : ([
                          ['Network', `${compressIpv6(network)}/${prefix}`],
                          ['First address', compressIpv6(network)],
                          ['Last address', compressIpv6(network + size - 1n)],
                          ['Addresses', size.toLocaleString('en-GB')],
                          [
                              '/64 networks',
                              prefix <= 64
                                  ? (1n << BigInt(64 - prefix)).toLocaleString('en-GB')
                                  : '',
                          ],
                      ] as [string, string][])),
                ['Integer', ip.toString()],
                ['Reverse DNS', `${[...full.replace(/:/g, '')].reverse().join('.')}.ip6.arpa`],
            ].filter(([, value]) => value) as [string, string][],
        };
    },
    'subnet-splitter': (v) => {
        const c = cidr(s(v.network));
        if (!c)
            return { value: '—', detail: `“${s(v.network)}” isn’t an IPv4 CIDR like 10.0.0.0/24` };
        const prefix = Math.round(n(v.prefix));
        if (!(prefix >= c.prefix && prefix <= 32))
            return { value: '—', detail: `The new prefix must be between /${c.prefix} and /32` };
        const count = 2 ** (prefix - c.prefix);
        const rows: [string, string][] = Array.from({ length: Math.min(count, 1024) }, (_, i) => {
            const start = c.network + i * block(prefix);
            const end = start + block(prefix) - 1;
            return [
                `${dotted(start)}/${prefix}`,
                prefix >= 31
                    ? `${dotted(start)} – ${dotted(end)}`
                    : `${dotted(start + 1)} – ${dotted(end - 1)}`,
            ];
        });
        if (count > 1024) rows.push([`${(count - 1024).toLocaleString('en-GB')} more`, '…']);
        return {
            value: `${count.toLocaleString('en-GB')} × /${prefix}`,
            detail: `${hosts(prefix).toLocaleString('en-GB')} usable hosts each, from ${dotted(c.network)}/${c.prefix}`,
            rows,
        };
    },
    'ip-range-to-cidr': (v) => {
        const ends = s(v.range).split(/\s*[-–]\s*|\s+/);
        const [a = '', b = a] = ends;
        const start = ends.length > 2 ? NaN : ipv4(a);
        const end = ipv4(b);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
            return { value: '—', detail: 'Enter an IPv4 range like 192.168.1.10 - 192.168.1.80' };
        const blocks = cover(start, end);
        return {
            value: `${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}`,
            detail: `${(end - start + 1).toLocaleString('en-GB')} addresses, ${dotted(start)} – ${dotted(end)}`,
            rows: blocks.map((b2) => {
                const [ip = '', p = '32'] = b2.split('/');
                return [b2, `${block(+p).toLocaleString('en-GB')} from ${ip}`];
            }),
        };
    },
    'ip-address-converter': (v) => {
        const text = s(v.address);
        const ip =
            /^\d+$/.test(text) && +text < 2 ** 32
                ? +text
                : /^0x[0-9a-f]{1,8}$/i.test(text)
                  ? parseInt(text, 16)
                  : ipv4(text);
        if (!Number.isFinite(ip))
            return { value: '—', detail: `“${text}” isn’t an IPv4 address, integer or hex` };
        const hex = ip.toString(16).padStart(8, '0');
        return {
            value: dotted(ip),
            detail: privacy(ip),
            rows: [
                ['Dotted decimal', dotted(ip)],
                ['Integer', String(ip)],
                ['Hex', `0x${hex.toUpperCase()}`],
                [
                    'Binary',
                    dotted(ip)
                        .split('.')
                        .map((p) => (+p).toString(2).padStart(8, '0'))
                        .join('.'),
                ],
                ['IPv6 mapped', `::ffff:${hex.slice(0, 4)}:${hex.slice(4)}`],
            ],
        };
    },
    'semver-calculator': (v) => {
        const version = semver(s(v.version));
        if (!version) return { value: '—', detail: `“${s(v.version)}” isn’t a version like 1.4.2` };
        const preid = s(v.preid).replace(/[^0-9A-Za-z-]/g, '');
        const range = s(v.range);
        const other = s(v.compare) ? semver(s(v.compare)) : undefined;
        if (s(v.compare) && !other)
            return { value: '—', detail: `“${s(v.compare)}” isn’t a version like 1.4.2` };
        const order = other ? compare(version, other) : 0;
        const against = other
            ? ` · ${order > 0 ? 'newer than' : order < 0 ? 'older than' : 'same as'} ${show(other)}`
            : '';
        const kinds = ['major', 'minor', 'patch', 'premajor', 'preminor', 'prepatch', 'prerelease'];
        return {
            value: show(bump(version, s(v.kind) || 'patch', preid)),
            detail: `${
                range
                    ? `${show(version)} ${satisfies(version, range) ? 'satisfies' : 'does not satisfy'} ${range}`
                    : `Next ${s(v.kind) || 'patch'} after ${show(version)}`
            }${against}`,
            rows: kinds
                .filter((kind) => kind !== (s(v.kind) || 'patch'))
                .map((kind) => [kind, show(bump(version, kind, preid))]),
        };
    },
    'chmod-calculator': (v) => {
        const { mode, from, problems } = chmodMode(v);
        const file = s(v.file) || 'file';
        return {
            value: `chmod ${octalText(mode)} ${file}`,
            detail: problems.length
                ? problems.join(' · ')
                : `${symbolicOf(mode)} · from ${from.toLowerCase()}${mode & 0o002 ? ' · anyone on this computer can change it' : ''}`,
            rows: permissionRows(mode),
        };
    },
    'number-base-converter': (v) => {
        const base = { binary: 2, octal: 8, decimal: 10, hex: 16 }[s(v.readAs)] ?? 10;
        const parsed = parseBig(s(v.value), base);
        if (parsed === undefined)
            return {
                value: '—',
                detail: `“${s(v.value)}” isn’t a ${s(v.readAs) || 'decimal'} number`,
            };
        const bits = Math.min(128, Math.max(1, Math.round(n(v.bits) || 32)));
        const span = 1n << BigInt(bits);
        const unsigned = ((parsed % span) + span) % span;
        const signed = v.signed === true;
        const value = signed && unsigned >= span / 2n ? unsigned - span : unsigned;
        const min = signed ? -(span / 2n) : 0n;
        const max = signed ? span / 2n - 1n : span - 1n;
        const fits = parsed >= min && parsed <= max;
        const also = Math.min(36, Math.max(2, Math.round(n(v.alsoBase) || 36)));
        return {
            value: value.toLocaleString('en-GB'),
            detail: `${bits}-bit ${signed ? 'signed' : 'unsigned'} · ${fits ? `fits (${min.toLocaleString('en-GB')} to ${max.toLocaleString('en-GB')})` : 'overflows, wrapped'}`,
            rows: [
                ['Binary', group(unsigned.toString(2).padStart(bits, '0'), 4)],
                ['Octal', unsigned.toString(8)],
                ['Hex', `0x${unsigned.toString(16).toUpperCase()}`],
                [`Base ${also}`, unsigned.toString(also)],
            ],
        };
    },
    'px-to-rem': (v) => {
        const root = n(v.rootFontSize);
        const vw = n(v.viewportWidth);
        const vh = n(v.viewportHeight);
        const PX = cssSizes(v);
        const px = n(v.value) * (PX[s(v.unit)] ?? 1);
        const inPx = s(v.unit) === 'px';
        return {
            value: inPx ? `${fmt(px / root, 4)}rem` : `${fmt(px, 4)}px`,
            detail: `Root ${fmt(root)}px · viewport ${fmt(vw)} × ${fmt(vh)}`,
            rows: Object.entries(PX)
                .filter(([unit]) => unit !== s(v.unit) && unit !== (inPx ? 'rem' : 'px'))
                .map(([unit, size]) => [unit, `${fmt(px / size, 4)}${unit}`]),
        };
    },
    'viewport-unit-calculator': (v) => {
        const sizes = cssSizes(v);
        const from = s(v.unit) || 'px';
        const px = n(v.value) * (sizes[from] ?? 1);
        const main = from === 'px' ? 'vw' : 'px';
        if (!(n(v.viewportWidth) > 0 && n(v.viewportHeight) > 0 && n(v.rootFontSize) > 0))
            return { value: '—', detail: 'The viewport and root font size must be above 0' };
        const written = (unit: string) => `${fmt(px / (sizes[unit] ?? 1), 4)}${unit}`;
        return {
            value: written(main),
            detail: `${fmt(n(v.value), 4)}${from} on a ${fmt(n(v.viewportWidth))} × ${fmt(n(v.viewportHeight))} px viewport`,
            rows: ['px', 'vw', 'vh', 'vmin', 'vmax', 'rem']
                .filter((unit) => unit !== from && unit !== main)
                .map((unit) => [unit, written(unit)]),
        };
    },
};

const get = (values: Values) => (id: string) => DEV_CALCS[id]?.(values);
console.assert(
    get({ cidr: '192.168.10.77/26' })('subnet-calculator')?.value === '192.168.10.64/26',
    'cidr network',
);
console.assert(
    get({ range: '10.0.0.1 - 10.0.0.6' })('ip-range-to-cidr')
        ?.rows?.map((r) => r[0])
        .join(' ') === '10.0.0.1/32 10.0.0.2/31 10.0.0.4/31 10.0.0.6/32',
    'range cover',
);
console.assert(
    get({ version: '1.4.2', kind: 'minor' })('semver-calculator')?.value === '1.5.0',
    'minor bump',
);
console.assert(
    get({ version: '1.4.2-beta.1', kind: 'prerelease', preid: 'beta' })('semver-calculator')
        ?.value === '1.4.2-beta.2',
    'prerelease bump',
);
console.assert(
    satisfies(semver('1.4.2') as Semver, '^1.2.0') &&
        !satisfies(semver('2.0.0') as Semver, '^1.2.0'),
    'caret range',
);
console.assert(
    satisfies(semver('0.2.5') as Semver, '~0.2.1') &&
        !satisfies(semver('0.3.0') as Semver, '~0.2.1'),
    'tilde range',
);
console.assert(
    !satisfies(semver('1.3.0-beta.1') as Semver, '^1.2.0') &&
        satisfies(semver('1.2.3-beta.2') as Semver, '^1.2.3-beta.1') &&
        satisfies(semver('1.2.5') as Semver, '<=1.2') &&
        !satisfies(semver('1.2.5') as Semver, '>1.2'),
    'pre-releases and partial versions follow npm',
);
console.assert(
    get({
        value: 50,
        unit: 'vmin',
        viewportWidth: 1440,
        viewportHeight: 900,
        rootFontSize: 16,
    })('viewport-unit-calculator')?.value === '450px',
    '50vmin of 1440 × 900 is 450px',
);
console.assert(chmodMode({ symbolic: 'rwsr-xr-x' }).mode === 0o4755, 'setuid symbolic');
console.assert(
    chmodMode({ symbolic: 'u=rwx,g=rx,o=rx' }).mode === 0o755 &&
        chmodMode({ symbolic: 'a=r,u=rw' }).mode === 0o644 &&
        chmodMode({ symbolic: 'ug=rws,o=' }).mode === 0o6660 &&
        chmodMode({ symbolic: 'u=rws,u=rwx' }).mode === 0o700 &&
        chmodMode({ symbolic: 'a=rwxt,o=rx' }).mode === 0o775,
    'chmod clauses',
);
console.assert(
    get({ value: 'ff', readAs: 'hex', bits: 8, signed: true })('number-base-converter')?.value ===
        '-1',
    'signed byte',
);
