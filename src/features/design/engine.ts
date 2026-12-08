import type { CSSProperties } from 'react';
import { escapeHtml } from '@/features/json/engine/types';
import { parseXml, type XmlElement } from '@/features/json/engine/xml';
import { cssColor } from './values';
import { codeSvg } from '@/features/json/download/images';
import type { Language } from '@/features/json/engine/highlight';
import {
    gradientCss,
    gradientImage,
    LUMINANCE,
    mesh,
    noise,
    pattern,
    simulate,
    svgDocument,
    type GradientAsset,
} from './drawing';
import { DESIGN_SPECS, type DesignSlug, type DesignValues } from './specs';

export interface DesignResult {
    output: string;
    language: 'css' | 'text' | 'xml';
    style?: CSSProperties;
    stage?: CSSProperties;
    text?: string;
    heading?: string;
    headingStyle?: CSSProperties;
    button?: boolean;
    svg?: string;
    gradient?: GradientAsset;
    swatches?: { original: string; simulated: string }[];
    rows?: [string, string][];
}

const rounded = (value: number) => String(Number(value.toFixed(4)));
const px = (value: number) => rounded(value) + 'px';
const declaration = (style: CSSProperties) =>
    Object.entries(style)
        .map(
            ([k, value]) =>
                '  ' +
                k.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()) +
                ': ' +
                value +
                ';',
        )
        .join('\n');
const rule = (selector: string, style: CSSProperties) =>
    selector + ' {\n' + declaration(style) + '\n}';
const css = (
    style: CSSProperties,
    selector = '.preview',
    extra: Partial<DesignResult> = {},
): DesignResult => ({ language: 'css', output: rule(selector, style), style, ...extra });
const report = (rows: [string, string][], extra: Partial<DesignResult> = {}): DesignResult => ({
    language: 'text',
    output: rows.map(([label, value]) => label + ': ' + value).join('\n'),
    rows,
    ...extra,
});
const rgba = ({ rgb: { r, g, b } }: ReturnType<typeof cssColor>, a: number) =>
    'rgb(' + r + ' ' + g + ' ' + b + ' / ' + a + '%)';
const hex = (values: number[]) =>
    '#' + values.map((value) => value.toString(16).padStart(2, '0')).join('');
const alphaHex = ({ hex: color, alpha }: ReturnType<typeof cssColor>) =>
    alpha === 1
        ? color
        : color +
          Math.round(alpha * 255)
              .toString(16)
              .padStart(2, '0');

function svgReport(source: string) {
    const parsed = parseXml(source);
    if (!parsed.ok)
        throw new Error(parsed.empty ? 'Paste or import an SVG.' : parsed.error.message);
    const { root } = parsed.doc;
    if (root.name.split(':').at(-1) !== 'svg') throw new Error('The root element must be SVG.');
    const counts = new Map<string, number>();
    const features = new Set<string>();
    const pending = [root];
    while (pending.length) {
        const node = pending.pop() as XmlElement;
        const tag = node.name.split(':').at(-1) ?? node.name;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
        if (['script', 'foreignObject', 'iframe', 'object', 'embed'].includes(tag))
            features.add('<' + tag + '>');
        if (node.attrs.some(({ name }) => /^on/i.test(name))) features.add('Event handlers');
        if (
            node.attrs.some(
                ({ name, value }) => /(?:^|:)href$/i.test(name) && !value.trim().startsWith('#'),
            )
        )
            features.add('External or embedded links');
        if (
            tag === 'style' ||
            node.attrs.some(({ name, value }) => name === 'style' || /\burl\(/i.test(value))
        )
            features.add('CSS or resource references');
        for (const child of node.children) if (child.type === 'element') pending.push(child);
    }
    if (parsed.doc.before.some(({ type }) => type === 'doctype')) features.add('DOCTYPE');
    const get = (name: string) => root.attrs.find((attr) => attr.name === name)?.value ?? 'Not set';
    return report(
        [
            ['Width', get('width')],
            ['Height', get('height')],
            ['viewBox', get('viewBox')],
            ['Elements', String([...counts.values()].reduce((sum, count) => sum + count, 0))],
            ['Bytes', String(new TextEncoder().encode(source).length)],
            ['Markup to review', [...features].join(', ') || 'None detected'],
            ...[...counts].map(([tag, count]): [string, string] => [
                '<' + tag + '>',
                String(count),
            ]),
        ],
        { svg: source },
    );
}

export function readDesignValues(task: DesignSlug, input: DesignValues) {
    const values: DesignValues = {};
    for (const field of DESIGN_SPECS[task].fields) {
        const value = input[field.key] ?? field.initial;
        if (field.kind === 'number') {
            if (
                typeof value !== 'number' ||
                !Number.isFinite(value) ||
                value < field.min ||
                value > field.max ||
                (field.step === 1 && !Number.isInteger(value))
            )
                throw new Error(
                    field.label +
                        ' must be between ' +
                        field.min +
                        ' and ' +
                        field.max +
                        (field.step === 1 ? ' and use a whole number.' : '.'),
                );
        } else if (
            typeof value !== 'string' ||
            value.length > (field.kind === 'choice' ? 100 : (field.max ?? 100)) ||
            (field.kind === 'choice' && !field.choices.includes(value))
        ) {
            throw new Error('Check ' + field.label.toLowerCase() + '.');
        }
        if (field.kind === 'color') cssColor(String(value), field.label);
        values[field.key] = value;
    }
    return values;
}

export function runDesign(slug: DesignSlug, input: DesignValues): DesignResult {
    const v = readDesignValues(slug, input);
    const n = (key: string) => Number(v[key]);
    const s = (key: string) => String(v[key]);
    const col = (key: string) => cssColor(s(key));
    const color = (key: string) => alphaHex(col(key));
    const stops = () => [
        { color: color('primary'), position: 0 },
        { color: color('middle'), position: n('midpoint') || 50 },
        { color: color('secondary'), position: 100 },
    ];
    switch (slug) {
        case 'contrast': {
            const fg = col('foreground'),
                bg = col('background');
            const over = (front: typeof fg, back: number[]) =>
                (['r', 'g', 'b'] as const).map((key, index) =>
                    Math.round(front.rgb[key] * front.alpha + back[index] * (1 - front.alpha)),
                );
            const under = over(bg, [255, 255, 255]);
            const overlaid = over(fg, under);
            const lum = ([r, g, b]: number[]) =>
                0.2126 * LUMINANCE[r] + 0.7152 * LUMINANCE[g] + 0.0722 * LUMINANCE[b];
            const baseLum = lum(under);
            const compare = (channels: number[]) => {
                const light = lum(channels);
                return (Math.max(baseLum, light) + 0.05) / (Math.min(baseLum, light) + 0.05);
            };
            const ratio = compare(overlaid);
            const verdict = (limit: number) => (ratio >= limit ? 'Pass' : 'Fail');
            const suggest = (limit: number) => {
                if (ratio >= limit) return hex(overlaid);
                const options = [0, 255]
                    .flatMap((channel) => {
                        if (compare([channel, channel, channel]) < limit) return [];
                        const mix = (amount: number) =>
                            overlaid.map((value) => Math.round(value + amount * (channel - value)));
                        let lo = 0,
                            hi = 1;
                        for (let i = 0; i < 16; i++) {
                            const mid = (lo + hi) / 2;
                            if (compare(mix(mid)) >= limit) hi = mid;
                            else lo = mid;
                        }
                        const candidate = mix(hi);
                        return [
                            {
                                candidate,
                                distance: candidate.reduce(
                                    (sum, value, index) => sum + (value - overlaid[index]) ** 2,
                                    0,
                                ),
                            },
                        ];
                    })
                    .sort((a, b) => a.distance - b.distance);
                return options[0] ? hex(options[0].candidate) : 'Change the background color';
            };
            const large = n('size') >= (s('weight') === 'bold' ? 18.67 : 24);
            return report(
                [
                    ['Contrast', ratio.toFixed(2) + ':1'],
                    ['AA normal text', verdict(4.5)],
                    ['AAA normal text', verdict(7)],
                    ['AA large text / UI', verdict(3)],
                    ['AAA large text', verdict(4.5)],
                    ['Preview text · AA', verdict(large ? 3 : 4.5)],
                    ['Suggested text · AA', suggest(4.5)],
                    ['Suggested text · AAA', suggest(7)],
                ],
                {
                    text: 'Readable text',
                    stage: { background: '#ffffff' },
                    style: {
                        color: color('foreground'),
                        background: color('background'),
                        fontSize: px(n('size')),
                        fontWeight: s('weight') === 'bold' ? 700 : 400,
                    },
                },
            );
        }
        case 'type-scale':
        case 'golden-ratio':
        case 'spacing': {
            const golden = (1 + Math.sqrt(5)) / 2;
            const root = n('root') || 16;
            const scales = Array.from({ length: n('steps') }, (_, index) =>
                slug === 'spacing'
                    ? n('base') * (index + 1)
                    : n('base') * (slug === 'golden-ratio' ? golden : n('ratio')) ** index,
            );
            const prefix = slug === 'spacing' ? 'space' : 'text';
            const rows: [string, string][] = scales.map((value, index) => [
                '--' + prefix + '-' + (index + 1),
                rounded(value / root) + 'rem',
            ]);
            const output =
                ':root {\n' +
                rows.map(([key, value]) => '  ' + key + ': ' + value + ';').join('\n') +
                '\n}';
            if (slug === 'spacing') {
                const size = n('value') * (s('unit') === 'rem' ? root : 1);
                rows.unshift(['Converted', px(size) + ' · ' + rounded(size / root) + 'rem']);
            } else if (slug === 'golden-ratio') {
                const long = n('base') / golden;
                rows.unshift(['Long side', px(long)], ['Short side', px(n('base') - long)]);
            }
            return {
                language: 'css',
                output,
                rows,
                ...(slug === 'type-scale' && {
                    text: s('sample'),
                    style: { fontSize: px(Math.min(56, scales.at(-1) ?? n('base'))) },
                }),
            };
        }
        case 'font-pairing': {
            const family = (value: string) => (value.includes(' ') ? '"' + value + '"' : value);
            const headingStyle = {
                fontFamily: family(s('heading')),
                fontSize: px(n('headingSize')),
            };
            const style = { fontFamily: family(s('body')), fontSize: px(n('bodySize')) };
            return {
                language: 'css',
                output: rule('.heading', headingStyle) + '\n\n' + rule('.body', style),
                heading: s('headingText'),
                headingStyle,
                text: s('sample'),
                style,
            };
        }
        case 'font-preview':
            return report([['Font size', px(n('size'))]], {
                style: {
                    color: color('foreground'),
                    background: color('background'),
                    fontSize: px(n('size')),
                },
                text: s('sample'),
            });
        case 'color-blindness': {
            const apply = simulate(s('vision'), n('strength'));
            const swatches = s('palette')
                .split(/[\s,]+/)
                .filter(Boolean)
                .slice(0, 32)
                .map((value) => {
                    const {
                        rgb: { r, g, b },
                        hex: original,
                    } = cssColor(value, 'Palette');
                    return { original, simulated: hex(apply(r, g, b)) };
                });
            if (!swatches.length) throw new Error('Enter at least one hex color.');
            return report(
                swatches.map(({ original, simulated }) => [original, simulated]),
                { swatches },
            );
        }
        case 'gradient': {
            const points = stops();
            points[1].position = n('midpoint');
            return css({ background: gradientCss(s('kind'), n('angle'), points) }, '.gradient', {
                gradient: {
                    kind: s('kind'),
                    angle: n('angle'),
                    stops: points,
                    width: n('width'),
                    height: n('height'),
                },
            });
        }
        case 'shadow':
        case 'text-shadow': {
            const inset = s('placement') === 'inset' ? 'inset ' : '';
            const layers = Array.from({ length: n('layers') }, (_, index) => {
                const depth = (index + 1) / n('layers');
                const blur = ['3D', 'hard'].includes(s('style')) ? 0 : n('blur') * depth;
                const offsets = [px(n('x') * depth), px(n('y') * depth), px(blur)];
                if (slug === 'shadow') offsets.push(px(n('spread') * depth));
                return (
                    inset +
                    offsets.join(' ') +
                    ' ' +
                    rgba(col('ink'), n('opacity') / (s('style') === '3D' ? 1 : n('layers')))
                );
            }).join(', ');
            return slug === 'shadow'
                ? css({ boxShadow: layers, background: '#ffffff', borderRadius: '16px' })
                : css(
                      { textShadow: layers, color: color('foreground'), fontSize: px(n('size')) },
                      '.text',
                      // A white stage, so the chosen text colour reads in dark mode too
                      { text: s('sample'), stage: { background: '#ffffff' } },
                  );
        }
        case 'border-radius': {
            const values = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft']
                .map((key) => n(key) + s('unit'))
                .join(' ');
            return css({ borderRadius: values, background: color('primary') });
        }
        case 'glassmorphism':
            return css(
                {
                    background: rgba(col('background'), n('opacity')),
                    backdropFilter: 'blur(' + px(n('blur')) + ')',
                    border: '1px solid ' + rgba(col('background'), n('border')),
                    borderRadius: px(n('radius')),
                },
                '.glass',
                {
                    stage: {
                        background: gradientCss('linear', 135, [
                            { color: color('primary'), position: 0 },
                            { color: color('secondary'), position: 100 },
                        ]),
                    },
                    text: 'Frosted glass',
                },
            );
        case 'neumorphism': {
            const surface = color('surface');
            const {
                rgb: { r, g, b },
            } = col('surface');
            const tint = (value: number) =>
                hex(
                    [r, g, b].map((channel) =>
                        Math.round(channel + ((value - channel) * n('intensity')) / 100),
                    ),
                );
            const light = tint(255),
                dark = tint(0);
            const inset = s('style') === 'pressed' ? 'inset ' : '';
            const d = n('distance'),
                bSize = px(n('blur'));
            const concave = s('style') === 'concave',
                curved = concave || s('style') === 'convex';
            return css(
                {
                    background: curved
                        ? 'linear-gradient(145deg, ' +
                          (concave ? [dark, light] : [light, dark]).join(', ') +
                          ')'
                        : surface,
                    boxShadow:
                        inset +
                        [px(d), px(d), bSize, dark].join(' ') +
                        ', ' +
                        inset +
                        [px(-d), px(-d), bSize, light].join(' '),
                    borderRadius: px(n('radius')),
                },
                '.surface',
                { stage: { background: surface } },
            );
        }
        case 'neo-brutalism':
        case 'button': {
            const neo = slug === 'neo-brutalism' || s('style') === 'neo-brutal';
            const outline = s('style') === 'outline';
            const fill = slug === 'neo-brutalism' ? color('surface') : color('primary');
            const offset = v.offset === undefined ? 5 : n('offset');
            const ink = neo && slug === 'button' ? '#0f172a' : color('foreground');
            const style: CSSProperties = {
                background: outline
                    ? 'transparent'
                    : s('style') === 'soft'
                      ? rgba(col('primary'), 18)
                      : fill,
                color: outline || s('style') === 'soft' ? fill : ink,
                border: neo
                    ? (n('border') || 3) + 'px solid ' + ink
                    : outline
                      ? '2px solid ' + fill
                      : '0',
                borderRadius: px(n('radius')),
                padding:
                    (v.vertical ? px(n('vertical')) : '12px') +
                    ' ' +
                    (v.horizontal ? px(n('horizontal')) : '24px'),
                boxShadow: neo ? px(offset) + ' ' + px(offset) + ' 0 ' + ink : 'none',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'transform 120ms ease, filter 120ms ease',
            };
            const result = css(style, '.button', { text: s('label'), button: true });
            const active = neo
                ? {
                      transform: 'translate(' + px(offset) + ', ' + px(offset) + ')',
                      boxShadow: 'none',
                  }
                : { transform: 'translateY(1px)' };
            result.output +=
                '\n\n' +
                rule('.button:hover', { filter: 'brightness(0.94)' }) +
                '\n\n' +
                rule('.button:active', active) +
                '\n\n' +
                rule('.button:focus-visible', {
                    outline: '2px solid currentColor',
                    outlineOffset: '3px',
                });
            return result;
        }
        case 'blob': {
            const values = Array.from({ length: 8 }, (_, index) => n('radius' + index) + '%');
            return css(
                {
                    borderRadius: values.slice(0, 4).join(' ') + ' / ' + values.slice(4).join(' '),
                    background: color('primary'),
                },
                '.blob',
            );
        }
        case 'clamp':
        case 'responsive-font': {
            if (n('from') >= n('to'))
                throw new Error('Maximum viewport must exceed minimum viewport.');
            const small = n('small'),
                large = n('large'),
                root = n('root');
            const slope = (large - small) / (n('to') - n('from'));
            const intercept = (small - n('from') * slope) / root;
            const unit = 'rem';
            const formula =
                'clamp(' +
                rounded(Math.min(small, large) / root) +
                unit +
                ', calc(' +
                rounded(intercept) +
                unit +
                (slope < 0 ? ' - ' : ' + ') +
                rounded(Math.abs(slope * 100)) +
                'vw), ' +
                rounded(Math.max(small, large) / root) +
                unit +
                ')';
            const view = slug === 'responsive-font' ? n('viewport') : (n('from') + n('to')) / 2;
            const preview =
                small + slope * (Math.min(n('to'), Math.max(n('from'), view)) - n('from'));
            return css({ fontSize: formula }, '.fluid', {
                ...(slug === 'responsive-font' && {
                    text: s('sample'),
                    style: { fontSize: px(Math.min(144, preview)) },
                }),
                rows: [['At ' + px(view), px(preview)]],
            });
        }
        case 'grid': {
            const step = n('base'),
                value = n('value');
            const down = Math.floor(value / step),
                up = Math.ceil(value / step);
            return report([
                ['Nearest', px(Math.round(value / step) * step)],
                ['Round down', px(down * step)],
                ['Round up', px(up * step)],
                ...Array.from({ length: n('steps') }, (_, index): [string, string] => [
                    'Step ' + (Math.max(0, down - 2) + index),
                    px((Math.max(0, down - 2) + index) * step),
                ]),
            ]);
        }
        case 'aspect-ratio': {
            const width = n('width'),
                height = n('height'),
                target = n('target');
            const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
            const divisor = gcd(width, height);
            return report([
                ['Aspect ratio', width / divisor + ':' + height / divisor],
                ['Scaled width', px(s('axis') === 'width' ? target : (target * width) / height)],
                ['Scaled height', px(s('axis') === 'height' ? target : (target * height) / width)],
            ]);
        }
        case 'dpi': {
            const inches = s('unit') === 'inches' ? 1 : 2.54;
            const unit = s('unit') === 'inches' ? ' in' : ' cm';
            if (s('mode') === 'pixels')
                return report([
                    ['Width', px(Math.round((n('printWidth') * n('dpi')) / inches))],
                    ['Height', px(Math.round((n('printHeight') * n('dpi')) / inches))],
                ]);
            if (s('mode') === 'DPI')
                return report([
                    ['Horizontal DPI', rounded((n('width') * inches) / n('printWidth'))],
                    ['Vertical DPI', rounded((n('height') * inches) / n('printHeight'))],
                ]);
            return report([
                ['Print width', rounded((n('width') * inches) / n('dpi')) + unit],
                ['Print height', rounded((n('height') * inches) / n('dpi')) + unit],
            ]);
        }
        case 'background':
        case 'mesh-gradient':
        case 'pattern':
        case 'css-pattern':
        case 'noise-texture':
        case 'css-noise': {
            const width = n('width') || 160,
                height = n('height') || 160;
            const variant = slug === 'background' ? s('style') : slug;
            if (variant === 'mesh' || variant === 'mesh-gradient') {
                const colors = [
                    color('primary'),
                    color('middle'),
                    color('secondary'),
                    v.fourth ? color('fourth') : color('background'),
                ];
                const out = mesh(
                    width,
                    height,
                    colors,
                    n('spread') || 85,
                    v.position === undefined ? 20 : n('position'),
                );
                return css({ background: out.css }, '.background', { svg: out.svg });
            }
            if (variant === 'gradient')
                return css(
                    { background: gradientCss('linear', n('angle'), stops()) },
                    '.background',
                    { svg: gradientImage(width, height, n('angle'), stops()) },
                );
            if (['pattern', 'css-pattern'].includes(variant)) {
                const foreground = color(v.foreground ? 'foreground' : 'primary');
                const out = pattern(
                    width,
                    height,
                    s('pattern'),
                    foreground,
                    color('background'),
                    n('cell') || 32,
                    n('weight') || 2,
                    n('angle'),
                );
                return css(
                    {
                        backgroundColor: color('background'),
                        backgroundImage: out.css,
                        backgroundSize: out.size,
                        backgroundPosition: out.position,
                    },
                    '.pattern',
                    variant === 'css-pattern' ? {} : { svg: out.image },
                );
            }
            const texture = noise(
                width,
                height,
                n('seed'),
                n('opacity'),
                n('frequency'),
                color('background'),
            );
            return css(
                {
                    backgroundImage:
                        'url("data:image/svg+xml,' + encodeURIComponent(texture) + '")',
                },
                '.texture',
                { svg: texture },
            );
        }
        case 'svg-inspector':
        case 'svg-to-png':
            return svgReport(s('source'));
        case 'letter-favicon':
        case 'placeholder': {
            const icon = slug === 'letter-favicon';
            const width = icon ? 512 : n('width'),
                height = icon ? 512 : n('height');
            const label = s('label') || (icon ? '' : width + ' × ' + height);
            const size = icon ? (width * n('size')) / 100 : n('size');
            const svg = svgDocument(
                width,
                height,
                '<rect width="100%" height="100%" rx="' +
                    (icon ? (width * n('radius')) / 100 : 0) +
                    '" fill="' +
                    color('background') +
                    '"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="' +
                    size +
                    '" font-weight="600" fill="' +
                    color('foreground') +
                    '">' +
                    escapeHtml(label) +
                    '</text>',
            );
            return { output: svg, language: 'xml', svg };
        }
        case 'code-image': {
            if (!s('source').trim()) throw new Error('Type or paste code to make a screenshot.');
            const svg = codeSvg(
                s('source'),
                s('language') as Language,
                s('filename'),
                s('theme') === 'dark',
            );
            return { output: svg, language: 'xml', svg };
        }
        case 'sprite-sheet':
            return report([
                ['Columns', s('columns')],
                ['Padding', px(n('padding'))],
            ]);
    }
}
