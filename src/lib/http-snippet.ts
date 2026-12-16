export type HttpRequest = {
    method: string;
    url: string;
    headers: [string, string][];
    body: string;
};

export const SAMPLE_REQUEST: HttpRequest = {
    method: 'POST',
    url: 'https://api.example.com/v1/orders',
    headers: [
        ['Content-Type', 'application/json'],
        ['Authorization', 'Bearer $TOKEN'],
    ],
    body: '{"item":"A1","qty":2}',
};

export const LANGUAGE_NAMES: Record<string, string> = {
    curl: 'cURL',
    fetch: 'fetch',
    axios: 'Axios',
    python: 'Python',
    go: 'Go',
    httpie: 'HTTPie',
    powershell: 'PowerShell',
    node: 'Node.js',
    php: 'PHP',
    rust: 'Rust',
};

export function headerLines(source: string): [string, string][] {
    return source
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.includes(':'))
        .map((line) => {
            const at = line.indexOf(':');
            return [line.slice(0, at).trim(), line.slice(at + 1).trim()] as [string, string];
        })
        .filter(([name]) => name);
}

const quote = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const dq = (value: string) => JSON.stringify(value);
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name));

function jsBody(body: string) {
    try {
        JSON.parse(body);
        return `JSON.stringify(${body})`;
    } catch {
        return quote(body);
    }
}

export function snippet(language: string, request: HttpRequest, rustAsync = false): string[] {
    const { method, url, headers, body } = request;
    const hasBody = body.trim() !== '' && !['GET', 'HEAD'].includes(method);
    if (language === 'curl')
        return [
            `curl -X ${method} ${url}${headers.length || hasBody ? ' \\' : ''}`,
            ...headers.map(
                ([name, value], index) =>
                    `  -H ${quote(`${name}: ${value}`)}${index < headers.length - 1 || hasBody ? ' \\' : ''}`,
            ),
            ...(hasBody ? [`  --data ${quote(body)}`] : []),
        ];
    if (language === 'fetch' || language === 'node')
        return [
            ...(language === 'node' ? ["import { request } from 'undici';", ''] : []),
            language === 'node'
                ? `const res = await request(${quote(url)}, {`
                : `const res = await fetch(${quote(url)}, {`,
            `    method: ${quote(method)},`,
            ...(headers.length
                ? [
                      '    headers: {',
                      ...headers.map(([name, value]) => `        ${key(name)}: ${quote(value)},`),
                      '    },',
                  ]
                : []),
            ...(hasBody ? [`    body: ${jsBody(body)},`] : []),
            '});',
            language === 'node'
                ? 'const data = await res.body.json();'
                : 'const data = await res.json();',
        ];
    if (language === 'axios')
        return [
            "import axios from 'axios';",
            '',
            'const { data } = await axios({',
            `    method: ${quote(method.toLowerCase())},`,
            `    url: ${quote(url)},`,
            ...(headers.length
                ? [
                      '    headers: {',
                      ...headers.map(([name, value]) => `        ${key(name)}: ${quote(value)},`),
                      '    },',
                  ]
                : []),
            ...(hasBody ? [`    data: ${body.trim().startsWith('{') ? body : quote(body)},`] : []),
            '});',
        ];
    if (language === 'httpie')
        return [
            `http ${method} ${url}${headers.length || hasBody ? ' \\' : ''}`,
            ...headers.map(
                ([name, value], index) =>
                    `  ${name}:${dq(value)}${index < headers.length - 1 || hasBody ? ' \\' : ''}`,
            ),
            ...(hasBody ? [`  --raw ${quote(body)}`] : []),
        ];
    if (language === 'python')
        return [
            'import requests',
            '',
            `res = requests.request(${dq(method)}, ${dq(url)},`,
            ...(headers.length
                ? [
                      '    headers={',
                      ...headers.map(([name, value]) => `        ${dq(name)}: ${dq(value)},`),
                      '    },',
                  ]
                : []),
            ...(hasBody ? [`    data=${dq(body)},`] : []),
            ')',
            'data = res.json()',
        ];
    if (language === 'go')
        return [
            hasBody ? `body := strings.NewReader(${dq(body)})` : 'var body io.Reader = nil',
            `req, _ := http.NewRequest(${dq(method)}, ${dq(url)}, body)`,
            ...headers.map(([name, value]) => `req.Header.Set(${dq(name)}, ${dq(value)})`),
            'res, err := http.DefaultClient.Do(req)',
        ];
    if (language === 'powershell')
        return [
            `Invoke-RestMethod -Method ${method} -Uri ${quote(url)}${headers.length || hasBody ? ' `' : ''}`,
            ...(headers.length
                ? [
                      `  -Headers @{ ${headers.map(([name, value]) => `${quote(name)} = ${quote(value)}`).join('; ')} }${hasBody ? ' `' : ''}`,
                  ]
                : []),
            ...(hasBody ? [`  -Body ${quote(body)}`] : []),
        ];
    if (language === 'php')
        return [
            `$ch = curl_init(${quote(url)});`,
            `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${quote(method)});`,
            ...(headers.length
                ? [
                      `curl_setopt($ch, CURLOPT_HTTPHEADER, [${headers.map(([name, value]) => quote(`${name}: ${value}`)).join(', ')}]);`,
                  ]
                : []),
            ...(hasBody ? [`curl_setopt($ch, CURLOPT_POSTFIELDS, ${quote(body)});`] : []),
            'curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);',
            '$data = json_decode(curl_exec($ch), true);',
        ];
    const client = rustAsync ? 'reqwest::Client::new()' : 'reqwest::blocking::Client::new()';
    return [
        `let res = ${client}`,
        `    .request(reqwest::Method::${method}, ${dq(url)})`,
        ...headers.map(([name, value]) => `    .header(${dq(name)}, ${dq(value)})`),
        ...(hasBody ? [`    .body(${dq(body)})`] : []),
        rustAsync ? '    .send()\n    .await?;' : '    .send()?;',
    ].flatMap((line) => line.split('\n'));
}

console.assert(
    snippet('curl', SAMPLE_REQUEST)[0] === 'curl -X POST https://api.example.com/v1/orders \\',
    'curl line',
);
console.assert(
    snippet('rust', SAMPLE_REQUEST, true).at(-1) === '    .await?;',
    'async rust awaits',
);
console.assert(headerLines('A: 1\nbad\nB:2').length === 2, 'header lines');
