export type OutputTable = { columns: string[]; rows: string[][] };

function flatten(value: unknown, prefix: string, into: string[][]) {
    if (value && typeof value === 'object' && Object.keys(value).length)
        Object.entries(value).forEach(([key, child]) =>
            flatten(child, prefix ? `${prefix}.${key}` : key, into),
        );
    else into.push([prefix, typeof value === 'string' ? value : JSON.stringify(value)]);
    return into;
}

function parsed(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

export function outputTable(lines: string[]): OutputTable {
    const value = parsed(lines.join('\n'));
    return value && typeof value === 'object'
        ? { columns: ['Key', 'Value'], rows: flatten(value, '', []) }
        : { columns: ['Line', 'Text'], rows: lines.map((line, i) => [String(i + 1), line]) };
}

function base64Url(part: string): unknown {
    const bytes = Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
        c.charCodeAt(0),
    );
    return JSON.parse(new TextDecoder().decode(bytes));
}

export function jwtJson(token: string) {
    const [header = '', payload = '', signature = ''] = token.split('.');
    return JSON.stringify(
        { header: base64Url(header), payload: base64Url(payload), signature },
        null,
        2,
    ).split('\n');
}

console.assert(
    outputTable(['{"a":{"b":1},"c":"x"}'])
        .rows.map((row) => row.join('='))
        .join() === 'a.b=1,c=x',
    'JSON flattens to keys',
);
console.assert(outputTable(['plain', 'text']).rows.length === 2, 'text is one row per line');
console.assert(
    jwtJson('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig').join('').includes('"sub": "1"'),
    'JWT payload decodes',
);
