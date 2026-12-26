import { textKind } from '@/lib/text-kind';

const TYPES: Record<string, string> = {
    json: 'application/json',
    svg: 'image/svg+xml',
    xml: 'application/xml',
    html: 'text/html',
    csv: 'text/csv',
    yaml: 'application/yaml',
    md: 'text/markdown',
    tsv: 'text/tab-separated-values',
};

export function pastedFile(text: string) {
    const kind = textKind(text);
    return new File([text], `pasted.${kind}`, { type: TYPES[kind] ?? 'text/plain' });
}

export async function clipboardFile() {
    const items = await navigator.clipboard.read();
    for (const item of items) {
        const type = item.types.find((one) => one.startsWith('image/'));
        if (type) return new File([await item.getType(type)], `pasted.${type.slice(6)}`, { type });
    }
    for (const item of items) {
        if (!item.types.includes('text/plain')) continue;
        const text = await (await item.getType('text/plain')).text();
        if (text.trim()) return pastedFile(text);
    }
    return undefined;
}
