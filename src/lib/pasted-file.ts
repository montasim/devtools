function isJson(text: string) {
    if (!/^[[{]/.test(text)) return false;
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
}

function isTable(text: string) {
    const lines = text.split(/\r?\n/).slice(0, 20);
    const commas = lines.map((line) => line.split(',').length);
    return lines.length > 1 && commas[0] > 1 && commas.every((count) => count === commas[0]);
}

export function pastedName(text: string) {
    const start = text.trim();
    if (isJson(start)) return 'pasted.json';
    if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(start)) return 'pasted.svg';
    if (/^<\?xml/i.test(start)) return 'pasted.xml';
    if (
        /^<(!doctype html|html|head|body|div|p|span|a|ul|ol|table|section|h[1-6])[\s>]/i.test(start)
    )
        return 'pasted.html';
    return isTable(start) ? 'pasted.csv' : 'pasted.txt';
}

const TYPES: Record<string, string> = {
    json: 'application/json',
    svg: 'image/svg+xml',
    xml: 'application/xml',
    html: 'text/html',
    csv: 'text/csv',
    txt: 'text/plain',
};

export function pastedFile(text: string) {
    const name = pastedName(text);
    return new File([text], name, { type: TYPES[name.split('.')[1]] });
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

console.assert(
    [
        ['{"a":1}', 'json'],
        ['{broken', 'txt'],
        ['<svg viewBox="0 0 1 1"/>', 'svg'],
        ['<?xml version="1.0"?><note/>', 'xml'],
        ['<!doctype html><p>Hi</p>', 'html'],
        ['id,name\n1,Ada', 'csv'],
        ['Hello, world', 'txt'],
        ['Dear Ada, hi\nBye', 'txt'],
    ].every(([text, kind]) => pastedName(text) === `pasted.${kind}`),
    'pasted text is named for what it holds',
);
