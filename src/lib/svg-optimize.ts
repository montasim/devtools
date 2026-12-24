export type SvgCleanup = {
    precision: number;
    beautify: boolean;
    comments: boolean;
    metadata: boolean;
    editorData: boolean;
    emptyGroups: boolean;
    xmlDeclaration: boolean;
    doctype: boolean;
};

const SAMPLE_EXPORT = [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">',
    '<!-- Created with Inkscape (http://www.inkscape.org/) -->',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="120" height="120" viewBox="0 0 120 120" sodipodi:docname="badge.svg" inkscape:version="1.3">',
    '  <title>Badge</title>',
    '  <metadata id="metadata5">Exported from Inkscape</metadata>',
    '  <sodipodi:namedview id="base" pagecolor="#ffffff" inkscape:zoom="2.8284271"/>',
    '  <defs id="defs2"></defs>',
    '  <g inkscape:label="Layer 1" inkscape:groupmode="layer" id="layer1">',
    '    <circle cx="60.000003" cy="59.999997" r="52.124998" fill="#21804f"/>',
    '    <path d="M 38.250001,62.125 53.124999,76.874998 82.875002,43.125" fill="none" stroke="#ffffff" stroke-width="10.000001" stroke-linecap="round" stroke-linejoin="round"/>',
    '    <g id="g12"></g>',
    '  </g>',
    '</svg>',
].join('\n');

const EDITORS = 'inkscape|sodipodi|sketch|serif';

function pretty(svg: string) {
    let depth = 0;
    return svg
        .split(/(?=<)|(?<=>)/)
        .filter((token) => token.trim())
        .map((token) => {
            if (token.startsWith('</')) depth = Math.max(0, depth - 1);
            const line = '  '.repeat(depth) + token.trim();
            if (/^<[^/?!]/.test(token) && !token.endsWith('/>')) depth += 1;
            return line;
        });
}

const rounded = (value: string, digits: number) =>
    value.replace(/(-?\d*\.\d+(?:e[-+]?\d+)?)(?=(\.)?)/gi, (number, _all, dot?: string) => {
        const text = String(Number(Number(number).toFixed(digits)));
        return dot && !text.includes('.') ? `${text} ` : text;
    });

export function optimizeSvg(svg: string, options: SvgCleanup) {
    let out = svg;
    if (options.xmlDeclaration) out = out.replace(/<\?xml[\s\S]*?\?>/g, '');
    if (options.doctype) out = out.replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/gi, '');
    if (options.comments) out = out.replace(/<!--[\s\S]*?-->/g, '');
    if (options.metadata)
        out = out
            .replace(/<(metadata|title|desc)\b[^>]*\/>/g, '')
            .replace(/<(metadata|title|desc)\b[\s\S]*?<\/\1>/g, '');
    if (options.editorData)
        out = out
            .replace(new RegExp(`<(${EDITORS}):[\\w-]+\\b[^>]*\\/>`, 'g'), '')
            .replace(new RegExp(`<(${EDITORS}):([\\w-]+)\\b[\\s\\S]*?<\\/\\1:\\2>`, 'g'), '')
            .replace(new RegExp(`\\s(?:xmlns:)?(?:${EDITORS})(?::[\\w-]+)?="[^"]*"`, 'g'), '');
    if (options.emptyGroups) {
        let before = '';
        while (before !== out) {
            before = out;
            out = out.replace(/<(g|defs)\b[^>]*>\s*<\/\1>|<(g|defs)\b[^>]*\/>/g, '');
        }
    }
    const digits = Math.round(Math.min(8, Math.max(0, options.precision)));
    out = out
        .replace(/<[^?!][^>]*>/g, (tag) =>
            tag.replace(/="([^"]*)"/g, (whole, value: string) =>
                /^[\d\s.,eE+-]*$|^[MmLlHhVvCcSsQqTtAaZz]/.test(value)
                    ? `="${rounded(value, digits)}"`
                    : whole,
            ),
        )
        .trim();
    out = /<(text|style|script|foreignObject)\b/.test(out)
        ? out.replace(
              /(<(text|style|script|foreignObject)\b[\s\S]*?<\/\2>)|>\s+</g,
              (_, kept?: string) => kept ?? '><',
          )
        : out.replace(/>\s+</g, '><');
    return options.beautify ? pretty(out) : [out];
}

const ALL: SvgCleanup = {
    precision: 2,
    beautify: false,
    comments: true,
    metadata: true,
    editorData: true,
    emptyGroups: true,
    xmlDeclaration: true,
    doctype: true,
};

console.assert(
    optimizeSvg(SAMPLE_EXPORT, ALL)[0] ===
        '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g id="layer1"><circle cx="60" cy="60" r="52.12" fill="#21804f"/><path d="M 38.25,62.13 53.12,76.87 82.88,43.13" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g></svg>',
    'full cleanup of an editor export',
);
console.assert(
    optimizeSvg(SAMPLE_EXPORT, { ...ALL, comments: false })[0]?.startsWith('<!-- Created'),
    'comments stay when asked',
);
console.assert(
    optimizeSvg('<svg><g><circle r="1"/></g></svg>', { ...ALL, beautify: true }).join('|') ===
        '<svg>|  <g>|    <circle r="1"/>|  </g>|</svg>',
    'pretty print indents',
);
console.assert(
    optimizeSvg(SAMPLE_EXPORT, { ...ALL, xmlDeclaration: false })[0]?.startsWith(
        '<?xml version="1.0"',
    ),
    'the XML declaration keeps its version',
);
console.assert(
    optimizeSvg(
        '<svg><path d="M1.004.5"/><text>a <tspan>b</tspan> <tspan>c</tspan></text></svg>',
        ALL,
    )[0] === '<svg><path d="M1 0.5"/><text>a <tspan>b</tspan> <tspan>c</tspan></text></svg>',
    'numbers stay apart and spaces between words stay',
);
