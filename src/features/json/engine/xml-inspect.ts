import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import xpath from 'xpath';

export function inspectXml(input: string, expression = '', namespaces = '') {
    if (input.length > 1_000_000) throw new Error('Use at most 1 million characters of XML.');
    const markup = input.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, '');
    if (/<!DOCTYPE|<!ENTITY/i.test(markup))
        throw new Error('DTD and entity declarations are not supported for inspection.');
    const doc = new DOMParser({
        onError: (_level, message) => {
            throw new Error(message);
        },
    }).parseFromString(input, 'application/xml');
    if (!doc.documentElement) throw new Error('The XML needs a root element.');
    const serializer = new XMLSerializer();
    if (!expression.trim())
        return { output: serializer.serializeToString(doc), matches: 1, kind: 'document' };
    if (expression.length > 1_000)
        throw new Error('Use an XPath expression of at most 1,000 characters.');
    const map: Record<string, string> = Object.create(null);
    for (const line of namespaces.split(/\r?\n/).filter((line) => line.trim())) {
        const match = /^\s*([A-Za-z_][\w.-]*)\s*=\s*(\S+)\s*$/.exec(line);
        if (!match) throw new Error('Namespaces must use prefix=URI, one per line.');
        map[match[1]] = match[2];
    }
    const value = xpath.selectWithResolver(expression, doc as unknown as Document, {
        lookupNamespaceURI: (prefix: string) =>
            map[prefix] ?? doc.documentElement?.lookupNamespaceURI(prefix) ?? null,
    });
    if (!Array.isArray(value)) return { output: String(value), matches: 1, kind: typeof value };
    if (value.length > 10_000)
        throw new Error('More than 10,000 matches. Narrow your XPath query.');
    const output = value
        .map((node) =>
            [2, 3, 4].includes(node.nodeType)
                ? (node.nodeValue ?? '')
                : serializer.serializeToString(node as unknown as typeof doc),
        )
        .join('\n');
    return { output, matches: value.length, kind: 'nodes' };
}
