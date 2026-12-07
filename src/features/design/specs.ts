export type Field =
    | {
          kind: 'number';
          key: string;
          label: string;
          initial: number;
          min: number;
          max: number;
          step?: number;
      }
    | { kind: 'choice'; key: string; label: string; initial: string; choices: readonly string[] }
    | {
          kind: 'color' | 'text' | 'multiline';
          key: string;
          label: string;
          initial: string;
          max?: number;
      };

export const numberField = (
    key: string,
    label: string,
    initial: number,
    min = 0,
    max = 100,
    step = 1,
): Field => ({ kind: 'number', key, label, initial, min, max, step });
const choice = (
    key: string,
    label: string,
    initial: string,
    choices: readonly string[],
): Field => ({ kind: 'choice', key, label, initial, choices });
const color = (key: string, label: string, initial: string): Field => ({
    kind: 'color',
    key,
    label,
    initial,
});
const text = (key: string, label: string, initial: string, max = 160): Field => ({
    kind: 'text',
    key,
    label,
    initial,
    max,
});
const multiline = (key: string, label: string, initial: string, max = 15000): Field => ({
    kind: 'multiline',
    key,
    label,
    initial,
    max,
});
const n = numberField;

export const DESIGN_GROUPS = [
    'Color and type',
    'CSS effects',
    'Backgrounds',
    'Dimensions',
    'Images and SVG',
] as const;
type DesignGroup = (typeof DESIGN_GROUPS)[number];
const [type, css, backgrounds, dimensions, image] = DESIGN_GROUPS;
export type LocalDesignInput = 'font' | 'svg' | 'image' | 'images';
interface DesignSpec {
    group: DesignGroup;
    label: string;
    description: string;
    fields: readonly Field[];
    local?: LocalDesignInput;
    hasApi?: boolean;
}
const spec = (
    group: DesignGroup,
    label: string,
    description: string,
    fields: readonly Field[],
    local?: LocalDesignInput,
    hasApi?: boolean,
): DesignSpec => ({ group, label, description, fields, local, hasApi });

const foreground = color('foreground', 'Text color', '#0f172a');
const background = color('background', 'Background', '#ffffff');
const primary = color('primary', 'Start color', '#6366f1');
const secondary = color('secondary', 'End color', '#22c55e');
const fontSize = n('size', 'Font size', 32, 8, 144);
const root = n('root', 'Root font size', 16, 1, 128);
const base = n('base', 'Base size', 16, 1, 256, 0.1);
const ratio = n('ratio', 'Scale ratio', 1.25, 1.01, 2.5, 0.001);
const steps = n('steps', 'Scale steps', 6, 1, 12);
const angle = n('angle', 'Angle', 120, 0, 360);
const half = n('midpoint', 'Middle stop', 50, 0, 100);
const gradientType = choice('kind', 'Gradient type', 'linear', ['linear', 'radial', 'conic']);
const gradient = [
    gradientType,
    angle,
    primary,
    color('middle', 'Middle color', '#8b5cf6'),
    secondary,
    half,
];
const width = n('width', 'Width', 1200, 1, 4096);
const height = n('height', 'Height', 630, 1, 4096);
const patternType = choice('pattern', 'Pattern', 'dots', [
    'dots',
    'grid',
    'stripes',
    'waves',
    'checks',
    'diamonds',
]);
const patternOptions = [
    patternType,
    foreground,
    background,
    n('cell', 'Tile size', 32, 4, 180),
    n('weight', 'Line weight', 2, 1, 12),
    angle,
];
const seed = n('seed', 'Seed', 41, 0, 100000);
const noiseOptions = [
    seed,
    n('opacity', 'Grain strength', 25),
    n('frequency', 'Grain scale', 65, 1, 100),
    background,
];
const geometry = [
    n('x', 'Offset X', 0, -100),
    n('y', 'Offset Y', 12, -100),
    n('blur', 'Blur', 24, 0, 160),
    color('ink', 'Shadow color', '#0f172a'),
    n('opacity', 'Opacity', 25),
];
const layers = n('layers', 'Layers', 2, 1, 12);
const sample = text('sample', 'Preview text', 'The quick brown fox jumps over the lazy dog.');
const fonts = [
    'system-ui',
    'Arial',
    'Georgia',
    'Verdana',
    'Trebuchet MS',
    'Times New Roman',
    'Courier New',
    'monospace',
    'serif',
];
const fluid = [
    n('small', 'Minimum size (px)', 16, 0, 600, 0.1),
    n('large', 'Maximum size (px)', 32, 0, 600, 0.1),
    n('from', 'Minimum viewport (px)', 320, 1, 8000),
    n('to', 'Maximum viewport (px)', 1440, 1, 8000),
    root,
];

export const DESIGN_SPECS = {
    contrast: spec(
        type,
        'Contrast checker',
        'Measure two colors against WCAG text and UI contrast thresholds',
        [
            foreground,
            background,
            fontSize,
            choice('weight', 'Weight', 'regular', ['regular', 'bold']),
        ],
    ),
    'type-scale': spec(
        type,
        'Type scale',
        'Build a modular font-size scale and copy CSS variables',
        [base, ratio, steps, root, sample],
    ),
    'font-pairing': spec(
        type,
        'Font pairing',
        'Preview heading and body font combinations and copy their CSS',
        [
            choice('heading', 'Heading font', 'Georgia', fonts),
            choice('body', 'Body font', 'system-ui', fonts),
            n('headingSize', 'Heading size', 42, 12, 100),
            n('bodySize', 'Body size', 17, 8, 64),
            text('headingText', 'Heading', 'A better way to set type'),
            sample,
        ],
    ),
    'font-preview': spec(
        type,
        'Font preview',
        'Open a local font and preview a type specimen',
        [sample, fontSize, foreground, background],
        'font',
    ),
    'color-blindness': spec(
        type,
        'Color blindness simulator',
        'Simulate color vision deficiencies on a palette or image',
        [
            choice('vision', 'Vision', 'deuteranopia', [
                'protanopia',
                'deuteranopia',
                'tritanopia',
                'achromatopsia',
            ]),
            n('strength', 'Strength', 100),
            text('palette', 'Palette (hex colors)', '#ef4444, #22c55e, #3b82f6, #f59e0b', 320),
        ],
        'image',
        true,
    ),
    gradient: spec(css, 'Gradient generator', 'Make linear, radial and conic CSS gradients', [
        ...gradient,
        width,
        height,
    ]),
    shadow: spec(css, 'Shadow generator', 'Build layered box shadows with a live preview', [
        ...geometry,
        n('spread', 'Spread', 0, -60, 80),
        layers,
        choice('placement', 'Placement', 'outside', ['outside', 'inset']),
    ]),
    'border-radius': spec(css, 'Border radius', 'Set the radius of each corner independently', [
        n('topLeft', 'Top left', 24, 0, 300),
        n('topRight', 'Top right', 24, 0, 300),
        n('bottomRight', 'Bottom right', 8, 0, 300),
        n('bottomLeft', 'Bottom left', 8, 0, 300),
        choice('unit', 'Unit', 'px', ['px', '%']),
        primary,
    ]),
    'text-shadow': spec(css, 'Text shadow generator', 'Build layered, 3D and hard text shadows', [
        ...geometry,
        layers,
        choice('style', 'Style', 'layered', ['layered', '3D', 'hard']),
        sample,
        fontSize,
        foreground,
    ]),
    glassmorphism: spec(
        css,
        'Glassmorphism generator',
        'Build a frosted glass surface with opacity and backdrop blur',
        [
            background,
            primary,
            secondary,
            n('blur', 'Blur', 18, 0, 80),
            n('opacity', 'Opacity', 35),
            n('radius', 'Radius', 22, 0, 100),
            n('border', 'Border opacity', 55),
        ],
    ),
    neumorphism: spec(
        css,
        'Neumorphism generator',
        'Shape soft surfaces with flat, concave, convex and pressed styles',
        [
            color('surface', 'Surface', '#e2e8f0'),
            choice('style', 'Surface style', 'flat', ['flat', 'concave', 'convex', 'pressed']),
            n('distance', 'Distance', 12, 0, 50),
            n('blur', 'Blur', 24, 0, 100),
            n('intensity', 'Intensity', 20, 0, 65),
            n('radius', 'Radius', 20, 0, 100),
        ],
    ),
    'neo-brutalism': spec(
        css,
        'Neo-brutalism generator',
        'Build thick borders, hard shadows and a pressed state',
        [
            color('surface', 'Fill', '#facc15'),
            foreground,
            n('border', 'Border width', 3, 1, 12),
            n('offset', 'Shadow offset', 8, 0, 36),
            n('radius', 'Radius', 4, 0, 48),
            text('label', 'Label', 'Press me'),
        ],
    ),
    button: spec(
        css,
        'CSS button generator',
        'Build solid, outline, soft and neo-brutal buttons with hover states',
        [
            choice('style', 'Button style', 'solid', ['solid', 'outline', 'soft', 'neo-brutal']),
            color('primary', 'Button color', '#4338ca'),
            color('foreground', 'Label color', '#ffffff'),
            text('label', 'Label', 'Continue'),
            n('radius', 'Radius', 10, 0, 60),
            n('horizontal', 'Horizontal padding', 24, 2, 80),
            n('vertical', 'Vertical padding', 12, 2, 60),
        ],
    ),
    blob: spec(
        css,
        'CSS blob generator',
        'Create an organic CSS shape with eight radius controls',
        [
            ...[
                'top start',
                'top end',
                'bottom end',
                'bottom start',
                'left start',
                'right start',
                'right end',
                'left end',
            ].map((label, index) =>
                n('radius' + index, label, [44, 56, 62, 38, 49, 41, 59, 51][index], 0, 100),
            ),
            primary,
        ],
    ),
    'css-noise': spec(
        css,
        'CSS noise generator',
        'Generate grain as a tiny SVG data URL in CSS',
        noiseOptions,
    ),
    clamp: spec(
        css,
        'CSS clamp() generator',
        'Generate fluid sizing between two viewport widths',
        fluid,
    ),
    'responsive-font': spec(
        css,
        'Responsive font calculator',
        'Calculate a fluid font size and preview it at any viewport width',
        [...fluid, n('viewport', 'Preview viewport (px)', 800, 1, 8000), sample],
    ),
    background: spec(
        backgrounds,
        'Background generator',
        'Create wallpapers with gradients, mesh, patterns and grain',
        [
            choice('style', 'Background style', 'mesh', ['mesh', 'gradient', 'pattern', 'noise']),
            width,
            height,
            primary,
            secondary,
            color('middle', 'Accent color', '#f472b6'),
            angle,
            patternType,
            ...noiseOptions,
        ],
    ),
    'mesh-gradient': spec(
        backgrounds,
        'Mesh gradient generator',
        'Blend four positioned color spots into a smooth background',
        [
            width,
            height,
            primary,
            secondary,
            color('middle', 'Accent 1', '#f472b6'),
            color('fourth', 'Accent 2', '#facc15'),
            n('spread', 'Blend radius', 85, 10, 140),
            n('position', 'Spread from edges', 20, 0, 50),
        ],
    ),
    pattern: spec(
        backgrounds,
        'Pattern generator',
        'Make repeatable geometric patterns and export them as images',
        [width, height, ...patternOptions],
    ),
    'noise-texture': spec(
        backgrounds,
        'Noise texture generator',
        'Create a seeded grain texture with PNG export',
        [width, height, ...noiseOptions],
    ),
    'css-pattern': spec(
        backgrounds,
        'CSS pattern generator',
        'Make repeating backgrounds using CSS gradients',
        patternOptions,
    ),
    spacing: spec(
        dimensions,
        'Spacing calculator',
        'Convert px to rem and generate a CSS spacing scale',
        [
            n('value', 'Spacing value', 16, 0, 2000, 0.1),
            choice('unit', 'Input unit', 'px', ['px', 'rem']),
            root,
            n('base', 'Grid increment', 4, 1, 100),
            steps,
        ],
    ),
    grid: spec(
        dimensions,
        '8px grid calculator',
        'Snap a size to the nearest grid increment and see adjacent values',
        [n('value', 'Size (px)', 37, 0, 8000, 0.1), n('base', 'Grid increment', 8, 1, 500), steps],
    ),
    'golden-ratio': spec(
        dimensions,
        'Golden ratio calculator',
        'Divide a size by the golden ratio and show a matching scale',
        [base, steps],
    ),
    'aspect-ratio': spec(
        dimensions,
        'Aspect ratio calculator',
        'Scale an image or video from a known ratio or size',
        [
            width,
            height,
            choice('axis', 'Specify', 'width', ['width', 'height']),
            n('target', 'Target size', 640, 1, 16000),
        ],
    ),
    dpi: spec(
        dimensions,
        'DPI & print size',
        'Convert pixels, print dimensions and print resolution',
        [
            choice('mode', 'Calculate', 'print size', ['print size', 'pixels', 'DPI']),
            choice('unit', 'Print unit', 'inches', ['inches', 'cm']),
            n('width', 'Pixel width', 2400, 1, 100000),
            n('height', 'Pixel height', 3000, 1, 100000),
            n('printWidth', 'Print width', 8, 0.1, 1000, 0.01),
            n('printHeight', 'Print height', 10, 0.1, 1000, 0.01),
            n('dpi', 'Resolution (DPI)', 300, 1, 4800),
        ],
    ),
    'svg-inspector': spec(
        image,
        'SVG inspector',
        'Read dimensions, viewBox, element counts and potentially unsafe markup',
        [multiline('source', 'SVG source', '', 250000)],
        'svg',
        true,
    ),
    'svg-to-png': spec(
        image,
        'SVG to PNG',
        'Rasterize a local or pasted SVG at an exact pixel size',
        [
            multiline('source', 'SVG source', '', 250000),
            n('width', 'Output width', 1024, 1, 8192),
            n('height', 'Output height', 1024, 1, 8192),
            choice('fit', 'Fit', 'contain', ['contain', 'stretch']),
        ],
        'svg',
    ),
    'letter-favicon': spec(
        image,
        'Letter or emoji favicon',
        'Make a complete favicon set from initials, a letter or an emoji',
        [
            text('label', 'Letter, initials or emoji', 'DT', 12),
            foreground,
            background,
            n('radius', 'Radius', 30, 0, 50),
            n('size', 'Text size (%)', 55, 10, 90),
        ],
    ),
    'sprite-sheet': spec(
        image,
        'Sprite sheet generator',
        'Pack local images into a PNG atlas with CSS and JSON coordinates',
        [n('columns', 'Columns', 4, 1, 32), n('padding', 'Padding', 2, 0, 64)],
        'images',
    ),
    placeholder: spec(
        image,
        'Placeholder image generator',
        'Generate custom-size placeholder images as PNG, JPEG, WebP or SVG',
        [
            width,
            height,
            foreground,
            background,
            text('label', 'Label (blank shows size)', ''),
            fontSize,
        ],
    ),
    'code-image': spec(
        image,
        'Code to image',
        'Export highlighted code as a PNG or SVG screenshot',
        [
            multiline('source', 'Code', 'const message = "Hello, world!";'),
            choice('language', 'Language', 'javascript', [
                'javascript',
                'json',
                'css',
                'html',
                'xml',
                'yaml',
                'sql',
                'markdown',
                'text',
            ]),
            text('filename', 'File title', 'example.js', 70),
            choice('theme', 'Theme', 'light', ['light', 'dark']),
        ],
    ),
} as const;

export type DesignSlug = keyof typeof DESIGN_SPECS;
export type DesignTaskId = `design-${DesignSlug}`;
export type DesignValues = Record<string, string | number>;
export const DESIGN_SLUGS = Object.keys(DESIGN_SPECS) as DesignSlug[];
export const DESIGN_TASK_IDS = DESIGN_SLUGS.map(
    (slug): DesignTaskId => ('design-' + slug) as DesignTaskId,
);

export function isDesignTask(task: string): task is DesignTaskId {
    return task.startsWith('design-') && Object.hasOwn(DESIGN_SPECS, task.slice(7));
}

export const designSlug = (task: DesignTaskId) => task.slice(7) as DesignSlug;
export const defaultsFor = (slug: DesignSlug): DesignValues =>
    Object.fromEntries(DESIGN_SPECS[slug].fields.map(({ key, initial }) => [key, initial]));
