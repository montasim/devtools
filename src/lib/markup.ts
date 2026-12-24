export type XmlNode = {
    name: string;
    attrs: Record<string, string>;
    children: XmlNode[];
    text: string;
};

const NAMED: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    hellip: '…',
    mdash: '—',
    ndash: '–',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    laquo: '«',
    raquo: '»',
    middot: '·',
    bull: '•',
    copy: '©',
    reg: '®',
    trade: '™',
};

export const decodeEntities = (text: string) =>
    text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (whole, hex, dec, name) => {
        if (name) return NAMED[String(name)] ?? whole;
        const code = hex ? parseInt(String(hex), 16) : Number(dec);
        return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
            ? String.fromCodePoint(code)
            : '\ufffd';
    });

const TAG = /<(\/?)([^\s<>/"'=]+)((?:[^<>"']|"[^"]*"|'[^']*')*)>/y;
const ATTR = /([^\s=/"'<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/g;

export const attrsOf = (source: string) =>
    Object.fromEntries(
        [...source.matchAll(ATTR)].map(([, name = '', double, single, plain]) => [
            name.toLowerCase(),
            decodeEntities(double ?? single ?? plain ?? '').trim(),
        ]),
    );

const lineAt = (source: string, at: number) => source.slice(0, at).split('\n').length;

export function parseXml(source: string): XmlNode {
    const root: XmlNode = { name: '', attrs: {}, children: [], text: '' };
    const stack = [root];
    const fail = (why: string, at: number): never => {
        throw new Error(`${why} on line ${lineAt(source, at)}`);
    };
    const past = (mark: string, from: number, what: string) => {
        const end = source.indexOf(mark, from);
        return end < 0 ? fail(`${what} never ends`, from) : end + mark.length;
    };
    let at = 0;
    while (at < source.length) {
        const top = stack[stack.length - 1] ?? root;
        const open = source.indexOf('<', at);
        const text = source.slice(at, open < 0 ? source.length : open);
        if (text.trim() || top !== root) top.text += decodeEntities(text);
        if (open < 0) break;
        at = open;
        if (source.startsWith('<!--', at)) at = past('-->', at, 'A comment');
        else if (source.startsWith('<![CDATA[', at)) {
            const end = past(']]>', at, 'A CDATA block');
            top.text += source.slice(at + 9, end - 3);
            at = end;
        } else if (source.startsWith('<?', at)) at = past('?>', at, 'An instruction');
        else if (source.startsWith('<!', at)) {
            const inner = source.indexOf('[', at);
            const end = source.indexOf('>', at);
            at =
                inner >= 0 && inner < end
                    ? past('>', past(']', inner, 'The DOCTYPE'), 'The DOCTYPE')
                    : past('>', at, 'The DOCTYPE');
        } else {
            TAG.lastIndex = at;
            const tag = TAG.exec(source);
            if (!tag) return fail('A tag isn’t written properly', at);
            const [whole, closing, name = '', rest = ''] = tag;
            if (closing) {
                if (stack.length < 2 || top.name !== name)
                    fail(`</${name}> closes nothing that is open`, at);
                stack.pop();
            } else {
                const node = { name, attrs: attrsOf(rest), children: [], text: '' };
                top.children.push(node);
                if (!rest.endsWith('/')) stack.push(node);
            }
            at += whole.length;
        }
    }
    const left = stack[stack.length - 1];
    if (left && left !== root) fail(`<${left.name}> is never closed`, source.length);
    if (root.children.length !== 1 || root.text.trim()) fail('This isn’t one XML document', 0);
    return root.children[0] as XmlNode;
}

function without(source: string, open: RegExp, close: RegExp) {
    const parts: string[] = [];
    let at = 0;
    for (;;) {
        open.lastIndex = at;
        const start = open.exec(source);
        parts.push(source.slice(at, start?.index ?? source.length));
        if (!start) return parts.join('');
        close.lastIndex = open.lastIndex;
        if (!close.exec(source)) return parts.join('');
        at = close.lastIndex;
    }
}

const HEAD_LIMIT = 600_000;

export function headTags(html: string) {
    const clean = ['script', 'style', 'noscript', 'svg'].reduce(
        (source, name) =>
            without(source, new RegExp(`<${name}\\b`, 'gi'), new RegExp(`</${name}\\s*>`, 'gi')),
        without(html.slice(0, HEAD_LIMIT), /<!--/g, /-->/g),
    );
    const tags = (name: string) =>
        [...clean.matchAll(new RegExp(`<${name}\\b((?:[^<>"']|"[^"]*"|'[^']*')*)>`, 'gi'))].map(
            ([, rest = '']) => attrsOf(rest),
        );
    return {
        title: decodeEntities(/<title\b[^<>]*>([^<]*)/i.exec(clean)?.[1] ?? '')
            .replace(/\s+/g, ' ')
            .trim(),
        lang: attrsOf(/<html\b([^<>]*)>/i.exec(clean)?.[1] ?? '').lang ?? '',
        meta: tags('meta'),
        links: tags('link'),
    };
}

const probe = parseXml(
    '<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x "y">]><r a="1 &gt; 0"><!-- <no> --><b>x &amp; y</b><b/><c><![CDATA[<i>]]></c></r>',
);
console.assert(
    probe.attrs.a === '1 > 0' &&
        probe.children.map((node) => `${node.name}=${node.text}`).join() === 'b=x & y,b=,c=<i>',
    'XML is read with entities, CDATA and empty tags',
);
console.assert(
    ['<a><b></a>', '<a>', 'text', '<a/><b/>'].every((source) => {
        try {
            return !parseXml(source);
        } catch {
            return true;
        }
    }),
    'broken XML is refused',
);
const page = headTags(
    '<html lang=en><title>A &amp; B</title><!-- <meta name="x" content="no"> --><meta content="1 > 0" property=og:title><script>"<meta name=y content=z>"</script>',
);
console.assert(
    page.title === 'A & B' && page.lang === 'en' && page.meta.length === 1,
    'only real head tags are read',
);
