import { readCurl } from '@/tools/dev/request';

export type CurlRequest = {
    method: string;
    url: string;
    headers: [string, string][];
    body: string;
    basic: string;
};

const FORM_TYPE = 'application/x-www-form-urlencoded';

const passwordOf = (code: string) => {
    try {
        return new TextDecoder().decode(Uint8Array.from(atob(code), (char) => char.charCodeAt(0)));
    } catch {
        return '';
    }
};

function firstOf(source: string) {
    try {
        return readCurl(source)[0];
    } catch {
        return undefined;
    }
}

export function parseCurl(source: string): CurlRequest | undefined {
    if (!/^\s*(?:\$\s+)?curl(?:\.exe)?\s/i.test(source)) return undefined;
    const request = firstOf(source);
    if (!request) return undefined;
    const signIn = request.headers.find(([name]) => /^authorization$/i.test(name))?.[1] ?? '';
    const basic = passwordOf(/^basic\s+(\S+)$/i.exec(signIn)?.[1] ?? '');
    const address = request.url.replace(/^http:\/\//, '');
    return {
        method: request.method,
        url: source.includes('http://') ? request.url : address,
        headers: request.headers.filter(
            ([name, value]) =>
                !(basic && /^authorization$/i.test(name)) &&
                !(
                    value === FORM_TYPE &&
                    !source.includes(FORM_TYPE) &&
                    /^[^\s=&]+=\S*$/.test(request.body)
                ),
        ),
        body: request.form
            ? request.form
                  .map(({ name, value, file }) => `${name}=${file ? `@${file}` : value}`)
                  .join('\n')
            : request.body,
        basic,
    };
}

console.assert(
    parseCurl(`curl a.dev -d '{"a":1}'`)?.headers.length === 1 &&
        parseCurl('curl a.dev -d a=1')?.headers.length === 0 &&
        parseCurl('curl https://ada:pw@a.dev')?.basic === 'ada:pw',
    'text that is not form lines keeps its type, and a sign-in leaves the address',
);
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
console.assert(
    parseCurl('curl --retry 3 --oauth2-bearer T a.dev')?.url === 'a.dev',
    'option values are not the address',
);
