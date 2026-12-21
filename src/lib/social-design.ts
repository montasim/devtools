import { contrastRatio } from '@/lib/contrast';

export type DesignKind = 'poster' | 'resize' | 'profile' | 'meme' | 'caption';

export type Box = { x: number; y: number; w: number; h: number };

export type Preset = {
    name: string;
    width: number;
    height: number;
    safe?: Box;
    avatar?: { x: number; y: number; r: number };
    note?: string;
};

const STORY_SAFE = { x: 0.06, y: 0.13, w: 0.88, h: 0.69 };

export const PRESETS: Preset[] = [
    { name: 'Instagram post', width: 1080, height: 1080 },
    { name: 'Instagram portrait', width: 1080, height: 1350 },
    {
        name: 'Instagram story',
        width: 1080,
        height: 1920,
        safe: STORY_SAFE,
        note: 'Keep text out of the top and bottom, where Instagram shows the name and reply box',
    },
    { name: 'X / Twitter post image', width: 1600, height: 900 },
    {
        name: 'X / Twitter header',
        width: 1500,
        height: 500,
        safe: { x: 0.25, y: 0.1, w: 0.7, h: 0.72 },
        avatar: { x: 0.11, y: 0.98, r: 0.09 },
        note: 'The profile picture covers the bottom left',
    },
    { name: 'LinkedIn post', width: 1200, height: 627 },
    {
        name: 'LinkedIn banner',
        width: 1584,
        height: 396,
        safe: { x: 0.3, y: 0.12, w: 0.65, h: 0.76 },
        avatar: { x: 0.14, y: 1, r: 0.1 },
        note: 'The profile picture covers the left',
    },
    {
        name: 'YouTube thumbnail',
        width: 1280,
        height: 720,
        safe: { x: 0.05, y: 0.06, w: 0.78, h: 0.8 },
        note: 'The video length covers the bottom right',
    },
    {
        name: 'YouTube banner',
        width: 2560,
        height: 1440,
        safe: { x: 0.198, y: 0.353, w: 0.604, h: 0.294 },
        note: 'Only the middle 1546 × 423 shows on every device',
    },
    { name: 'Open Graph image', width: 1200, height: 630 },
    { name: 'Profile picture maker', width: 800, height: 800, avatar: { x: 0.5, y: 0.5, r: 0.5 } },
    { name: 'TikTok cover', width: 1080, height: 1920, safe: STORY_SAFE },
    { name: 'Facebook post', width: 1200, height: 630 },
    {
        name: 'Facebook cover',
        width: 1640,
        height: 624,
        safe: { x: 0.04, y: 0.08, w: 0.92, h: 0.62 },
        note: 'Phones crop the sides, and the profile picture and name cover the bottom',
    },
    { name: 'Pinterest pin', width: 1000, height: 1500 },
];

export const presetNamed = (name: string) =>
    PRESETS.find((preset) => preset.name.toLowerCase() === name.toLowerCase()) ??
    (PRESETS[0] as Preset);

export type DesignOptions = {
    preset: string;
    guides: boolean;
    title: string;
    secondary: string;
    marker: string;
    markerColor: string;
    font: string;
    alignment: string;
    position: string;
    scale: number;
    foreground: string;
    fit: string;
    backgroundMode: string;
    background: string;
    accent: string;
    accent2: string;
    accent3: string;
    panel: string;
    outline: string;
    angle: number;
    zoom: number;
    x: number;
    y: number;
    overlay: number;
    round: boolean;
    uppercase: boolean;
};

export type Photo = { image: CanvasImageSource; width: number; height: number };

type Ctx = CanvasRenderingContext2D;

const FONTS: Record<string, string> = {
    'sans-serif': '"Inter Variable", Inter, system-ui, "Segoe UI", Roboto, sans-serif',
    georgia: 'Georgia, "Times New Roman", serif',
    monospace: 'ui-monospace, Menlo, Consolas, monospace',
    impact: 'Impact, "Arial Black", "Helvetica Neue", sans-serif',
    handwritten: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive',
};

const fontOf = (name: string) => FONTS[name.toLowerCase()] ?? (FONTS['sans-serif'] as string);

const MAX_SIDE = 4096;

export function designSize(kind: DesignKind, options: DesignOptions, photo?: Photo) {
    if (kind === 'meme' || kind === 'caption') {
        const width = photo?.width ?? 1080;
        const height = photo?.height ?? 1080;
        const shrink = Math.min(1, MAX_SIDE / Math.max(width, height));
        return { width: Math.round(width * shrink), height: Math.round(height * shrink) };
    }
    const preset = presetNamed(options.preset);
    return { width: preset.width, height: preset.height };
}

const isColor = (value: string) => /^#|^rgb/i.test(value);

function linear(ctx: Ctx, angle: number, width: number, height: number) {
    const radians = ((angle - 90) * Math.PI) / 180;
    const half = (Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians))) / 2;
    return ctx.createLinearGradient(
        width / 2 - Math.cos(radians) * half,
        height / 2 - Math.sin(radians) * half,
        width / 2 + Math.cos(radians) * half,
        height / 2 + Math.sin(radians) * half,
    );
}

function addGrain(ctx: Ctx, width: number, height: number) {
    const image = ctx.getImageData(0, 0, width, height);
    let seed = 7;
    for (let at = 0; at < image.data.length; at += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const shift = ((seed >>> 24) / 255 - 0.5) * 46;
        image.data[at] = (image.data[at] ?? 0) + shift;
        image.data[at + 1] = (image.data[at + 1] ?? 0) + shift;
        image.data[at + 2] = (image.data[at + 2] ?? 0) + shift;
    }
    ctx.putImageData(image, 0, 0);
}

function drawPattern(ctx: Ctx, mode: string, color: string, width: number, height: number) {
    const unit = Math.max(8, Math.min(width, height) / 14);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const rows = (step: number, draw: (y: number, row: number) => void) => {
        for (let row = 0, y = -step; y < height + step; row += 1, y += step) draw(y, row);
    };
    const across = (step: number, draw: (x: number, column: number) => void) => {
        for (let column = 0, x = -step; x < width + step; column += 1, x += step) draw(x, column);
    };
    if (mode === 'dots')
        rows(unit, (y, row) =>
            across(unit, (x) => {
                ctx.beginPath();
                ctx.arc(x + (row % 2 ? unit / 2 : 0), y, unit * 0.16, 0, Math.PI * 2);
                ctx.fill();
            }),
        );
    if (mode === 'grid') {
        ctx.lineWidth = unit * 0.05;
        across(unit, (x) => ctx.strokeRect(x, -1, 0, height + 2));
        rows(unit, (y) => ctx.strokeRect(-1, y, width + 2, 0));
    }
    if (mode === 'stripes') across(unit, (x) => ctx.fillRect(x, 0, unit / 2, height));
    if (mode === 'diagonal') {
        ctx.lineWidth = unit * 0.16;
        for (let x = -height; x < width + height; x += unit * 0.6) {
            ctx.beginPath();
            ctx.moveTo(x, height);
            ctx.lineTo(x + height, 0);
            ctx.stroke();
        }
    }
    if (mode === 'checkers')
        rows(unit, (y, row) =>
            across(unit, (x, column) => {
                if ((row + column) % 2) ctx.fillRect(x, y, unit, unit);
            }),
        );
    if (mode === 'waves' || mode === 'zigzag') {
        ctx.lineWidth = unit * 0.12;
        rows(unit * 0.8, (y) => {
            ctx.beginPath();
            for (let x = -unit; x <= width + unit; x += mode === 'waves' ? unit / 8 : unit / 2) {
                const lift =
                    mode === 'waves'
                        ? Math.sin((x / unit) * Math.PI) * unit * 0.22
                        : (Math.round(x / (unit / 2)) % 2 ? 1 : -1) * unit * 0.2;
                ctx.lineTo(x, y + lift);
            }
            ctx.stroke();
        });
    }
    if (mode === 'triangles')
        rows(unit, (y, row) =>
            across(unit, (x, column) => {
                if ((row + column) % 2) return;
                ctx.beginPath();
                ctx.moveTo(x, y + unit);
                ctx.lineTo(x + unit / 2, y);
                ctx.lineTo(x + unit, y + unit);
                ctx.fill();
            }),
        );
    if (mode === 'circles') {
        ctx.lineWidth = unit * 0.18;
        const reach = Math.hypot(width, height) / 2;
        for (let radius = unit * 0.6; radius < reach; radius += unit * 0.7) {
            ctx.beginPath();
            ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}

export const BACKGROUNDS = [
    'Solid',
    'Gradient',
    'Radial',
    'Mesh',
    'Grain',
    'Dots',
    'Grid',
    'Stripes',
    'Diagonal',
    'Checkers',
    'Waves',
    'Zigzag',
    'Triangles',
    'Circles',
    'Blurred',
];

function fillBackground(
    ctx: Ctx,
    options: DesignOptions,
    width: number,
    height: number,
    photo?: Photo,
) {
    const mode = options.backgroundMode.toLowerCase();
    if (mode === 'blurred' && photo) {
        const small = document.createElement('canvas');
        small.width = Math.max(1, Math.round(width / 24));
        small.height = Math.max(1, Math.round(height / 24));
        const smallCtx = small.getContext('2d');
        if (smallCtx) {
            drawCover(smallCtx, photo, small.width, small.height, 1, 50, 50);
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(small, -width * 0.05, -height * 0.05, width * 1.1, height * 1.1);
            ctx.fillStyle = 'rgb(0 0 0 / 0.15)';
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
            return;
        }
    }
    const second = isColor(options.accent) ? options.accent : options.background;
    ctx.save();
    if (mode === 'gradient' || mode === 'grain') {
        const gradient = linear(ctx, options.angle, width, height);
        gradient.addColorStop(0, options.background);
        gradient.addColorStop(1, second);
        ctx.fillStyle = gradient;
    } else if (mode === 'radial') {
        const gradient = ctx.createRadialGradient(
            width / 2,
            height / 2,
            0,
            width / 2,
            height / 2,
            Math.hypot(width, height) / 2,
        );
        gradient.addColorStop(0, options.background);
        gradient.addColorStop(1, second);
        ctx.fillStyle = gradient;
    } else ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
    if (mode === 'mesh') {
        const colors = [second, options.accent2, options.accent3].filter((color) =>
            /^#[0-9a-f]{6}$/i.test(color),
        );
        const spots = [
            [width, 0],
            [0, height],
            [width, height],
        ];
        colors.forEach((color, at) => {
            const [x, y] = spots[at] as [number, number];
            const gradient = ctx.createRadialGradient(
                x,
                y,
                0,
                x,
                y,
                Math.max(width, height) * 0.85,
            );
            gradient.addColorStop(0, color);
            gradient.addColorStop(1, `${color}00`);
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
        });
    }
    if (mode === 'grain') addGrain(ctx, width, height);
    else drawPattern(ctx, mode, second, width, height);
    ctx.restore();
}

function drawCover(
    ctx: Ctx,
    photo: Photo,
    width: number,
    height: number,
    zoom: number,
    x: number,
    y: number,
) {
    const scale = Math.max(width / photo.width, height / photo.height) * zoom;
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo.image, (width - w) * (x / 100), (height - h) * (y / 100), w, h);
    return scale;
}

function drawPhoto(ctx: Ctx, options: DesignOptions, photo: Photo, width: number, height: number) {
    const fit = options.fit.toLowerCase();
    const zoom = Math.max(1, options.zoom / 100);
    if (fit === 'stretch') {
        ctx.drawImage(photo.image, 0, 0, width, height);
        return Math.max(width / photo.width, height / photo.height);
    }
    if (fit === 'contain') {
        const scale = Math.min(width / photo.width, height / photo.height) * zoom;
        const w = photo.width * scale;
        const h = photo.height * scale;
        ctx.drawImage(
            photo.image,
            (width - w) * (options.x / 100),
            (height - h) * (options.y / 100),
            w,
            h,
        );
        return scale;
    }
    return drawCover(ctx, photo, width, height, zoom, options.x, options.y);
}

export function wrapLines(ctx: Ctx, text: string, width: number) {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
        let line = '';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            const next = line ? `${line} ${word}` : word;
            if (ctx.measureText(next).width <= width || !line) {
                line = next;
                while (ctx.measureText(line).width > width && line.length > 1) {
                    let cut = line.length - 1;
                    while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > width) cut -= 1;
                    lines.push(line.slice(0, cut));
                    line = line.slice(cut);
                }
            } else {
                lines.push(line);
                line = word;
            }
        }
        lines.push(line);
    }
    return lines;
}

type Block = { text: string; size: number; weight: number; gap: number; lineHeight: number };

function layoutBlocks(ctx: Ctx, family: string, blocks: Block[], box: Box) {
    let factor = 1;
    for (let tries = 0; tries < 24; tries++) {
        const laid = blocks.map((block) => {
            const size = block.size * factor;
            ctx.font = `${block.weight} ${size}px ${family}`;
            return { ...block, size, lines: wrapLines(ctx, block.text, box.w) };
        });
        const height = laid.reduce(
            (sum, block, index) =>
                sum +
                block.lines.length * block.size * block.lineHeight +
                (index ? block.gap * factor : 0),
            0,
        );
        if (height <= box.h || factor < 0.35) return { laid, height, factor };
        factor *= 0.9;
    }
    return { laid: [], height: 0, factor };
}

export function badgeInk(color: string) {
    return contrastRatio(color, '#ffffff') >= contrastRatio(color, '#0f172a')
        ? '#ffffff'
        : '#0f172a';
}

console.assert(
    badgeInk('#e11d48') === '#ffffff' && badgeInk('#fde047') === '#0f172a',
    'badge text is white on strong colours and dark on pale ones',
);

function drawBadge(
    ctx: Ctx,
    text: string,
    family: string,
    size: number,
    x: number,
    y: number,
    color: string,
) {
    ctx.font = `700 ${size}px ${family}`;
    const pad = size * 0.45;
    const w = ctx.measureText(text).width + pad * 2;
    const h = size * 1.6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - w, y, w, h, size * 0.4);
    ctx.fill();
    ctx.fillStyle = badgeInk(color);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x - w / 2, y + h / 2);
}

function textBox(options: DesignOptions, width: number, height: number): Box {
    const safe = presetNamed(options.preset).safe;
    if (safe)
        return { x: safe.x * width, y: safe.y * height, w: safe.w * width, h: safe.h * height };
    const pad = Math.min(width, height) * 0.07;
    return { x: pad, y: pad, w: width - pad * 2, h: height - pad * 2 };
}

export function isLight(color: string) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color.trim())?.[1];
    if (!hex) return false;
    const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
    return 0.299 * (r ?? 0) + 0.587 * (g ?? 0) + 0.114 * (b ?? 0) > 160;
}

function drawPoster(
    ctx: Ctx,
    options: DesignOptions,
    width: number,
    height: number,
    notes: string[],
) {
    const family = fontOf(options.font);
    const box = textBox(options, width, height);
    const base = (Math.sqrt(width * height) * options.scale) / 100;
    const blocks = [
        { text: options.title.trim(), size: base, weight: 800, gap: 0, lineHeight: 1.12 },
        {
            text: options.secondary.trim(),
            size: base * 0.45,
            weight: 500,
            gap: base * 0.35,
            lineHeight: 1.3,
        },
    ].filter((block) => block.text);
    if (options.marker.trim()) {
        drawBadge(
            ctx,
            options.marker.trim(),
            family,
            base * 0.3,
            box.x + box.w,
            box.y,
            /^#[0-9a-f]{6}$/i.test(options.markerColor) ? options.markerColor : '#e11d48',
        );
        box.y += base * 0.6;
        box.h -= base * 0.6;
    }
    if (!blocks.length) return;
    const { laid, height: used, factor } = layoutBlocks(ctx, family, blocks, box);
    if (factor < 0.999) notes.push('The text was made smaller to fit');
    if (used > box.h) notes.push('The text doesn’t fit: shorten it or lower Text size');
    const place = options.position.toLowerCase();
    let top =
        place === 'top'
            ? box.y
            : place === 'bottom'
              ? box.y + box.h - used
              : box.y + (box.h - used) / 2;
    const align = options.alignment.toLowerCase() as CanvasTextAlign;
    const x = align === 'center' ? box.x + box.w / 2 : align === 'right' ? box.x + box.w : box.x;
    const panel = options.panel.toLowerCase();
    if (panel === 'light' || panel === 'dark') {
        const wide = Math.max(
            ...laid.flatMap((block) => {
                ctx.font = `${block.weight} ${block.size}px ${family}`;
                return block.lines.map((line) => ctx.measureText(line).width);
            }),
        );
        const pad = base * 0.45;
        const left = align === 'center' ? x - wide / 2 : align === 'right' ? x - wide : x;
        ctx.fillStyle = panel === 'light' ? 'rgb(255 255 255 / 0.9)' : 'rgb(15 23 42 / 0.72)';
        ctx.beginPath();
        ctx.roundRect(left - pad, top - pad, wide + pad * 2, used + pad * 2, base * 0.3);
        ctx.fill();
    }
    ctx.fillStyle =
        panel === 'light' && isLight(options.foreground) ? '#0f172a' : options.foreground;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.shadowColor = panel === 'none' || panel === '' ? 'rgb(0 0 0 / 0.25)' : 'transparent';
    ctx.shadowBlur = base * 0.12;
    laid.forEach((block, index) => {
        if (index) top += block.gap * factor;
        ctx.font = `${block.weight} ${block.size}px ${family}`;
        for (const line of block.lines) {
            ctx.fillText(line, x, top + block.size * (block.lineHeight - 1) * 0.5);
            top += block.size * block.lineHeight;
        }
    });
    ctx.shadowColor = 'transparent';
}

function drawMemeText(
    ctx: Ctx,
    options: DesignOptions,
    width: number,
    height: number,
    notes: string[],
) {
    const family = fontOf(options.font);
    const size = (width * options.scale) / 100;
    const pad = width * 0.04;
    const box = { x: pad, y: pad, w: width - pad * 2, h: height * 0.38 };
    const align = options.alignment.toLowerCase() as CanvasTextAlign;
    const x = align === 'center' ? width / 2 : align === 'right' ? width - pad : pad;
    const shout = (text: string) => (options.uppercase ? text.toLocaleUpperCase() : text).trim();
    const draw = (text: string, bottom: boolean) => {
        if (!text) return;
        const {
            laid,
            height: used,
            factor,
        } = layoutBlocks(ctx, family, [{ text, size, weight: 900, gap: 0, lineHeight: 1.08 }], box);
        if (factor < 0.999)
            notes.push(`The ${bottom ? 'bottom' : 'top'} text was made smaller to fit`);
        const block = laid[0];
        if (!block) return;
        ctx.font = `900 ${block.size}px ${family}`;
        ctx.textAlign = align;
        ctx.textBaseline = 'top';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, block.size / 7);
        ctx.strokeStyle = isColor(options.outline) ? options.outline : '#000000';
        ctx.fillStyle = options.foreground;
        let top = bottom ? height - pad - used : pad;
        for (const line of block.lines) {
            ctx.strokeText(line, x, top);
            ctx.fillText(line, x, top);
            top += block.size * block.lineHeight;
        }
    };
    draw(shout(options.title), false);
    draw(shout(options.secondary), true);
}

const captionText = (options: DesignOptions) =>
    (options.uppercase ? options.title.toLocaleUpperCase() : options.title).trim();

export function captionHeight(ctx: Ctx, options: DesignOptions, width: number) {
    const text = captionText(options);
    if (!text) return 0;
    const size = (width * options.scale) / 100;
    ctx.font = `600 ${size}px ${fontOf(options.font)}`;
    const lines = wrapLines(ctx, text, width - size * 1.6);
    return Math.round(lines.length * size * 1.3 + size * 1.4);
}

function drawCaption(ctx: Ctx, options: DesignOptions, width: number, band: number, top: number) {
    const size = (width * options.scale) / 100;
    const family = fontOf(options.font);
    ctx.fillStyle = options.background;
    ctx.fillRect(0, top, width, band);
    ctx.font = `600 ${size}px ${family}`;
    const pad = size * 0.8;
    const lines = wrapLines(ctx, captionText(options), width - pad * 2);
    const align = options.alignment.toLowerCase() as CanvasTextAlign;
    const x = align === 'center' ? width / 2 : align === 'right' ? width - pad : pad;
    ctx.fillStyle = options.foreground;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    let y = top + size * 0.7;
    for (const line of lines) {
        ctx.fillText(line, x, y + size * 0.15);
        y += size * 1.3;
    }
}

export function drawGuides(ctx: Ctx, options: DesignOptions, width: number, height: number) {
    const preset = presetNamed(options.preset);
    ctx.save();
    ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
    ctx.lineWidth = Math.max(2, width / 400);
    ctx.setLineDash([ctx.lineWidth * 5, ctx.lineWidth * 4]);
    if (preset.safe)
        ctx.strokeRect(
            preset.safe.x * width,
            preset.safe.y * height,
            preset.safe.w * width,
            preset.safe.h * height,
        );
    if (preset.avatar) {
        ctx.beginPath();
        ctx.arc(
            preset.avatar.x * width,
            preset.avatar.y * height,
            preset.avatar.r * width,
            0,
            Math.PI * 2,
        );
        ctx.stroke();
    }
    ctx.restore();
}

export type DrawnDesign = { width: number; height: number; notes: string[] };

export function drawDesign(
    canvas: HTMLCanvasElement,
    kind: DesignKind,
    options: DesignOptions,
    photo?: Photo,
    guides = false,
): DrawnDesign {
    const notes: string[] = [];
    const size = designSize(kind, options, photo);
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ...size, notes: ['This browser can’t draw images'] };
    const band = kind === 'caption' ? captionHeight(ctx, options, size.width) : 0;
    const width = size.width;
    const height = size.height + band;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    if (kind === 'caption' || kind === 'meme') {
        const top = kind === 'caption' && options.position.toLowerCase() === 'top' ? band : 0;
        if (photo) ctx.drawImage(photo.image, 0, top, size.width, size.height);
        else fillBackground(ctx, options, width, height);
        if (kind === 'meme') drawMemeText(ctx, options, width, height, notes);
        else if (band) drawCaption(ctx, options, width, band, top ? 0 : size.height);
        return { width, height, notes };
    }
    ctx.save();
    if (options.round) {
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
        ctx.clip();
    }
    fillBackground(ctx, options, width, height, photo);
    if (photo) {
        const scale = drawPhoto(ctx, options, photo, width, height);
        if (scale > 1.5)
            notes.push(
                `The photo is ${photo.width} × ${photo.height} px and is enlarged ${scale.toFixed(1)}×, so it may look soft`,
            );
        if (kind === 'poster' && options.overlay > 0) {
            ctx.fillStyle = `rgb(0 0 0 / ${Math.min(0.9, options.overlay / 100)})`;
            ctx.fillRect(0, 0, width, height);
        }
    }
    ctx.restore();
    if (kind === 'poster') drawPoster(ctx, options, width, height, notes);
    if (guides && options.guides) drawGuides(ctx, options, width, height);
    return { width, height, notes };
}

export const IMAGE_FORMATS: Record<string, { type: string; extension: string; quality?: number }> =
    {
        PNG: { type: 'image/png', extension: 'png' },
        JPEG: { type: 'image/jpeg', extension: 'jpg', quality: 0.92 },
        WebP: { type: 'image/webp', extension: 'webp', quality: 0.92 },
    };

export function exportDesign(
    kind: DesignKind,
    options: DesignOptions,
    photo: Photo | undefined,
    format: string,
): Promise<Blob> {
    const canvas = document.createElement('canvas');
    drawDesign(canvas, kind, options, photo, false);
    const chosen =
        IMAGE_FORMATS[format] ?? (IMAGE_FORMATS.PNG as { type: string; quality?: number });
    if (chosen.type === 'image/jpeg') {
        const flat = document.createElement('canvas');
        flat.width = canvas.width;
        flat.height = canvas.height;
        const ctx = flat.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, flat.width, flat.height);
            ctx.drawImage(canvas, 0, 0);
        }
        return toBlob(flat, chosen.type, chosen.quality);
    }
    return toBlob(canvas, chosen.type, chosen.quality);
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
    return new Promise<Blob>((done, fail) =>
        canvas.toBlob(
            (blob) =>
                blob && blob.type === type
                    ? done(blob)
                    : fail(
                          new Error(
                              `This browser can’t save ${type.replace('image/', '').toUpperCase()} images`,
                          ),
                      ),
            type,
            quality,
        ),
    );
}

console.assert(presetNamed('youtube banner').width === 2560, 'presets are found by name');
console.assert(
    isLight('#ffffff') && !isLight('#172554') && !isLight('white'),
    'light colours are told apart from dark ones',
);
console.assert(presetNamed('nope').name === 'Instagram post', 'an unknown preset falls back');
