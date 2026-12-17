import type { CSSProperties } from 'react';

export type DesignLook = {
    frame?: CSSProperties;
    box: CSSProperties;
    text?: string;
    swatches?: string[];
    bars?: number[];
    lines?: { text: string; size: number }[];
    css?: string[];
};

type Get = (key: string) => unknown;

const SAMPLE = 'The quick brown fox jumps over the lazy dog.';

function hexAlpha(hex: string, percent: number) {
    const value = Math.round(Math.min(100, Math.max(0, percent)) * 2.55)
        .toString(16)
        .padStart(2, '0');
    return /^#[0-9a-f]{6}$/i.test(hex) ? hex + value : hex;
}

function mix(hex: string, to: number, amount: number) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const parts = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
    return (
        '#' +
        parts
            .map((part) =>
                Math.round(part + (to - part) * amount)
                    .toString(16)
                    .padStart(2, '0'),
            )
            .join('')
    );
}

const UNITLESS = new Set(['fontWeight', 'opacity', 'zIndex', 'lineHeight', 'flex']);

export function cssLines(style: CSSProperties, keys: (keyof CSSProperties)[]) {
    return keys
        .filter((key) => style[key] !== undefined)
        .map((key) => {
            const value = style[key];
            const shown =
                typeof value === 'number' && !UNITLESS.has(key) ? `${value}px` : String(value);
            return `${key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())}: ${shown};`;
        });
}

function hueTurn(hex: string, degrees: number) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map(
        (index) => parseInt(hex.slice(index, index + 2), 16) / 255,
    );
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const h = !d
        ? 0
        : max === r
          ? ((g - b) / d + 6) % 6
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4;
    const turned = (((h * 60 + degrees) % 360) + 360) % 360;
    const rgb = parseColor(`hsl(${turned} ${s * 100}% ${l * 100}%)`) ?? [0, 0, 0];
    return '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('');
}

const PALETTE_TURNS: Record<string, number[]> = {
    analogous: [-30, -15, 0, 15, 30],
    complementary: [0, 180],
    triadic: [0, 120, 240],
    'split-complementary': [0, 150, 210],
    tetradic: [0, 90, 180, 270],
};

function palette(base: string, mode: string) {
    const turns = PALETTE_TURNS[mode];
    if (turns) return turns.map((degrees) => hueTurn(base, degrees));
    if (mode === 'tints') return [0, 0.15, 0.3, 0.45, 0.6, 0.75].map((x) => mix(base, 255, x));
    if (mode === 'darker') return [0, 0.15, 0.3, 0.45, 0.6, 0.75].map((x) => mix(base, 0, x));
    return [0.8, 0.6, 0.4, 0.2, 0, 0.2, 0.4, 0.6, 0.8].map((amount, index) =>
        mix(base, index < 4 ? 255 : 0, amount),
    );
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

function noise(frequency: number, opacity: number, seed = 0) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${frequency / 100}' numOctaves='3' seed='${seed}' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='${opacity / 100}'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function pattern(kind: string, ink: string, cell: number, weight: number, angle: number) {
    if (kind === 'stripes') {
        return {
            backgroundImage: `repeating-linear-gradient(${angle}deg, ${ink} 0 ${weight}px, transparent ${weight}px ${cell / 2}px)`,
        };
    }
    if (kind === 'grid') {
        return {
            backgroundImage: `linear-gradient(${ink} ${weight}px, transparent ${weight}px), linear-gradient(90deg, ${ink} ${weight}px, transparent ${weight}px)`,
            backgroundSize: `${cell}px ${cell}px`,
        };
    }
    return {
        backgroundImage: `radial-gradient(${ink} ${weight}px, transparent ${weight + 0.5}px)`,
        backgroundSize: `${cell}px ${cell}px`,
    };
}

function parseColor(value: string): [number, number, number] | undefined {
    const v = value.trim().toLowerCase();
    const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)?.[1];
    if (hex) {
        const full = hex.length === 3 ? [...hex].map((h) => h + h).join('') : hex;
        return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
    }
    const parts = /^(rgb|hsl)a?\(([^)]*)\)$/.exec(v);
    const numbers = (parts?.[2] ?? v)
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map((part) => parseFloat(part));
    if (numbers.length < 3 || numbers.slice(0, 3).some((x) => !Number.isFinite(x)))
        return undefined;
    const [a = 0, b = 0, d = 0] = numbers;
    if (parts?.[1] !== 'hsl')
        return [a, b, d].map((x) => Math.round(Math.min(255, Math.max(0, x)))) as [
            number,
            number,
            number,
        ];
    const s = b / 100;
    const l = d / 100;
    const k = (n: number) => (n + a / 30) % 12;
    const f = (n: number) =>
        l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [f(0), f(8), f(4)].map((x) => Math.round(x * 255)) as [number, number, number];
}

function colorFormats([r, g, b]: [number, number, number], alpha: number) {
    const hex = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    const l = (max + min) / 2;
    const d = max - min;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const [rn, gn, bn] = [r / 255, g / 255, b / 255];
    const h = !d
        ? 0
        : max === rn
          ? ((gn - bn) / d + 6) % 6
          : max === gn
            ? (bn - rn) / d + 2
            : (rn - gn) / d + 4;
    const a = alpha < 1 ? ` / ${Math.round(alpha * 100)}%` : '';
    return [
        `hex: ${hex}${
            alpha < 1
                ? Math.round(alpha * 255)
                      .toString(16)
                      .padStart(2, '0')
                : ''
        }`,
        `rgb: rgb(${r} ${g} ${b}${a})`,
        `hsl: hsl(${Math.round(h * 60)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${a})`,
    ];
}

export function designLook(id: string, get: Get): DesignLook | undefined {
    const text = (key: string, fallback: string) => {
        const value = get(key);
        return typeof value === 'string' && value.trim() ? value : fallback;
    };
    const num = (key: string, fallback: number) => {
        const value = Number(get(key));
        return Number.isFinite(value) && get(key) !== '' && get(key) !== undefined
            ? value
            : fallback;
    };
    const ratio = `${num('width', 1200)} / ${num('height', 630)}`;
    const wide: CSSProperties = { width: 420, aspectRatio: ratio, borderRadius: 12 };
    const primary = text('primary', '#6366f1');
    const secondary = text('secondary', '#22c55e');
    const middle = text('middle', '#f472b6');
    const fluid = (fallback: string) => {
        const small = num('small', 16);
        const large = num('large', 32);
        const from = num('from', 320);
        const to = num('to', 1440);
        const at = num('viewport', 880);
        const size = Math.min(
            large,
            Math.max(small, small + ((large - small) * (at - from)) / (to - from)),
        );
        const root = num('root', 16) || 16;
        const slope = (large - small) / (to - from || 1);
        const round = (value: number) => Math.round(value * 1000) / 1000;
        return {
            box: { padding: 24, borderRadius: 12, background: '#ffffff', color: '#0f172a' },
            lines: [{ text: text('sample', fallback), size: Math.round(size * 10) / 10 }],
            css: [
                `font-size: clamp(${round(small / root)}rem, ${round((small - slope * from) / root)}rem + ${round(slope * 100)}vw, ${round(large / root)}rem);`,
            ],
        };
    };
    switch (id) {
        case 'letter-emoji-favicon':
            return {
                box: {
                    width: 160,
                    height: 160,
                    display: 'grid',
                    placeItems: 'center',
                    background: text('background', '#ffffff'),
                    color: text('foreground', '#0f172a'),
                    borderRadius: `${num('radius', 30)}%`,
                    fontSize: (160 * num('size', 55)) / 100,
                    fontWeight: 700,
                    boxShadow: '0 1px 4px rgb(0 0 0 / 0.15)',
                },
                text: text('label', 'DT'),
            };
        case 'placeholder-image':
            return {
                box: {
                    ...wide,
                    display: 'grid',
                    placeItems: 'center',
                    background: text('background', '#ffffff'),
                    color: text('foreground', '#0f172a'),
                    fontSize: num('size', 32) / 2,
                    border: '1px solid #e2e8f0',
                },
                text: text('label', `${num('width', 1200)} × ${num('height', 630)}`),
            };
        case 'mesh-gradient-generator':
        case 'background-generator':
            if (id === 'background-generator' && text('style', 'mesh') === 'pattern') {
                return {
                    box: {
                        ...wide,
                        backgroundColor: text('background', '#ffffff'),
                        ...pattern(text('pattern', 'dots'), primary, 32, 2, num('angle', 120)),
                    },
                };
            }
            return {
                box: {
                    ...wide,
                    backgroundColor: primary,
                    backgroundImage: `radial-gradient(at 15% 20%, ${middle} 0, transparent 55%), radial-gradient(at 85% 25%, ${secondary} 0, transparent 55%), radial-gradient(at 70% 90%, ${text('fourth', primary)} 0, transparent 60%)`,
                },
            };
        case 'pattern-generator':
        case 'css-pattern-generator':
            return {
                box: {
                    ...wide,
                    backgroundColor: text('background', '#ffffff'),
                    border: '1px solid #e2e8f0',
                    ...pattern(
                        text('pattern', 'dots'),
                        text('foreground', '#0f172a'),
                        num('cell', 32),
                        num('weight', 2),
                        num('angle', 120),
                    ),
                },
            };
        case 'noise-texture-generator':
        case 'css-noise-generator': {
            const box: CSSProperties = {
                ...wide,
                backgroundColor: text('background', '#ffffff'),
                backgroundImage: noise(num('frequency', 65), num('opacity', 25), num('seed', 0)),
                border: '1px solid #e2e8f0',
            };
            return {
                box,
                css:
                    id === 'css-noise-generator'
                        ? cssLines(box, ['backgroundColor', 'backgroundImage'])
                        : undefined,
            };
        }
        case 'code-to-image': {
            const dark = text('theme', 'light') === 'dark';
            return {
                box: {
                    padding: '14px 18px 20px',
                    borderRadius: 12,
                    background: dark ? '#0f172a' : '#ffffff',
                    color: dark ? '#e2e8f0' : '#0f172a',
                    fontFamily: 'ui-monospace, monospace',
                    fontSize: 14,
                    whiteSpace: 'pre',
                    boxShadow: '0 14px 28px rgb(0 0 0 / 0.18)',
                },
                lines: [
                    { text: text('filename', 'example.js'), size: 11 },
                    { text: text('source', 'const message = "Hello, world!";'), size: 14 },
                ],
            };
        }
        case 'color-picker': {
            const typed = text('red-green-blue-hue-saturation-lightness', '').trim();
            const rgb = parseColor(typed) ??
                parseColor(text('any-css-color', '#6366f1')) ?? [99, 102, 241];
            const alpha = Math.min(100, Math.max(0, num('opacity', 100))) / 100;
            const formats = colorFormats(rgb, alpha);
            return {
                box: {
                    width: 200,
                    height: 200,
                    borderRadius: 16,
                    background: formats[1]?.replace(/^\w+: /, ''),
                    boxShadow: '0 1px 4px rgb(0 0 0 / 0.15)',
                },
                css:
                    typed && !parseColor(typed)
                        ? [...formats, `ignored: “${typed}” isn’t rgb(), hsl() or hex`]
                        : formats,
            };
        }
        case 'palette-generator': {
            const swatches = palette(primary, text('mode', 'shades'));
            return {
                box: {
                    display: 'flex',
                    borderRadius: 12,
                    overflow: 'hidden',
                    width: 460,
                    height: 120,
                },
                swatches,
                css: swatches.map((color, index) => `--palette-${index + 1}: ${color};`),
            };
        }
        case 'gradient-generator': {
            const stops = `${primary}, ${text('middle', '#8b5cf6')} ${num('midpoint', 50)}%, ${secondary}`;
            const box: CSSProperties = {
                ...wide,
                backgroundImage:
                    text('kind', 'linear') === 'radial'
                        ? `radial-gradient(circle, ${stops})`
                        : text('kind', 'linear') === 'conic'
                          ? `conic-gradient(from ${num('angle', 120)}deg, ${stops})`
                          : `linear-gradient(${num('angle', 120)}deg, ${stops})`,
            };
            return { box, css: cssLines(box, ['backgroundImage']) };
        }
        case 'border-radius': {
            const unit = text('unit', 'px');
            const box: CSSProperties = {
                width: 220,
                height: 160,
                background: primary,
                borderRadius: ['topLeft', 'topRight', 'bottomRight', 'bottomLeft']
                    .map((key) => `${num(key, 24)}${unit}`)
                    .join(' '),
            };
            return { box, css: cssLines(box, ['borderRadius']) };
        }
        case 'type-scale': {
            const base = num('base', 16);
            const step = num('ratio', 1.25);
            const root = num('root', 16) || 16;
            const count = Math.round(Math.min(12, Math.max(1, num('steps', 6))));
            const sizes = Array.from(
                { length: count },
                (_, index) => Math.round(base * step ** (count - 1 - index) * 10) / 10,
            );
            return {
                box: {
                    padding: 24,
                    borderRadius: 12,
                    background: '#ffffff',
                    color: '#0f172a',
                    maxWidth: 560,
                },
                lines: sizes.slice(0, 8).map((size) => ({
                    text: text('sample', SAMPLE),
                    size,
                })),
                css: sizes.map(
                    (size, index) => `--step-${count - 1 - index}: ${round3(size / root)}rem;`,
                ),
            };
        }
        case 'spacing-calculator': {
            const base = num('base', 4);
            const root = num('root', 16) || 16;
            const value = num('value', 16);
            const rem = text('unit', 'px') === 'rem';
            const px = rem ? value * root : value;
            const steps = Array.from(
                { length: Math.round(Math.min(12, Math.max(1, num('steps', 6)))) },
                (_, index) => base * 2 ** index,
            );
            return {
                box: {
                    display: 'grid',
                    gap: 8,
                    padding: 24,
                    borderRadius: 12,
                    background: '#ffffff',
                },
                bars: steps.slice(0, 10),
                css: [
                    `${round3(value)}${rem ? 'rem' : 'px'} = ${rem ? `${round3(px)}px` : `${round3(px / root)}rem`} · nearest grid step ${Math.max(base, Math.round(px / base) * base)}px`,
                    ...steps.map(
                        (size, index) => `--space-${index + 1}: ${round3(size / root)}rem;`,
                    ),
                ],
            };
        }
        case 'shadow-generator': {
            const count = Math.round(Math.min(12, Math.max(1, num('layers', 2))));
            const inset = text('placement', 'outside') === 'inset' ? 'inset ' : '';
            const ink = hexAlpha(text('ink', '#0f172a'), num('opacity', 25) / count);
            const box: CSSProperties = {
                width: 220,
                height: 160,
                borderRadius: 16,
                background: '#ffffff',
                boxShadow: Array.from({ length: count }, (_, index) => {
                    const part = (index + 1) / count;
                    const at = (key: string, fallback: number) =>
                        `${Math.round(num(key, fallback) * part * 10) / 10}px`;
                    return `${inset}${at('x', 0)} ${at('y', 12)} ${at('blur', 24)} ${at('spread', 0)} ${ink}`;
                }).join(', '),
            };
            return { box, css: cssLines(box, ['boxShadow']) };
        }
        case 'text-shadow-generator': {
            const count = Math.round(Math.min(12, Math.max(1, num('layers', 2))));
            const style = text('style', 'layered');
            const x = num('x', 0);
            const y = num('y', 12);
            const blur = num('blur', 24);
            const ink = text('ink', '#0f172a');
            const opacity = num('opacity', 25);
            const step = (value: number, index: number) =>
                `${Math.round(((value * (index + 1)) / count) * 10) / 10}px`;
            const shadow =
                style === 'hard'
                    ? `${x}px ${y}px 0 ${hexAlpha(ink, opacity)}`
                    : Array.from({ length: count }, (_, index) =>
                          style === '3D'
                              ? `${step(x, index)} ${step(y, index)} 0 ${hexAlpha(ink, opacity)}`
                              : `${step(x, index)} ${step(y, index)} ${step(blur, index)} ${hexAlpha(ink, opacity / count)}`,
                      ).join(', ');
            const box: CSSProperties = {
                color: text('foreground', '#0f172a'),
                fontSize: num('size', 32),
                fontWeight: 700,
                textShadow: shadow,
                maxWidth: 520,
                textAlign: 'center',
            };
            return {
                box,
                text: text('sample', SAMPLE),
                css: cssLines(box, ['color', 'fontSize', 'fontWeight', 'textShadow']),
            };
        }
        case 'glassmorphism-generator': {
            const box: CSSProperties = {
                width: 260,
                height: 160,
                borderRadius: num('radius', 22),
                background: hexAlpha(text('background', '#ffffff'), num('opacity', 35)),
                backdropFilter: `blur(${num('blur', 18)}px)`,
                border: `1px solid rgb(255 255 255 / ${num('border', 55)}%)`,
            };
            return {
                frame: {
                    padding: 40,
                    borderRadius: 16,
                    backgroundImage: `linear-gradient(135deg, ${primary}, ${secondary})`,
                },
                box,
                css: cssLines(box, ['background', 'backdropFilter', 'border', 'borderRadius']),
            };
        }
        case 'neumorphism-generator': {
            const surface = text('surface', '#e2e8f0');
            const distance = num('distance', 12);
            const blur = num('blur', 24);
            const amount = num('intensity', 20) / 100;
            const style = text('style', 'flat');
            const dark = mix(surface, 0, amount);
            const light = mix(surface, 255, amount * 4);
            const inset = style === 'pressed' ? 'inset ' : '';
            const box: CSSProperties = {
                width: 180,
                height: 180,
                borderRadius: num('radius', 20),
                background:
                    style === 'concave'
                        ? `linear-gradient(145deg, ${mix(surface, 0, amount / 2)}, ${mix(surface, 255, amount * 2)})`
                        : style === 'convex'
                          ? `linear-gradient(145deg, ${mix(surface, 255, amount * 2)}, ${mix(surface, 0, amount / 2)})`
                          : surface,
                boxShadow: `${inset}${distance}px ${distance}px ${blur}px ${dark}, ${inset}-${distance}px -${distance}px ${blur}px ${light}`,
            };
            return {
                frame: { padding: 48, borderRadius: 16, background: surface },
                box,
                css: cssLines(box, ['borderRadius', 'background', 'boxShadow']),
            };
        }
        case 'neo-brutalism-generator': {
            const box: CSSProperties = {
                padding: '14px 28px',
                fontWeight: 700,
                fontSize: 18,
                background: text('surface', '#facc15'),
                color: text('foreground', '#0f172a'),
                border: `${num('border', 3)}px solid ${text('foreground', '#0f172a')}`,
                borderRadius: num('radius', 4),
                boxShadow: `${num('offset', 8)}px ${num('offset', 8)}px 0 ${text('foreground', '#0f172a')}`,
            };
            return {
                box,
                text: text('label', 'Press me'),
                css: cssLines(box, [
                    'padding',
                    'fontWeight',
                    'background',
                    'color',
                    'border',
                    'borderRadius',
                    'boxShadow',
                ]),
            };
        }
        case 'css-button-generator': {
            const style = text('style', 'solid');
            const color = text('primary', '#4338ca');
            const box: CSSProperties = {
                padding: `${num('vertical', 12)}px ${num('horizontal', 24)}px`,
                fontWeight: 600,
                fontSize: 16,
                borderRadius: num('radius', 10),
                background:
                    style === 'outline'
                        ? 'transparent'
                        : style === 'soft'
                          ? hexAlpha(color, 15)
                          : color,
                color:
                    style === 'outline' || style === 'soft' ? color : text('foreground', '#ffffff'),
                border:
                    style === 'neo-brutal'
                        ? '2px solid #0f172a'
                        : style === 'soft'
                          ? '2px solid transparent'
                          : `2px solid ${color}`,
                boxShadow: style === 'neo-brutal' ? '4px 4px 0 #0f172a' : undefined,
            };
            return {
                box,
                text: text('label', 'Continue'),
                css: cssLines(box, [
                    'padding',
                    'fontWeight',
                    'fontSize',
                    'borderRadius',
                    'background',
                    'color',
                    'border',
                    'boxShadow',
                ]),
            };
        }
        case 'css-blob-generator': {
            const radii = Array.from({ length: 8 }, (_, index) => num(`radius${index}`, 50));
            const box: CSSProperties = {
                width: 220,
                height: 220,
                background: primary,
                borderRadius: `${radii.slice(0, 4).join('% ')}% / ${radii.slice(4).join('% ')}%`,
            };
            return { box, css: cssLines(box, ['borderRadius', 'background']) };
        }
        case 'css-clamp-generator':
            return fluid('Fluid text');
        case 'responsive-font-calculator':
            return fluid(SAMPLE);
        default:
            return undefined;
    }
}

const sample = designLook('gradient-generator', (key) => ({ angle: 90, kind: 'linear' })[key]);
console.assert(
    String(sample?.box.backgroundImage).startsWith('linear-gradient(90deg, #6366f1'),
    'gradient reads the angle and the default colours',
);
console.assert(
    designLook('letter-emoji-favicon', () => undefined)?.text === 'DT',
    'favicon falls back to its default label',
);
console.assert(
    designLook('qr-code-generator', () => undefined) === undefined,
    'codes keep their own graphic',
);
console.assert(
    designLook('color-picker', (key) => ({ 'any-css-color': 'hsl(0 100% 50%)' })[key])?.css?.[0] ===
        'hex: #ff0000',
    'hsl red is #ff0000',
);
console.assert(
    designLook('css-clamp-generator', () => undefined)?.css?.[0] ===
        'font-size: clamp(1rem, 0.714rem + 1.429vw, 2rem);',
    'clamp formula',
);
console.assert(
    designLook('shadow-generator', (key) => ({ layers: 1, x: 2, y: 4, blur: 6, spread: 1 })[key])
        ?.css?.[0] === 'box-shadow: 2px 4px 6px 1px #0f172a40;',
    'one shadow layer',
);
console.assert(
    designLook('palette-generator', (key) => ({ primary: '#ff0000', mode: 'complementary' })[key])
        ?.swatches?.[1] === '#00ffff',
    'complement of red is cyan',
);
console.assert(
    cssLines({ borderRadius: 8, fontWeight: 700 }, ['borderRadius', 'fontWeight']).join(' ') ===
        'border-radius: 8px; font-weight: 700;',
    'css lines add px only where needed',
);
