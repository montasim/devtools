export type FormPart = {
    name: string;
    value: string;
    file?: string;
    type?: string;
};

export type HttpRequest = {
    method: string;
    url: string;
    headers: [string, string][];
    body: string;
    form?: FormPart[];
};

export const SHELLS = ['bash', 'PowerShell', 'cmd'] as const;

export type SnippetOptions = {
    rustAsync?: boolean;
    shell?: (typeof SHELLS)[number];
    redirects?: boolean;
    limit?: number;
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

const quote = (value: string) =>
    `'${JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
const shell = (value: string) =>
    /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, "'\\''")}'`;
const shellQuoted = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
const powershell = (value: string) => `'${value.replace(/['‘’‚‛]/g, (mark) => mark + mark)}'`;
const php = (value: string) => `'${value.replace(/[\\']/g, (mark) => `\\${mark}`)}'`;
const rust = (value: string) =>
    JSON.stringify(value).replace(/\\(\\|b|f|u([0-9a-f]{4}))/g, (whole, kind: string, code) =>
        kind === 'b' ? '\\u{8}' : kind === 'f' ? '\\u{c}' : code ? `\\u{${code}}` : whole,
    );
const dq = (value: string) => JSON.stringify(value);
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name));

const inQuotes = (value: string) => value.replace(/(\\*)"/g, '$1$1\\"');
const closed = (value: string) => value.replace(/(\\+)$/, '$1$1');
function nativeArgument(value: string) {
    if (!/\s/.test(value)) return powershell(inQuotes(value));
    const wrapped = value.split('"').some((part, index) => index % 2 === 0 && /\s/.test(part));
    const inside = closed(inQuotes(value));
    return powershell(wrapped ? inside : inside.replace('\\"', '""'));
}
const cmdQuoted = (value: string) =>
    /["%\r\n]/.test(value)
        ? `"${closed(inQuotes(value))}"`
              .replace(/[()%!^"<>&|]/g, '^$&')
              .replace(/\r\n|\r|\n/g, '^\n\n')
        : `"${closed(value)}"`;

const SHELL_WORDS = {
    bash: { program: 'curl', address: shell, quoted: shellQuoted, more: '\\' },
    PowerShell: { program: 'curl.exe', address: nativeArgument, quoted: nativeArgument, more: '`' },
    cmd: { program: 'curl', address: cmdQuoted, quoted: cmdQuoted, more: '^' },
};

const headerText = ([name, value]: [string, string]) => (value ? `${name}: ${value}` : `${name};`);

function curlLines({ method, url, headers, body }: HttpRequest, options: SnippetOptions) {
    const { program, address, quoted, more } = SHELL_WORDS[options.shell ?? 'bash'];
    const start = [
        program,
        ...(options.redirects ? ['-L'] : []),
        ...(options.limit ? [`--max-time ${options.limit}`] : []),
        ...(/[[\]{}]/.test(url) ? ['-g'] : []),
        method === 'HEAD' ? '-I' : `-X ${method}`,
        address(url),
    ].join(' ');
    const values = headers.map((header) => ['-H', headerText(header)] as const);
    const sent = body ? [[body.startsWith('@') ? '--data-raw' : '--data', body] as const] : [];
    const all = [...values, ...sent];
    const marks = [url, ...all.map(([, value]) => value)].some((value) => value.includes('"'));
    return [
        ...(options.shell === 'PowerShell' && marks
            ? ["$PSNativeCommandArgumentPassing = 'Legacy'"]
            : []),
        ...[start, ...all.map(([flag, value]) => `  ${flag} ${quoted(value)}`)]
            .join(` ${more}\n`)
            .split('\n'),
    ];
}

function isExactJson(body: string) {
    try {
        JSON.parse(body);
    } catch {
        return false;
    }
    const numbers = body.replace(/"(?:\\.|[^"\\])*"/g, '""').match(/-?\d+(?![\d.eE])/g) ?? [];
    return numbers.every((number) => Number.isSafeInteger(Number(number)));
}

const jsBody = (body: string) => (isExactJson(body) ? `JSON.stringify(${body})` : quote(body));

const sendsJson = ({ headers }: HttpRequest) =>
    headers.some(([name, value]) => /^content-type$/i.test(name) && /\bjson\b/i.test(value));

const axiosBody = (request: HttpRequest) =>
    isExactJson(request.body) && sendsJson(request) ? request.body : quote(request.body);

function isJson(body: string) {
    try {
        JSON.parse(body);
        return true;
    } catch {
        return false;
    }
}

const sentName = ({ file = '', value }: FormPart) => value || (file.split(/[/\\]/).at(-1) ?? file);

function jsForm(language: string, form: FormPart[], nth: string) {
    const files = form.filter((part) => part.file !== undefined);
    const inputOf = (part: FormPart) => {
        const at = files.indexOf(part);
        return `fileInput${nth}${at ? `_${at + 1}` : ''}`;
    };
    const valueOf = (part: FormPart) => {
        const type = part.type ? `, { type: ${quote(part.type)} }` : '';
        if (part.file === undefined)
            return part.type ? `new Blob([${quote(part.value)}]${type})` : quote(part.value);
        return language === 'fetch'
            ? `${inputOf(part)}.files[0]`
            : `new Blob([await readFile(${quote(part.file)})]${type})`;
    };
    return [
        ...(language === 'fetch'
            ? files.map(
                  (part, at) =>
                      `const ${inputOf(part)} = document.${at ? `querySelectorAll('input[type="file"]')[${at}]` : `querySelector('input[type="file"]')`}; // ${sentName(part).replace(/\s+/g, ' ')}`,
              )
            : []),
        `const form${nth} = new FormData();`,
        ...form.map(
            (part) =>
                `form${nth}.append(${quote(part.name)}, ${valueOf(part)}${part.file === undefined ? '' : `, ${quote(sentName(part))}`});`,
        ),
    ];
}

function goForm(form: FormPart[], nth: string) {
    const inside = (value: string) => value.replace(/[\\"]/g, '\\$&');
    return [
        `var body${nth} bytes.Buffer`,
        `form${nth} := multipart.NewWriter(&body${nth})`,
        ...form.flatMap((part, index) => {
            const id = `${nth}${index ? `_${index + 1}` : ''}`;
            const isFile = part.file !== undefined;
            const kept = `form-data; name="${inside(part.name)}"${isFile ? `; filename="${inside(sentName(part))}"` : ''}`;
            const made = part.type
                ? `part${id}, _ := form${nth}.CreatePart(textproto.MIMEHeader{"Content-Disposition": {${dq(kept)}}, "Content-Type": {${dq(part.type)}}})`
                : `part${id}, _ := form${nth}.CreateFormFile(${dq(part.name)}, ${dq(sentName(part))})`;
            if (isFile)
                return [
                    `file${id}, _ := os.Open(${dq(part.file ?? '')})`,
                    made,
                    `io.Copy(part${id}, file${id})`,
                ];
            return part.type
                ? [made, `io.WriteString(part${id}, ${dq(part.value)})`]
                : [`form${nth}.WriteField(${dq(part.name)}, ${dq(part.value)})`];
        }),
        `form${nth}.Close()`,
    ];
}

const pythonForm = (form: FormPart[]) => [
    '    files=[',
    ...form.map((part) => {
        const held =
            part.file === undefined
                ? `None, ${dq(part.value)}`
                : `${dq(sentName(part))}, open(${dq(part.file)}, "rb")`;
        return `        (${dq(part.name)}, (${held}${part.type ? `, ${dq(part.type)}` : ''})),`;
    }),
    '    ],',
];

function powershellForm(form: FormPart[]) {
    const fields = new Map<string, string[]>();
    for (const part of form)
        fields.set(part.name, [
            ...(fields.get(part.name) ?? []),
            part.file === undefined
                ? powershell(part.value)
                : `(Get-Item -LiteralPath ${powershell(part.file)})`,
        ]);
    const pairs = [...fields].map(
        ([name, values]) =>
            `${powershell(name)} = ${values.length > 1 ? `@(${values.join(', ')})` : values[0]}`,
    );
    return `  -Form @{ ${pairs.join('; ')} }`;
}

function phpPart(part: FormPart) {
    const value =
        part.file === undefined
            ? php(part.value)
            : `new CURLFile(${php(part.file)}, ${part.type ? php(part.type) : 'null'}, ${php(sentName(part))})`;
    return `${php(part.name)} => ${value}`;
}

const httpieText = (value: string) => value.replace(/^[=@]/, '\\$&');

function httpiePart(part: FormPart) {
    const name = part.name.replace(/[\\:=@;]/g, '\\$&');
    return shellQuoted(
        part.file === undefined
            ? `${name}=${httpieText(part.value)}`
            : `${name}@${part.file}${part.type ? `;type=${part.type}` : ''}`,
    );
}

function rustPart(part: FormPart, client: string) {
    const made =
        part.file === undefined
            ? `text(${rust(part.value)})`
            : `bytes(std::fs::read(${rust(part.file)})?).file_name(${rust(sentName(part))})`;
    return `    .part(${rust(part.name)}, ${client}::multipart::Part::${made}${part.type ? `.mime_str(${rust(part.type)})?` : ''})`;
}

const KNOWN_METHODS = 'GET POST PUT PATCH DELETE HEAD OPTIONS TRACE'.split(' ');

const isBodiless = (method: string) => ['GET', 'HEAD'].includes(method);

export const losesBody = (language: string, { method, body }: HttpRequest) =>
    language === 'fetch' && isBodiless(method) && Boolean(body.trim());

export function codeNotes(language: string, request: HttpRequest) {
    const { method, body, form = [] } = request;
    const names = form.map((part) => part.name);
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    const isFile = (part: FormPart) => part.file !== undefined;
    const typed = form.filter((part) => part.type);
    const loses = (...languages: string[]) => languages.includes(language);
    return [
        loses('php') && twice !== undefined ? `PHP sends only the last “${twice}”` : '',
        losesBody(language, request) ? `fetch can’t send a body with ${method}, left out` : '',
        loses('powershell') &&
        (form.length || (body.trim() && isBodiless(method)) || !KNOWN_METHODS.includes(method))
            ? 'Needs PowerShell 7'
            : '',
        loses('php', 'powershell', 'httpie') && typed.some((part) => !isFile(part))
            ? 'Text fields are sent without their type'
            : '',
        loses('powershell') && typed.some(isFile) ? 'Files are sent without their type' : '',
        loses('powershell', 'httpie') && form.some((part) => isFile(part) && part.value)
            ? 'Files keep their own names'
            : '',
    ].filter(Boolean);
}

function importsOf(language: string, requests: HttpRequest[]) {
    const parts = requests.flatMap((request) => request.form ?? []);
    const reader = parts.some((part) => part.file !== undefined)
        ? ["import { readFile } from 'node:fs/promises';"]
        : [];
    if (language === 'node')
        return [...reader, `import { ${parts.length ? 'FormData, ' : ''}request } from 'undici';`];
    if (language === 'axios') return [...reader, "import axios from 'axios';"];
    return language === 'python' ? ['import requests'] : [];
}

const jsHeaders = (headers: [string, string][]) =>
    headers.length
        ? [
              '    headers: {',
              ...headers.map(([name, value]) => `        ${key(name)}: ${quote(value)},`),
              '    },',
          ]
        : [];

function codeLines(
    language: string,
    request: HttpRequest,
    options: SnippetOptions,
    nth = '',
): string[] {
    const { method, url, headers, form } = request;
    const body = form || losesBody(language, request) || !request.body.trim() ? '' : request.body;
    const head = method === 'HEAD';
    if (language === 'curl') return curlLines({ ...request, body }, options);
    if (language === 'fetch' || language === 'node')
        return [
            ...(form ? jsForm(language, form, nth) : []),
            `const res${nth} = await ${language === 'node' ? 'request' : 'fetch'}(${quote(url)}, {`,
            `    method: ${quote(method)},`,
            ...jsHeaders(headers),
            ...(form ? [`    body: form${nth},`] : body ? [`    body: ${jsBody(body)},`] : []),
            '});',
            ...(language === 'node'
                ? [
                      head
                          ? `const headers${nth} = res${nth}.headers;`
                          : `const data${nth} = await res${nth}.body.json();`,
                  ]
                : [
                      `if (!res${nth}.ok) throw new Error('HTTP ' + res${nth}.status);`,
                      head
                          ? `const headers${nth} = Object.fromEntries(res${nth}.headers);`
                          : `const data${nth} = await res${nth}.json();`,
                  ]),
        ];
    if (language === 'axios')
        return [
            ...(form ? jsForm(language, form, nth) : []),
            `const { ${head ? 'headers' : 'data'}${nth ? `: ${head ? 'headers' : 'data'}${nth}` : ''} } = await axios({`,
            `    method: ${quote(method.toLowerCase())},`,
            `    url: ${quote(url)},`,
            ...jsHeaders(headers),
            ...(form
                ? [`    data: form${nth},`]
                : body
                  ? [
                        `    data: ${axiosBody(request)},`,
                        ...(sendsJson(request) && !isJson(body)
                            ? ['    transformRequest: [(data) => data],']
                            : []),
                    ]
                  : []),
            '});',
        ];
    if (language === 'httpie')
        return [
            `http ${form ? '--multipart ' : ''}${method} ${shell(url)}`,
            ...headers.map(
                ([name, value]) =>
                    `  ${shellQuoted(value ? `${name}:${httpieText(value)}` : `${name};`)}`,
            ),
            ...(form ?? []).map((part) => `  ${httpiePart(part)}`),
            ...(body ? [`  --raw ${shellQuoted(body)}`] : []),
        ]
            .join(' \\\n')
            .split('\n');
    if (language === 'python')
        return [
            `res${nth} = requests.request(${dq(method)}, ${dq(url)},`,
            ...(headers.length
                ? [
                      '    headers={',
                      ...headers.map(([name, value]) => `        ${dq(name)}: ${dq(value)},`),
                      '    },',
                  ]
                : []),
            ...(form ? pythonForm(form) : []),
            ...(body
                ? [`    data=${dq(body)}${/[^\x20-\x7e]/.test(body) ? '.encode("utf-8")' : ''},`]
                : []),
            ')',
            head ? `headers${nth} = res${nth}.headers` : `data${nth} = res${nth}.json()`,
        ];
    if (language === 'go')
        return [
            ...(form
                ? goForm(form, nth)
                : [
                      body
                          ? `body${nth} := strings.NewReader(${dq(body)})`
                          : `var body${nth} io.Reader = nil`,
                  ]),
            `req${nth}, _ := http.NewRequest(${dq(method)}, ${dq(url)}, ${form ? '&' : ''}body${nth})`,
            ...headers.map(([name, value]) =>
                /^host$/i.test(name)
                    ? `req${nth}.Host = ${dq(value)}`
                    : `req${nth}.Header.Set(${dq(name)}, ${dq(value)})`,
            ),
            ...(form
                ? [`req${nth}.Header.Set("Content-Type", form${nth}.FormDataContentType())`]
                : []),
            `res${nth}, err${nth} := http.DefaultClient.Do(req${nth})`,
        ];
    if (language === 'powershell')
        return [
            `${head ? 'Invoke-WebRequest -UseBasicParsing' : 'Invoke-RestMethod'} ${KNOWN_METHODS.includes(method) ? '-Method' : '-CustomMethod'} ${method} -Uri ${powershell(url)}`,
            ...(headers.length
                ? [
                      `  -Headers @{ ${headers.map(([name, value]) => `${powershell(name)} = ${powershell(value)}`).join('; ')} }`,
                  ]
                : []),
            ...(form ? [powershellForm(form)] : []),
            ...(body
                ? [
                      /[^\x20-\x7e\s]/.test(body)
                          ? `  -Body ([Text.Encoding]::UTF8.GetBytes(${powershell(body)}))`
                          : `  -Body ${powershell(body)}`,
                  ]
                : []),
        ]
            .join(' `\n')
            .split('\n');
    if (language === 'php')
        return [
            `$ch${nth} = curl_init(${php(url)});`,
            `curl_setopt($ch${nth}, CURLOPT_CUSTOMREQUEST, ${php(method)});`,
            ...(headers.length
                ? [
                      `curl_setopt($ch${nth}, CURLOPT_HTTPHEADER, [${headers.map((header) => php(headerText(header))).join(', ')}]);`,
                  ]
                : []),
            ...(form
                ? [`curl_setopt($ch${nth}, CURLOPT_POSTFIELDS, [${form.map(phpPart).join(', ')}]);`]
                : body
                  ? [`curl_setopt($ch${nth}, CURLOPT_POSTFIELDS, ${php(body)});`]
                  : []),
            `curl_setopt($ch${nth}, CURLOPT_RETURNTRANSFER, true);`,
            ...(head
                ? [
                      `curl_setopt($ch${nth}, CURLOPT_NOBODY, true);`,
                      `curl_setopt($ch${nth}, CURLOPT_HEADER, true);`,
                      `$headers${nth} = curl_exec($ch${nth});`,
                  ]
                : [`$data${nth} = json_decode(curl_exec($ch${nth}), true);`]),
        ];
    const client = options.rustAsync ? 'reqwest' : 'reqwest::blocking';
    return [
        ...(form
            ? [
                  `let form${nth} = ${client}::multipart::Form::new()`,
                  `${form.map((part) => rustPart(part, client)).join('\n')};`,
              ]
            : []),
        `let res${nth} = ${client}::Client::new()`,
        `    .request(reqwest::Method::${[...KNOWN_METHODS, 'CONNECT'].includes(method) ? method : `from_bytes(b${rust(method)})?`}, ${rust(url)})`,
        ...headers.map(([name, value]) => `    .header(${rust(name)}, ${rust(value)})`),
        ...(form ? [`    .multipart(form${nth})`] : []),
        ...(body ? [`    .body(${rust(body)})`] : []),
        options.rustAsync ? '    .send()\n    .await?;' : '    .send()?;',
    ].flatMap((line) => line.split('\n'));
}

export function snippets(
    language: string,
    requests: HttpRequest[],
    options: SnippetOptions = {},
): string[] {
    const imports = importsOf(language, requests);
    return [
        ...(imports.length ? [imports] : []),
        ...requests.map((request, index) =>
            codeLines(language, request, options, index ? String(index + 1) : ''),
        ),
    ].flatMap((lines, index) => (index ? ['', ...lines] : lines));
}

export const snippet = (language: string, request: HttpRequest, options?: SnippetOptions) =>
    snippets(language, [isBodiless(request.method) ? { ...request, body: '' } : request], options);

console.assert(
    snippet('curl', SAMPLE_REQUEST)[0] === 'curl -X POST https://api.example.com/v1/orders \\',
    'curl line',
);
console.assert(
    snippet('rust', SAMPLE_REQUEST, { rustAsync: true }).at(-1) === '    .await?;',
    'async rust awaits',
);
console.assert(
    snippets('fetch', [SAMPLE_REQUEST, SAMPLE_REQUEST]).at(-1) ===
        'const data2 = await res2.json();',
    'the second request has its own names',
);
const sentBy = (language: string, request: Partial<HttpRequest>) =>
    snippets(language, [{ ...SAMPLE_REQUEST, headers: [], ...request }]).join('\n');
console.assert(
    sentBy('axios', {}).includes(`data: '{"item"`) &&
        sentBy('fetch', { body: '{"id":12345678901234567890}' }).includes(`body: '{"id"`) &&
        sentBy('python', { method: 'GET' }).includes('data=') &&
        !sentBy('fetch', { method: 'HEAD' }).includes('.json()'),
    'a body is sent exactly, and only where it can be',
);
console.assert(
    sentBy('curl', { headers: [['X-Empty', '']] }).includes("'X-Empty;'") &&
        sentBy('go', { headers: [['Host', 'a.b']] }).includes('req.Host = "a.b"') &&
        sentBy('powershell', { body: 'é' }).includes('UTF8.GetBytes') &&
        sentBy('axios', {
            headers: [['Content-Type', 'application/json']],
            body: '{}\n{}',
        }).includes('transformRequest'),
    'headers and text arrive as they were written',
);
console.assert(headerLines('A: 1\nbad\nB:2').length === 2, 'header lines');
