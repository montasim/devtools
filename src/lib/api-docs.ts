import { SITE } from '@/lib/site';
import docs from '@/data/api-docs.json' with { type: 'json' };

export type ApiEndpoint = {
    slug: string;
    sum: string;
    d: string;
    in: string;
    sec: boolean;
    raws: string[];
    body: string;
    res: string;
};

const AT: Record<string, string> = docs.at;
const API: Record<string, ApiEndpoint[]> = docs.api;

export const API_LANGUAGES = [
    'cURL',
    'JavaScript',
    'TypeScript',
    'Python',
    'Go',
    'PHP',
    'Ruby',
    'Java',
    'C#',
    'HTTPie',
];

export function apiFor(id: string) {
    const [tool, slug] = AT[id]?.split('/') ?? [];
    const endpoints = tool ? API[tool] : undefined;
    if (!tool || !endpoints?.length) return undefined;
    const first =
        endpoints.find((endpoint) => endpoint.slug === slug) ??
        endpoints.find((endpoint) => id.endsWith(endpoint.slug)) ??
        endpoints[0];
    return { tool, endpoints, first: first.slug };
}

export function openApiDocument() {
    const paths = Object.fromEntries(
        Object.entries(API).flatMap(([tool, endpoints]) =>
            endpoints.map((endpoint) => [
                apiPath(tool, endpoint.slug),
                {
                    post: {
                        summary: endpoint.sum,
                        description: endpoint.d,
                        requestBody: {
                            content: {
                                'application/json': { example: parsed(requestBody(endpoint)) },
                            },
                        },
                        responses: { '200': { description: 'The result' } },
                    },
                },
            ]),
        ),
    );
    return {
        openapi: '3.1.0',
        info: { title: 'DevTools API', version: '1' },
        servers: [{ url: SITE }],
        components: {
            securitySchemes: { key: { type: 'http', scheme: 'bearer' } },
        },
        security: [{ key: [] }],
        paths,
    };
}

export function apiPath(tool: string, slug: string) {
    return `/api/v1/tools/${tool}/${slug}`;
}

export function requestBody(endpoint: ApiEndpoint) {
    return endpoint.in === 'none' ? JSON.stringify({ options: {} }, null, 2) : endpoint.body;
}

function parsed(body: string): Record<string, unknown> {
    try {
        const value: unknown = JSON.parse(body);
        return value && typeof value === 'object' && !Array.isArray(value)
            ? (value as Record<string, unknown>)
            : {};
    } catch {
        return {};
    }
}

function kind(value: unknown) {
    return Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
}

export function bodyParameters(body: string) {
    const entries = Object.entries(parsed(body));
    const options = parsed(JSON.stringify(parsed(body).options ?? {}));
    return [
        ...entries
            .filter(([key]) => key !== 'options')
            .map(([key, value]) => `${key} · ${kind(value)}`),
        ...Object.entries(options).map(([key, value]) => `options.${key} · ${kind(value)}`),
    ];
}

export function bodySchema(body: string) {
    const object = parsed(body);
    const properties = Object.fromEntries(
        Object.entries(object).map(([key, value]) => [key, { type: kind(value) }]),
    );
    return JSON.stringify({ type: 'object', properties }, null, 2);
}

export function responseOutput(response: string) {
    const output = parsed(response).output;
    return typeof output === 'string' ? output : response;
}

export function snippet(language: string, url: string) {
    const auth = 'Authorization: Bearer $DEVTOOLS_KEY';
    switch (language) {
        case 'JavaScript':
        case 'TypeScript':
            return `const res = await fetch('${url}', {\n  method: 'POST',\n  headers: { Authorization: \`Bearer \${process.env.DEVTOOLS_KEY}\`, 'Content-Type': 'application/json' },\n  body: JSON.stringify(request),\n});\nconst data${language === 'TypeScript' ? ': unknown' : ''} = await res.json();`;
        case 'Python':
            return `import os, requests\nres = requests.post('${url}',\n    headers={'Authorization': f"Bearer {os.environ['DEVTOOLS_KEY']}"},\n    json=request)\nprint(res.json())`;
        case 'Go':
            return `req, _ := http.NewRequest("POST", "${url}", bytes.NewReader(body))\nreq.Header.Set("Authorization", "Bearer "+os.Getenv("DEVTOOLS_KEY"))\nreq.Header.Set("Content-Type", "application/json")\nres, _ := http.DefaultClient.Do(req)`;
        case 'PHP':
            return `$res = Http::withToken(getenv('DEVTOOLS_KEY'))\n    ->post('${url}', $request);`;
        case 'Ruby':
            return `res = Net::HTTP.post(URI('${url}'), request.to_json,\n  'Authorization' => "Bearer #{ENV['DEVTOOLS_KEY']}", 'Content-Type' => 'application/json')`;
        case 'Java':
            return `HttpRequest req = HttpRequest.newBuilder(URI.create("${url}"))\n    .header("Authorization", "Bearer " + System.getenv("DEVTOOLS_KEY"))\n    .POST(HttpRequest.BodyPublishers.ofString(body)).build();`;
        case 'C#':
            return `client.DefaultRequestHeaders.Authorization = new("Bearer", key);\nvar res = await client.PostAsync("${url}", new StringContent(body, Encoding.UTF8, "application/json"));`;
        case 'HTTPie':
            return `http POST '${url}' '${auth}' < request.json`;
        default:
            return `curl -X POST '${url}' \\\n  -H '${auth}' \\\n  -H 'Content-Type: application/json' \\\n  -d @request.json`;
    }
}

console.assert(
    apiFor('profit-margin-calculator')?.tool === 'business-calculators',
    'margin has an API',
);
console.assert(apiFor('image-cropper') === undefined, 'local image tools have no API');
console.assert(
    bodyParameters('{"input":"x","options":{"indent":2}}').join('|') ===
        'input · string|options.indent · number',
    'parameters list body and options',
);
console.assert(responseOutput('{"output":"ok"}') === 'ok', 'output is read from the response');

export type ApiAnswer = { status: number; ok: boolean; ms: number; text: string };

export async function sendApiRequest(path: string, body: string, key: string): Promise<ApiAnswer> {
    const started = performance.now();
    try {
        const response = await fetch(path, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(key.trim() ? { Authorization: `Bearer ${key.trim()}` } : {}),
            },
            body,
        });
        const raw = await response.text();
        let text = raw;
        try {
            text = JSON.stringify(JSON.parse(raw), null, 2);
        } catch {
            text = raw;
        }
        return {
            status: response.status,
            ok: response.ok,
            ms: Math.round(performance.now() - started),
            text,
        };
    } catch {
        return {
            status: 0,
            ok: false,
            ms: Math.round(performance.now() - started),
            text: 'The request couldn’t reach the server. Check your connection and try again.',
        };
    }
}
