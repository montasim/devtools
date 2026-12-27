const DIFF_TOOLS = new Set([
    'text-diff',
    'markdown-diff',
    'json-diff',
    'file-compare',
    'schema-compare',
    'compare-tables',
]);

export type DiffTone = 'added' | 'removed' | undefined;
export type DiffSwap = { lead: string; from: string; to: string };

export const isDiffTool = (toolId?: string) => Boolean(toolId && DIFF_TOOLS.has(toolId));

export function diffTones(lines: string[]): DiffTone[] {
    const hunk = lines.findIndex((line) => line.startsWith('@@ '));
    return lines.map((line, at) => {
        const sign = hunk < 0 ? /^ {0,2}([+−]) /.exec(line)?.[1] : at > hunk ? line[0] : undefined;
        return sign === '+' ? 'added' : sign === '−' || sign === '-' ? 'removed' : undefined;
    });
}

const isJson = (text: string) => {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
};

export function diffSwap(line: string): DiffSwap | undefined {
    if (!line.startsWith('~ ')) return undefined;
    for (let arrow = line.indexOf(' → '); arrow > 0; arrow = line.indexOf(' → ', arrow + 1)) {
        const to = line.slice(arrow + 3);
        if (!isJson(to)) continue;
        for (let at = line.indexOf(': '); at > 0 && at < arrow; at = line.indexOf(': ', at + 1)) {
            const from = line.slice(at + 2, arrow);
            if (isJson(from)) return { lead: line.slice(0, at + 2), from, to };
        }
    }
    const [, lead = '', from = '', to = ''] = /^(~ [^:]*: )(.+) → (.+)$/.exec(line) ?? [];
    return lead && !from.includes(' → ') ? { lead, from, to } : undefined;
}

console.assert(
    JSON.stringify(diffSwap('~ t.name: NULL → NOT NULL')) ===
        JSON.stringify({ lead: '~ t.name: ', from: 'NULL', to: 'NOT NULL' }),
    'a changed word has its old and new side',
);
console.assert(
    diffTones(['--- a', '+++ b', '@@ -1 +1 @@', '-x', '+y', ' - z']).join() ===
        ',,,removed,added,' &&
        diffTones(['0x0  1 byte', '  − 61', '  + 62', '~ $.a: 1 → 2']).join() === ',removed,added,',
    'a patch’s file names and unchanged lines have no tone',
);
console.assert(
    JSON.stringify(diffSwap(`~ $['a: b']: "x → y" → {"k": 1}`)) ===
        JSON.stringify({ lead: "~ $['a: b']: ", from: '"x → y"', to: '{"k": 1}' }) &&
        diffSwap('+ $.a: 1') === undefined,
    'values may hold an arrow and keys a colon',
);
