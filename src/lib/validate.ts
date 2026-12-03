/*
 * Input checks for action buttons: each returns '' when the input is usable, otherwise what is
 * wrong with it (shown as the disabled button's tooltip or next to the field).
 */

/** A web address with one of the given schemes and a real host (example.com, localhost, an IP). */
export function urlError(text: string, schemes: readonly string[] = ['http', 'https']): string {
    const raw = text.trim();
    const example = `${schemes[schemes.length - 1]}://example.com`;
    if (!raw) return `Type an address, like ${example}`;
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return `Not a full address: start with ${schemes.map((s) => `${s}://`).join(' or ')}`;
    }
    if (!schemes.includes(url.protocol.slice(0, -1)))
        return `Use a ${schemes.map((s) => `${s}://`).join(' or ')} address`;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (!host.includes('.') && !host.includes(':') && host !== 'localhost')
        return `That address has no domain, like ${example}`;
    return '';
}

/** A STUN or TURN server address: stun:host[:port] / turn(s):host[:port][?transport=udp|tcp]. */
export function iceError(text: string, kind: 'stun' | 'turn'): string {
    const raw = text.trim();
    const example = kind === 'stun' ? 'stun:stun.example.com:3478' : 'turn:turn.example.com:3478';
    if (!raw) return `Type an address, like ${example}`;
    const ok = new RegExp(
        `^${kind}s?:(\\[[0-9a-f:.]+\\]|[a-z0-9.-]+)(:\\d{1,5})?(\\?transport=(udp|tcp))?$`,
        'i',
    ).test(raw);
    return ok ? '' : `Not a ${kind}: address, like ${example}`;
}

/** A domain name or an IP address (a pasted link is fine: its host is used). */
export function hostError(text: string): string {
    const name = text
        .trim()
        .replace(/^https?:\/\//, '')
        .replace(/[/?#].*$/, '');
    if (!name) return 'Type a domain, like example.com';
    const ipv4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
    const ipv6 = /^[0-9a-f:]+$/i;
    const domain =
        /^(?=.{1,253}\.?$)([\p{L}\p{N}_]([\p{L}\p{N}_-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}]{2,63}\.?$/u;
    if (ipv4.test(name) || (name.includes(':') && ipv6.test(name)) || domain.test(name)) return '';
    return 'Not a domain or IP address, like example.com';
}

/** An email address: something@domain.tld. */
export function emailError(text: string): string {
    const raw = text.trim();
    if (!raw) return 'Type an email address';
    return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(raw)
        ? ''
        : 'Not an email address, like you@example.com';
}

/** A DevTools API key: dtk_ and 32 url-safe characters (server/api-keys.server.ts). */
export function apiKeyError(text: string): string {
    const raw = text.trim();
    if (!raw) return 'Paste your API key';
    return /^dtk_[A-Za-z0-9_-]{32}$/.test(raw) ? '' : 'Not a DevTools key: it starts with dtk_';
}
