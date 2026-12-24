import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import { defineTool, ToolError } from '@/tools/define';
import { imageOptions, reading, type Options } from '@/tools/images/options';

type Drawing = { width: number; height: number; svg: string; rule: [string, string[]] };

const COLOR =
    /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl)a?\([\d\s.,%/deg-]+\)|(hwb|lab|lch|oklab|oklch)\([\d\s.,%/deg-]+\)|[a-z]{3,20})$/i;

const isColor = (color: string) =>
    COLOR.test(color) && (typeof CSS === 'undefined' || CSS.supports('color', color));

const colorOf = (o: Options, key: string) => {
    const color = o.s(key).trim();
    if (!isColor(color))
        throw new ToolError('Check the colors', 'Use a color such as #6366f1 or white.');
    return color;
};

const escaped = (text: string) =>
    text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`).replace(/[^\P{Cc}\s]/gu, '');

const document = (width: number, height: number, body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

const FULL = '<rect width="100%" height="100%"';
const dataUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const sizeOf = (o: Options) => ({
    width: Math.round(o.n('width')),
    height: Math.round(o.n('height')),
});

function mesh(o: Options, last: string): Drawing {
    const { width, height } = sizeOf(o);
    const spread = o.n('spread') || 85;
    const inset = o.values.position === undefined ? 20 : o.n('position');
    const far = 100 - inset;
    const spots = [
        [inset, inset],
        [far, inset],
        [inset, far],
        [far, far],
    ].map(([x = 0, y = 0], index) => ({
        x,
        y,
        color: colorOf(o, ['primary', 'middle', 'secondary', last][index] ?? last),
    }));
    const base = colorOf(o, last);
    const reach = (Math.hypot(width * far, height * far) / 100) * (spread / 100);
    const layers = spots.map(
        ({ x, y, color }) =>
            `radial-gradient(circle at ${x}% ${y}%, ${color} 0%, transparent ${spread}%)`,
    );
    const defs = spots
        .map(
            ({ x, y, color }, index) =>
                `<radialGradient id="spot${index}" gradientUnits="userSpaceOnUse" cx="${(x * width) / 100}" cy="${(y * height) / 100}" r="${reach}"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
        )
        .join('');
    const rects = spots.map((_, index) => `${FULL} fill="url(#spot${index})"/>`).reverse();
    return {
        width,
        height,
        svg: document(
            width,
            height,
            `<defs>${defs}</defs>${FULL} fill="${base}"/>${rects.join('')}`,
        ),
        rule: ['.background', [`background: ${[...layers, base].join(', ')};`]],
    };
}

function gradient(o: Options): Drawing {
    const { width, height } = sizeOf(o);
    const angle = o.n('angle');
    const stops = ['primary', 'middle', 'secondary'].map((key, index) => ({
        color: colorOf(o, key),
        at: index * 50,
    }));
    const turn = ((angle - 90) * Math.PI) / 180;
    const x = Math.cos(turn);
    const y = Math.sin(turn);
    const half = (Math.abs(width * x) + Math.abs(height * y)) / 2;
    const marks = stops
        .map(({ color, at }) => `<stop offset="${at}%" stop-color="${color}"/>`)
        .join('');
    return {
        width,
        height,
        svg: document(
            width,
            height,
            `<defs><linearGradient id="gradient" gradientUnits="userSpaceOnUse" x1="${width / 2 - half * x}" y1="${height / 2 - half * y}" x2="${width / 2 + half * x}" y2="${height / 2 + half * y}">${marks}</linearGradient></defs>${FULL} fill="url(#gradient)"/>`,
        ),
        rule: [
            '.background',
            [
                `background: linear-gradient(${angle}deg, ${stops.map(({ color, at }) => `${color} ${at}%`).join(', ')});`,
            ],
        ],
    };
}

function pattern(o: Options, inkKey: string): Drawing {
    const width = Math.round(o.n('width')) || 640;
    const height = Math.round(o.n('height')) || 400;
    const kind = o.s('pattern');
    const ink = colorOf(o, inkKey);
    const paper = colorOf(o, 'background');
    const cell = o.n('cell') || 32;
    const angle = o.n('angle');
    const half = cell / 2;
    const line = Math.min(o.n('weight') || 2, half);
    const drawn: Record<string, { tile: string; css: string }> = {
        dots: {
            tile: `<circle cx="${half}" cy="${half}" r="${line}" fill="${ink}"/>`,
            css: `radial-gradient(circle, ${ink} ${line}px, transparent ${line + 0.5}px)`,
        },
        grid: {
            tile: `<path d="M0 0H${cell}V${line}H${line}V${cell}H0Z" fill="${ink}"/>`,
            css: `linear-gradient(${ink} ${line}px, transparent 0), linear-gradient(90deg, ${ink} ${line}px, transparent 0)`,
        },
        stripes: {
            tile: `<rect width="${line}" height="${cell}" fill="${ink}"/>`,
            css: `repeating-linear-gradient(${angle}deg, ${ink} 0 ${line}px, ${paper} ${line}px ${cell}px)`,
        },
        checks: {
            tile: `<path d="M${half} 0H${cell}V${half}H${half}ZM0 ${half}H${half}V${cell}H0Z" fill="${ink}"/>`,
            css: `conic-gradient(from 0deg, ${ink} 25%, ${paper} 0 50%, ${ink} 0 75%, ${paper} 0)`,
        },
        diamonds: {
            tile: `<path d="M0 0L${half} ${half}L0 ${cell}ZM${cell} 0L${half} ${half}L${cell} ${cell}Z" fill="${ink}"/>`,
            css: `conic-gradient(from 45deg, ${ink} 25%, ${paper} 0 50%, ${ink} 0 75%, ${paper} 0)`,
        },
    };
    const wave = `<path d="M${-half} ${half}Q${-cell / 4} ${cell} 0 ${half}T${half} ${half}T${cell} ${half}T${cell * 1.5} ${half}" fill="none" stroke="${ink}" stroke-width="${line}"/>`;
    const { tile, css } = drawn[kind] ?? { tile: wave, css: dataUrl(document(cell, cell, wave)) };
    const turn = kind === 'stripes' ? ` patternTransform="rotate(${angle - 90})"` : '';
    return {
        width,
        height,
        svg: document(
            width,
            height,
            `<defs><pattern id="tile" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse"${turn}>${tile}</pattern></defs>${FULL} fill="${paper}"/>${FULL} fill="url(#tile)"/>`,
        ),
        rule: [
            '.pattern',
            [
                `background-color: ${paper};`,
                `background-image: ${css};`,
                `background-size: ${kind === 'stripes' ? 'auto' : `${cell}px ${cell}px`};`,
                'background-position: 0 0;',
            ],
        ],
    };
}

function noise(o: Options): Drawing {
    const { width, height } = sizeOf(o);
    const svg = document(
        width,
        height,
        `<defs><filter id="noise"><feTurbulence type="fractalNoise" baseFrequency="${(o.n('frequency') / 100).toFixed(2)}" numOctaves="3" seed="${Math.round(o.n('seed'))}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs>${FULL} fill="${colorOf(o, 'background')}"/>${FULL} filter="url(#noise)" opacity="${o.n('opacity') / 100}"/>`,
    );
    return { width, height, svg, rule: ['.texture', [`background-image: ${dataUrl(svg)};`]] };
}

function lettered(o: Options, icon: boolean): Drawing {
    const { width, height } = icon ? { width: 512, height: 512 } : sizeOf(o);
    const label = o.s('label').trim() || (icon ? '' : `${width} × ${height}`);
    if (!label) throw new ToolError('Type a letter or emoji', 'It is drawn in the icon.');
    const size = icon ? (width * o.n('size')) / 100 : o.n('size');
    const radius = icon ? (width * o.n('radius')) / 100 : 0;
    return {
        width,
        height,
        svg: document(
            width,
            height,
            `${FULL} rx="${radius}" fill="${colorOf(o, 'background')}"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="${size}" font-weight="600" fill="${colorOf(o, 'foreground')}">${escaped(label)}</text>`,
        ),
        rule: ['', []],
    };
}

const STYLES: Record<string, (o: Options) => Drawing> = {
    mesh: (o) => mesh(o, 'background'),
    gradient,
    pattern: (o) => pattern(o, 'primary'),
    noise,
};

const DRAWERS: Record<string, { slug: string; draw: (o: Options) => Drawing; code?: 'svg' }> = {
    'background-generator': {
        slug: 'background',
        draw: (o) => (STYLES[o.s('style')] ?? gradient)(o),
    },
    'mesh-gradient-generator': { slug: 'mesh-gradient', draw: (o) => mesh(o, 'fourth') },
    'pattern-generator': { slug: 'pattern', draw: (o) => pattern(o, 'foreground') },
    'css-pattern-generator': { slug: 'css-pattern', draw: (o) => pattern(o, 'foreground') },
    'noise-texture-generator': { slug: 'noise-texture', draw: noise },
    'letter-emoji-favicon': {
        slug: 'letter-favicon',
        draw: (o) => lettered(o, true),
        code: 'svg',
    },
    'placeholder-image': { slug: 'placeholder', draw: (o) => lettered(o, false), code: 'svg' },
};

export const isDesignPicture = (id: string) => Object.hasOwn(DRAWERS, id);

export function designPicture(id: string, values: Record<string, unknown>) {
    const drawing = DRAWERS[id]?.draw(reading(values));
    if (!drawing) throw new ToolError('Unknown design tool', id);
    return drawing;
}

const EXTENSIONS: Record<string, string[]> = {
    'css-pattern-generator': ['CSS'],
    'letter-emoji-favicon': ['ZIP', 'ICO', 'PNG', 'SVG'],
    'placeholder-image': ['PNG', 'JPEG', 'WebP', 'SVG'],
};

export const designTools = Object.entries(DRAWERS).map(([id, { slug, code }]) =>
    defineTool<ReturnType<typeof imageOptions>, unknown, string>({
        id,
        description: (DESCRIPTIONS as Record<string, string>)[id] ?? '',
        input: 'none',
        output: code ? 'image' : 'text',
        options: imageOptions(id),
        run: (_, values) => {
            const { svg, rule } = designPicture(id, values);
            return code ? svg : `${rule[0]} {\n${rule[1].map((line) => `  ${line}`).join('\n')}\n}`;
        },
        summary: (_, values) => {
            if (id === 'css-pattern-generator') return ['CSS background'];
            const { width, height } = designPicture(id, values);
            return [`${width} × ${height} px`];
        },
        downloads: EXTENSIONS[id] ?? ['PNG', 'JPEG', 'WebP', 'SVG', 'CSS'],
        emailText: (text) => text,
        effects: 'none',
        runsIn: 'page',
        api: { group: 'design', slug },
        examples: [],
    }),
);

console.assert(
    !lettered(
        reading({ label: '<b>', size: 50, background: '#fff', foreground: '#000' }),
        true,
    ).svg.includes('<b>'),
    'typed text is never read as SVG',
);
