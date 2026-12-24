import { ToolError } from '@/tools/define';
import { parseError } from '@/tools/dev/pretty';

export type YamlValue =
    string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };

type Node = {
    type: string;
    value?: string;
    anchor?: { value?: string } | string | null;
    tag?: { value?: string } | null;
    children?: (Node | null)[];
    position?: { start: { line: number } };
};

const nameOf = (anchor: Node['anchor']) =>
    typeof anchor === 'string' ? anchor : (anchor?.value ?? '');

function plainValue(text: string): YamlValue {
    if (/^(|~|null|Null|NULL)$/.test(text)) return null;
    if (/^(true|True|TRUE)$/.test(text)) return true;
    if (/^(false|False|FALSE)$/.test(text)) return false;
    if (/^[-+]?\d+$/.test(text)) {
        const whole = Number(text);
        return Number.isSafeInteger(whole) ? whole : text;
    }
    if (/^0o[0-7]+$/.test(text) || /^0x[0-9a-fA-F]+$/.test(text)) return Number(text);
    if (/^[-+]?(\.\d+|\d+(\.\d*)?)([eE][-+]?\d+)?$/.test(text)) return Number(text);
    return text;
}

const put = (target: Record<string, YamlValue>, key: string, value: YamlValue) =>
    Object.defineProperty(target, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
    });

export async function parseYaml(source: string): Promise<YamlValue[]> {
    const { default: plugin } = await import('prettier/plugins/yaml');
    let root: Node;
    try {
        root = (await plugin.parsers.yaml.parse(source, {} as never)) as Node;
    } catch (error) {
        throw parseError(error, 'YAML');
    }
    let visited = 0;
    const read = (node: Node | null | undefined, anchors: Map<string, YamlValue>): YamlValue => {
        if (!node || node.type === 'null') return null;
        visited += 1;
        if (visited > 1_000_000)
            throw new ToolError('Too much YAML', 'The document expands to over a million values.');
        const kids = (node.children ?? []).filter((child): child is Node => Boolean(child));
        const kept = (value: YamlValue) => {
            const name = nameOf(node.anchor);
            if (name) anchors.set(name, value);
            return value;
        };
        if (node.type === 'alias') {
            const value = anchors.get(node.value ?? '');
            if (value === undefined)
                throw new ToolError(
                    'Unknown alias',
                    `*${node.value} has no &${node.value} before it.`,
                );
            return value;
        }
        if (node.type === 'plain') {
            const text = node.value ?? '';
            return kept(node.tag?.value === 'tag:yaml.org,2002:str' ? text : plainValue(text));
        }
        if (/^(quote|block(Literal|Folded))/.test(node.type)) return kept(node.value ?? '');
        if (/^(sequence|flowSequence)$/.test(node.type))
            return kept(
                kids.map((item) =>
                    item.type === 'flowMappingItem'
                        ? read({ type: 'mapping', children: [item] }, anchors)
                        : read(item.children?.[0], anchors),
                ),
            );
        if (/^(mapping|flowMapping)$/.test(node.type)) {
            const out: Record<string, YamlValue> = {};
            const merged: Record<string, YamlValue> = {};
            for (const item of kids) {
                const [keyNode, valueNode] = item.children ?? [];
                const key = read(keyNode?.children?.[0], anchors);
                const value = read(valueNode?.children?.[0], anchors);
                const name =
                    typeof key === 'object' && key !== null ? JSON.stringify(key) : String(key);
                if (name === '<<') {
                    for (const part of Array.isArray(value) ? value : [value])
                        if (part && typeof part === 'object' && !Array.isArray(part))
                            for (const [inner, held] of Object.entries(part))
                                if (!Object.hasOwn(merged, inner)) put(merged, inner, held);
                    continue;
                }
                if (Object.hasOwn(out, name))
                    throw new ToolError(
                        'Duplicate key',
                        `Line ${item.position?.start.line ?? '?'}: “${name}” is set twice in the same mapping.`,
                    );
                put(out, name, value);
            }
            for (const [name, value] of Object.entries(merged))
                if (!Object.hasOwn(out, name)) put(out, name, value);
            return kept(out);
        }
        return null;
    };
    return (root.children ?? []).map((document) => {
        const body = document?.children?.find((child) => child?.type === 'documentBody');
        return read(
            body?.children?.find((child) => child && child.type !== 'comment'),
            new Map(),
        );
    });
}

export const sortKeys = (value: YamlValue): YamlValue => {
    if (Array.isArray(value)) return value.map(sortKeys);
    if (value === null || typeof value !== 'object') return value;
    const out: Record<string, YamlValue> = {};
    for (const key of Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)))
        put(out, key, sortKeys(value[key] ?? null));
    return out;
};

const UNSAFE = /^[\s!&*?|>%@`"'#,[\]{}:-]|[\s:]$|: | #|\p{Cc}|[\u2028\u2029\ufeff]/u;
const LOOKS =
    /^(|~|null|true|false|yes|no|on|off|y|n|[-+]?(\.\d+|\d[\d_]*(\.\d*)?)(e[-+]?\d+)?|0[xo][\da-f]+|[-+]?\.(inf|nan)|\d{1,4}[-:]\d{1,2}([-:].*)?|<<|=|---.*|\.\.\..*)$/i;

const scalarText = (text: string) =>
    UNSAFE.test(text) || LOOKS.test(text) ? JSON.stringify(text) : text;

export function writeYaml(value: YamlValue, indent = 2, level = 0): string {
    const pad = ' '.repeat(indent * level);
    if (typeof value === 'string') {
        if (/^[^\s\p{Cc}](?:\P{Cc}|\n)*\n/u.test(value) && !/\n\n$/.test(value)) {
            const inner = ' '.repeat(indent * Math.max(1, level));
            const body = value.replace(/\n$/, '').split('\n');
            return `|${value.endsWith('\n') ? '' : '-'}\n${body.map((row) => (row ? inner + row : '')).join('\n')}`;
        }
        return scalarText(value);
    }
    if (value === null || typeof value !== 'object') return String(value);
    const entries: [string, YamlValue][] = Array.isArray(value)
        ? value.map((item) => ['-', item])
        : Object.entries(value).map(([key, item]) => [`${scalarText(key)}:`, item]);
    if (!entries.length) return Array.isArray(value) ? '[]' : '{}';
    return entries
        .map(([lead, item]) => {
            const nested =
                item !== null && typeof item === 'object' && Object.keys(item).length > 0;
            const text = writeYaml(item, indent, level + 1);
            if (!nested) return `${pad}${lead} ${text}`;
            if (lead !== '-') return `${pad}${lead}\n${text}`;
            return `${pad}-${' '.repeat(indent - 1)}${text.slice(indent * (level + 1))}`;
        })
        .join('\n');
}
