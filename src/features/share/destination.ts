/**
 * What a short link may point to: a plain web address. Only http(s), no user:password@ part, at
 * most 2 KB — so a short link can't hide a `javascript:` or `data:` URL, or a credential, behind it.
 * Shared by the URL shortener page (to explain what's wrong) and the server (to refuse it).
 */
/** What a share code looks like (/<code>): 8 of a–z and 2–9. */
export const SHARE_CODE = /^[a-z2-9]{8}$/;

export const MAX_DESTINATION = 2048;

export function safeDestination(input: string): { url: string } | { error: string } {
    const raw = input.trim();
    if (!raw) return { error: 'Paste a link to shorten.' };
    // "example.com/page" is meant as a web address: assume https
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    let url: URL;
    try {
        url = new URL(withScheme);
    } catch {
        return { error: 'That isn’t a web address. Try something like https://example.com/page.' };
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
        return { error: 'Only http and https links can be shortened.' };
    if (url.username || url.password)
        return { error: 'Remove the user name or password from the link first.' };
    if (!url.hostname.includes('.') && url.hostname !== 'localhost')
        return { error: 'That address has no domain, like example.com.' };
    if (url.href.length > MAX_DESTINATION)
        return { error: 'That link is too long to shorten (over 2,000 characters).' };
    return { url: url.href };
}

/** How long a short link can work for (the URL shortener page and its API). */
export const SHORT_EXPIRES = [
    { value: '1d', label: '1 day' },
    { value: '7d', label: '7 days' },
    { value: '30d', label: '30 days' },
    { value: 'never', label: 'Never' },
] as const;
