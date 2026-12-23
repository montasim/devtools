export type CurlRequest = {
    method: string;
    url: string;
    headers: [string, string][];
    body: string;
    basic: string;
};

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t' };

export function shellWords(source: string) {
    const words: string[] = [];
    let word: string | undefined;
    const text = source.replace(/\\\r?\n|\^\r?\n/g, ' ');
    for (let at = 0; at < text.length; at += 1) {
        const char = text[at] ?? '';
        const ansi = char === '$' && text[at + 1] === "'";
        if (/\s/.test(char)) {
            if (word !== undefined) words.push(word);
            word = undefined;
        } else if (char === "'" || ansi) {
            word ??= '';
            if (ansi) at += 1;
            for (at += 1; at < text.length && text[at] !== "'"; at += 1) {
                if (ansi && text[at] === '\\') {
                    at += 1;
                    word += ESCAPES[text[at] ?? ''] ?? text[at] ?? '';
                } else word += text[at] ?? '';
            }
        } else if (char === '"') {
            word ??= '';
            for (at += 1; at < text.length && text[at] !== '"'; at += 1) {
                if (text[at] === '\\' && /["\\$`]/.test(text[at + 1] ?? '')) at += 1;
                word += text[at] ?? '';
            }
        } else if (char === '\\') {
            at += 1;
            word = (word ?? '') + (text[at] ?? '');
        } else word = (word ?? '') + char;
    }
    if (word !== undefined) words.push(word);
    return words;
}

const SHORT_VALUES = 'XHdubAeFmTxoU';
const LONG_VALUES =
    /^--(?:request|header|data(?:-raw|-binary|-ascii|-urlencode)?|json|user|cookie|user-agent|referer|url|max-time|connect-timeout|output|proxy|form|cacert|cert|key)$/;

export function parseCurl(source: string): CurlRequest | undefined {
    if (!/^\s*curl\s/i.test(source)) return undefined;
    const words = shellWords(source).slice(1);
    const result: CurlRequest = { method: '', url: '', headers: [], body: '', basic: '' };
    const data: string[] = [];
    let asQuery = false;
    for (let at = 0; at < words.length; at += 1) {
        let flag = words[at] ?? '';
        if (!flag.startsWith('-')) {
            result.url ||= flag;
            continue;
        }
        if (/^-[A-Za-z]{2}/.test(flag) && !SHORT_VALUES.includes(flag[1] ?? '')) {
            words.splice(at, 1, flag.slice(0, 2), `-${flag.slice(2)}`);
            flag = flag.slice(0, 2);
        }
        let value = '';
        if (/^--[\w-]+=/.test(flag)) {
            value = flag.slice(flag.indexOf('=') + 1);
            flag = flag.slice(0, flag.indexOf('='));
        } else if (/^-[A-Za-z]./.test(flag) && SHORT_VALUES.includes(flag[1] ?? '')) {
            value = flag.slice(2);
            flag = flag.slice(0, 2);
        } else if (
            LONG_VALUES.test(flag) ||
            (flag.length === 2 && SHORT_VALUES.includes(flag[1] ?? ''))
        ) {
            at += 1;
            value = words[at] ?? '';
        }
        const header = (name: string, content: string) => result.headers.push([name, content]);
        if (flag === '-X' || flag === '--request') result.method = value.toUpperCase();
        else if (flag === '-H' || flag === '--header') {
            const colon = value.indexOf(':');
            if (colon > 0) header(value.slice(0, colon).trim(), value.slice(colon + 1).trim());
        } else if (flag === '-d' || flag.startsWith('--data')) data.push(value);
        else if (flag === '--json') {
            data.push(value);
            header('Content-Type', 'application/json');
        } else if (flag === '-u' || flag === '--user') result.basic = value;
        else if (flag === '-b' || flag === '--cookie') header('Cookie', value);
        else if (flag === '-A' || flag === '--user-agent') header('User-Agent', value);
        else if (flag === '-e' || flag === '--referer') header('Referer', value);
        else if (flag === '--url') result.url = value;
        else if (flag === '-G' || flag === '--get') asQuery = true;
        else if (flag === '-I' || flag === '--head') result.method ||= 'HEAD';
    }
    result.body = data.join('&');
    if (asQuery && result.body) {
        result.url += `${result.url.includes('?') ? '&' : '?'}${result.body}`;
        result.body = '';
    }
    result.method ||= result.body ? 'POST' : 'GET';
    return result.url ? result : undefined;
}

const probe = parseCurl(
    `curl -X POST 'https://a.dev/x?y=1' \\\n -H 'Accept: a/b' -H "X-Q: say \\"hi\\"" -uada:pw --data-raw '{"a": "it'\\''s"}' --compressed`,
);
console.assert(
    probe?.method === 'POST' &&
        probe.url === 'https://a.dev/x?y=1' &&
        probe.headers[1]?.[1] === 'say "hi"' &&
        probe.basic === 'ada:pw' &&
        probe.body === `{"a": "it's"}`,
    'a cURL command is read with its quoting',
);
console.assert(
    parseCurl('curl -sG https://a.dev -d a=1 -d b=2')?.url === 'https://a.dev?a=1&b=2' &&
        parseCurl('https://a.dev') === undefined,
    'curl -G puts the data in the address',
);
