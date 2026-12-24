export const SHORT_TASK = 'url-shorten';
export const SHORT_DAYS = 7;

const MAX_LENGTH = 2048;

export function destinationOf(raw: string): { url: string } | { problem: string } {
    const text = raw.trim();
    if (!text) return { problem: 'Paste a long link first.' };
    let url: URL;
    try {
        url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    } catch {
        return { problem: 'That isn’t a web address. Check it and try again.' };
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
        return { problem: 'Only http and https links can be shortened.' };
    if (url.username || url.password)
        return { problem: 'Take the user name and password out of the link first.' };
    if (!url.hostname.includes('.'))
        return { problem: 'That address has no domain, like example.com.' };
    if (url.href.length > MAX_LENGTH)
        return { problem: 'That link is over 2,000 characters, too long to shorten.' };
    return { url: url.href };
}

export function sparkPoints(days: number[]) {
    const most = Math.max(1, ...days);
    const step = 160 / Math.max(1, days.length - 1);
    return days
        .map((count, at) => `${Math.round(at * step)},${Math.round(34 - (30 * count) / most)}`)
        .join(' ');
}

export function timeLeft(expiresAt: string | null, now = Date.now()) {
    if (!expiresAt) return 'Always';
    const hours = Math.ceil((Date.parse(expiresAt) - now) / 3_600_000);
    if (hours <= 0) return 'Ended';
    const [count, unit] = hours > 48 ? [Math.round(hours / 24), 'day'] : [hours, 'hour'];
    return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

const refuses = (text: string) => 'problem' in destinationOf(text);

console.assert(
    ['javascript:alert(1)', 'data:text/html,x', 'https://a:b@x.test', 'localhost', 'a b'].every(
        refuses,
    ) && !refuses('example.com/page'),
    'a short link only leads to a plain web address',
);
console.assert(sparkPoints([0, 2]) === '0,34 160,4', 'the busiest day reaches the top');
console.assert(
    timeLeft(new Date(30 * 86_400_000).toISOString(), 0) === '30 days' &&
        timeLeft(null) === 'Always',
    'time left is told in days',
);
