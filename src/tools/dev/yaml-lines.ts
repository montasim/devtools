import { ToolError } from '@/tools/define';
import { swapDistance } from '@/tools/dev/sql-check';

export type Level = 'Error' | 'Warning' | 'Tip';
export type Add = (level: Level, line: number, text: string, fix?: string) => void;

export const MOST_VALUES = 1_000_000;

export function nearest(word: string, known: readonly string[]) {
    if (word.length > 30) return undefined;
    const reach = word.length < 5 ? 1 : 2;
    let best: string | undefined;
    let least = reach + 1;
    for (const one of known) {
        if (Math.abs(one.length - word.length) > reach) continue;
        const distance = swapDistance(word, one);
        if (distance < least) [best, least] = [one, distance];
    }
    return best;
}

export type Text = {
    kind: 'text';
    line: number;
    text: string;
    raw: string;
    isPlain: boolean;
    isEmpty: boolean;
    isKnown: boolean;
    isWritten: boolean;
};
export type List = { kind: 'list'; line: number; items: Held[] };
export type Dict = { kind: 'dict'; line: number; entries: Map<string, Entry> };
export type Held = Text | List | Dict;
export type Entry = { line: number; held: Held };

export type Node = {
    type: string;
    value?: string;
    anchor?: { value?: string } | null;
    tag?: { value?: string } | null;
    children?: (Node | null)[];
    position: { start: { line: number; offset: number }; end: { line: number; offset: number } };
};

export const textAt = (line: number, text: string): Text => ({
    kind: 'text',
    line,
    text,
    raw: text,
    isPlain: false,
    isEmpty: !text,
    isKnown: true,
    isWritten: true,
});

export const listOf = (held: Held | undefined): Held[] =>
    held?.kind === 'list'
        ? held.items
        : held && !(held.kind === 'text' && held.isEmpty)
          ? [held]
          : [];

export const textOf = (held: Held | undefined) =>
    held?.kind === 'text' && held.isKnown ? held.text.trim() : '';

export const within = (held: Held | undefined, ...path: string[]) =>
    path.reduce<Held | undefined>(
        (one, key) => (one?.kind === 'dict' ? one.entries.get(key)?.held : undefined),
        held,
    );

export const isTrue = (held: Held | undefined) => /^(?:true|yes|y|on)$/i.test(textOf(held));

export const tooMuch = () =>
    new ToolError(
        'Too much repeated content',
        'The aliases in this file expand to over a million values. Check a smaller part of it.',
    );

export async function readYaml(
    source: string,
    readText: (node: Node, text: string, isPlain: boolean) => Text,
    add: Add,
    linesBefore = 0,
): Promise<Held[]> {
    const { default: plugin } = await import('prettier/plugins/yaml');
    const root = (await plugin.parsers.yaml.parse(source, {} as never)) as Node;
    let copied = 0;
    const lineOf = (node: Node) => node.position.start.line + linesBefore;
    const read = (
        node: Node | null | undefined,
        line: number,
        anchors: Map<string, Held>,
    ): Held => {
        if (!node || node.type === 'null') return { ...textAt(line, ''), isPlain: true };
        const kept = <Kind extends Held>(held: Kind) => {
            if (node.anchor?.value) anchors.set(node.anchor.value, held);
            return held;
        };
        const at = lineOf(node);
        const kids = (node.children ?? []).filter((child): child is Node => Boolean(child));
        if (node.type === 'alias') {
            const held = anchors.get(node.value ?? '');
            if (!held) add('Error', at, `“*${node.value}” has no “&${node.value}” before it`);
            return held ?? textAt(at, '');
        }
        if (/^(?:mapping|flowMapping)$/.test(node.type)) return kept(readDict(kids, at, anchors));
        if (/^(?:sequence|flowSequence)$/.test(node.type))
            return kept({
                kind: 'list',
                line: at,
                items: kids.map((item) =>
                    item.type === 'flowMappingItem'
                        ? readDict([item], lineOf(item), anchors)
                        : read(item.children?.[0], lineOf(item), anchors),
                ),
            });
        return kept(readText(node, node.value ?? '', node.type === 'plain' && !node.tag));
    };
    const readDict = (items: Node[], line: number, anchors: Map<string, Held>): Dict => {
        const entries = new Map<string, Entry>();
        const merged: Dict[] = [];
        let mergeLine = 0;
        const addTwice = (at: number, name: string, first: number) =>
            add('Error', at, `“${name}” is set twice in the same place (first on line ${first})`);
        for (const item of items) {
            const at = lineOf(item);
            const [key, value] = item.children ?? [];
            const name = key?.children?.[0]?.value ?? '';
            if (value?.children?.[0]?.tag?.value === '!reset') continue;
            const held = read(value?.children?.[0], at, anchors);
            if (name === '<<') {
                if (mergeLine) addTwice(at, name, mergeLine);
                mergeLine = at;
                for (const part of listOf(held))
                    if (part.kind === 'dict') merged.push(part);
                    else
                        add(
                            'Error',
                            at,
                            'Write “<<: *name” with the name of a “&name” block above',
                        );
                continue;
            }
            const first = entries.get(name);
            if (first) addTwice(at, name, first.line);
            entries.set(name, { line: at, held });
        }
        for (const part of merged) {
            copied += part.entries.size;
            if (copied > MOST_VALUES) throw tooMuch();
            for (const [name, entry] of part.entries)
                if (!entries.has(name)) entries.set(name, entry);
        }
        return { kind: 'dict', line, entries };
    };
    return (root.children ?? []).map((document) => {
        const body = document?.children?.find((child) => child?.type === 'documentBody');
        const top = body?.children?.find((child) => child && child.type !== 'comment');
        return read(top, linesBefore + 1, new Map());
    });
}
