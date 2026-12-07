import { toCode, toCurl, type CurlRequest } from '@/features/network/curl';
import { expandIp, formatIp, parseIp, parseSubnet, type IpFamily } from '@/features/network/ip';

export function readHttpUrl(value: string) {
    let url: URL;
    try {
        url = new URL(value.trim());
    } catch {
        throw new Error('Enter a complete URL including https:// or http://.');
    }
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use an HTTP or HTTPS URL.');
    if (url.username || url.password) throw new Error('Remove credentials embedded in the URL.');
    return url;
}

function url(value: string) {
    try {
        return new URL(value.trim());
    } catch {
        throw new Error('Enter a complete URL including its scheme.');
    }
}

export function urlParts(value: string) {
    const parsed = url(value);
    if (parsed.username || parsed.password)
        throw new Error('Remove credentials embedded in the URL.');
    return {
        protocol: parsed.protocol,
        origin: parsed.origin,
        host: parsed.host,
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname,
        query: parsed.search,
        fragment: parsed.hash,
        parameters: [...parsed.searchParams].map(([name, value]) => ({ name, value })),
    };
}

export function stripUtm(value: string) {
    const parsed = readHttpUrl(value);
    if (![...parsed.searchParams.keys()].some((name) => /^utm_/i.test(name))) return parsed.href;
    // Preserve formatting and encoding of surviving parameters, including signatures.
    const encoded = parsed.search
        .slice(1)
        .split('&')
        .filter((part) => !/^utm_/i.test(new URLSearchParams(part).keys().next().value ?? ''));
    parsed.search = encoded.length ? '?' + encoded.join('&') : '';
    return parsed.href;
}

export function parseQuery(input: string) {
    const value = input.trim();
    const parameters = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
        ? url(value).searchParams
        : new URLSearchParams(value.split('#', 1)[0]);
    return [...parameters].map(([name, value]) => ({ name, value }));
}

export function buildQuery(input: string) {
    const query = new URLSearchParams();
    for (const line of input.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const separator = line.indexOf('=');
        if (separator < 0) throw new Error('Enter each parameter on its own line as name=value.');
        query.append(line.slice(0, separator).trim(), line.slice(separator + 1));
    }
    return query.size ? '?' + query.toString() : '';
}

export function requestSnippet(
    input: string,
    method: string,
    rawHeaders: string,
    body: string,
    target: 'generate' | 'fetch' | 'axios' | 'httpie',
) {
    const address = readHttpUrl(input);
    address.hash = '';
    const headers: [string, string][] = rawHeaders
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map((line) => {
            const separator = line.indexOf(':');
            const name = line.slice(0, separator).trim();
            const value = line.slice(separator + 1).trim();
            if (separator < 1 || !/^[!#$%&'*+.^_\x60|~\w-]+$/.test(name) || /[\0\r\n]/.test(value))
                throw new Error('Enter one valid header per line as Name: value.');
            return [name, value];
        });
    if (body && (method === 'GET' || method === 'HEAD') && target === 'fetch')
        throw new Error('Browser fetch does not support a body on GET or HEAD requests.');
    const request: CurlRequest = {
        method,
        url: address.href,
        headers,
        body: body || null,
        form: [],
        notes: [],
    };
    return target === 'generate' ? toCurl(request) : toCode(request, target);
}

const formatBlock = (family: IpFamily, value: bigint, prefix: number) =>
    formatIp({ family, value }) + '/' + prefix;

export function splitSubnet(input: string, prefix: number) {
    const subnet = parseSubnet(input);
    if ('error' in subnet) throw new Error(subnet.error);
    const bits = subnet.family === 4 ? 32 : 128;
    if (prefix < subnet.prefix || prefix > bits)
        throw new Error('Choose a prefix from /' + subnet.prefix + ' through /' + bits + '.');
    const count = 2 ** (prefix - subnet.prefix);
    if (count > 4096) throw new Error('Choose a prefix that produces at most 4,096 subnets.');
    const step = 1n << BigInt(bits - prefix);
    return Array.from({ length: count }, (_, index) =>
        formatBlock(subnet.family, subnet.network.value + BigInt(index) * step, prefix),
    ).join('\n');
}

export function rangeToCidr(input: string) {
    const endpoints = input
        .trim()
        .split(/(?:\s+|\s*,\s*|\s*–\s*|\s*-\s*)/)
        .filter(Boolean);
    const first = parseIp(endpoints[0] ?? '');
    const last = parseIp(endpoints[1] ?? '');
    if (
        endpoints.length !== 2 ||
        !first ||
        !last ||
        first.family !== last.family ||
        first.value > last.value
    )
        throw new Error('Enter a start and end address of the same family, in ascending order.');
    const bits = first.family === 4 ? 32 : 128;
    const ranges: string[] = [];
    for (let start = first.value; start <= last.value;) {
        let block = 1n;
        let prefix = bits;
        while (prefix > 0 && start % (block * 2n) === 0n && start + block * 2n - 1n <= last.value) {
            block *= 2n;
            prefix--;
        }
        ranges.push(formatBlock(first.family, start, prefix));
        start += block;
    }
    return ranges.join('\n');
}

export function convertIp(input: string) {
    const source = input.trim();
    const address = parseIp(source);
    if (address?.family === 6 && address.value >> 32n !== 0xffffn)
        throw new Error('Enter an IPv4 address or an IPv4-mapped IPv6 address.');
    const explicit = /^(?:\d{1,10}|0[xX][a-fA-F\d]{1,8}|0[bB][01]{1,32})$/.test(source);
    const octets = /^(?:[01]{8}\s+){3}[01]{8}$/.test(source) ? source.replace(/\s+/g, '') : '';
    const binary = octets || (/^[01]{32}$/.test(source) ? source : '');
    const value = address
        ? address.value & 0xffffffffn
        : binary
          ? BigInt('0b' + binary)
          : explicit
            ? BigInt(source)
            : -1n;
    if (value < 0n || value > 0xffffffffn)
        throw new Error(
            'Enter a valid 32-bit IPv4 address in decimal, binary, hexadecimal or dotted notation.',
        );
    const dotted = formatIp({ family: 4, value });
    const mapped = { family: 6 as const, value: 0xffff00000000n | value };
    return {
        address: dotted,
        integer: value.toString(),
        hex: '0x' + value.toString(16).padStart(8, '0'),
        binary: value.toString(2).padStart(32, '0'),
        mapped: '::ffff:' + dotted,
        expanded: expandIp(mapped),
    };
}
