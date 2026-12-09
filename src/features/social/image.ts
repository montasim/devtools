import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import type { Picture } from '@/features/image/image';
import { SOCIAL_PRESETS, type Preset, type PresetId, type SocialImageSlug } from './specs';

export const SOCIAL_BACKGROUNDS = ['solid', 'gradient', 'blurred'] as const;
export const SOCIAL_FITS = ['cover', 'contain', 'stretch'] as const;
export const SOCIAL_ALIGN = ['left', 'center', 'right'] as const;
export const SOCIAL_TEXT_POSITION = ['top', 'middle', 'bottom'] as const;
export const SOCIAL_FONTS = ['sans-serif', 'Georgia', 'monospace', 'Impact'] as const;
export interface SocialImageOptions {
    preset: PresetId;
    fit: (typeof SOCIAL_FITS)[number];
    backgroundMode: (typeof SOCIAL_BACKGROUNDS)[number];
    background: string;
    accent: string;
    foreground: string;
    angle: number;
    zoom: number;
    x: number;
    y: number;
    overlay: number;
    font: (typeof SOCIAL_FONTS)[number];
    scale: number;
    alignment: (typeof SOCIAL_ALIGN)[number];
    position: (typeof SOCIAL_TEXT_POSITION)[number];
    title: string;
    secondary: string;
    marker: string;
    round: boolean;
    uppercase: boolean;
    guides: boolean;
}
export function imageDefaults(slug: SocialImageSlug): SocialImageOptions {
    const preset = Object.hasOwn(SOCIAL_PRESETS, slug) ? (slug as PresetId) : 'instagram-post';
    return {
        preset,
        fit: 'cover',
        backgroundMode: 'gradient',
        background: '#172554',
        accent: '#0f766e',
        foreground: '#ffffff',
        angle: 120,
        zoom: 100,
        x: 50,
        y: 50,
        overlay: 20,
        font: slug === 'meme' ? 'Impact' : 'sans-serif',
        scale: slug === 'caption-image' ? 5 : 9,
        alignment: slug === 'meme' ? 'center' : 'left',
        position: slug === 'caption-image' ? 'bottom' : 'middle',
        title: '',
        secondary: '',
        marker: '',
        round: false,
        uppercase: true,
        guides: true,
    };
}
export interface ImageLayout {
    width: number;
    height: number;
    photoHeight: number;
    photoTop: number;
    preset: Preset;
}
export function socialImageLayout(
    slug: SocialImageSlug,
    options: SocialImageOptions,
    picture?: Picture,
): ImageLayout {
    const preset: Preset = SOCIAL_PRESETS[options.preset];
    if (!picture || (slug !== 'meme' && slug !== 'caption-image'))
        return { ...preset, photoHeight: preset.height, photoTop: 0, preset };
    const scale = Math.min(1, 4096 / Math.max(picture.width, picture.height));
    const width = Math.max(1, Math.round(picture.width * scale));
    const photoHeight = Math.max(1, Math.round(picture.height * scale));
    const extra =
        slug === 'caption-image'
            ? Math.max(36, Math.round(Math.min(width, photoHeight) * 0.28))
            : 0;
    return {
        preset,
        width,
        height: photoHeight + extra,
        photoHeight,
        photoTop: options.position === 'top' ? extra : 0,
    };
}

function paintPhoto(
    ctx: CanvasRenderingContext2D,
    picture: Picture,
    width: number,
    height: number,
    fit: SocialImageOptions['fit'],
    zoomPercent: number,
    x: number,
    y: number,
    top: number,
) {
    const zoom = zoomPercent / 100;
    const ratioX = width / picture.width;
    const ratioY = height / picture.height;
    const ratio = fit === 'contain' ? Math.min(ratioX, ratioY) : Math.max(ratioX, ratioY);
    const drawWidth = picture.width * (fit === 'stretch' ? ratioX : ratio) * zoom;
    const drawHeight = picture.height * (fit === 'stretch' ? ratioY : ratio) * zoom;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, height);
    ctx.clip();
    ctx.drawImage(
        picture.bitmap,
        ((width - drawWidth) * x) / 100,
        top + ((height - drawHeight) * y) / 100,
        drawWidth,
        drawHeight,
    );
    ctx.restore();
}

const segmenter = new Intl.Segmenter();
function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
    const lines: string[] = [];
    for (const paragraph of text.trim().split(/\r?\n/u)) {
        let line = '';
        for (const word of paragraph.split(/\s+/u)) {
            const merged = line ? line + ' ' + word : word;
            if (ctx.measureText(merged).width <= width) {
                line = merged;
                continue;
            }
            if (line) lines.push(line);
            line = '';
            for (const { segment } of segmenter.segment(word)) {
                if (line && ctx.measureText(line + segment).width > width) {
                    lines.push(line);
                    line = '';
                }
                line += segment;
            }
        }
        lines.push(line);
    }
    if (lines.length <= maxLines) return lines;
    const clipped = lines.slice(0, maxLines);
    let tail = clipped[maxLines - 1];
    while (tail && ctx.measureText(tail + '…').width > width) tail = tail.slice(0, -1);
    clipped[maxLines - 1] = tail + '…';
    return clipped;
}

function paintText(
    ctx: CanvasRenderingContext2D,
    text: string,
    fontSize: number,
    font: string,
    width: number,
    available: number,
    x: number,
    top: number,
    position: SocialImageOptions['position'],
    outlined = false,
) {
    if (!text.trim()) return;
    const lineHeight = fontSize * 1.13;
    ctx.font = '700 ' + fontSize + 'px ' + font;
    const lines = wrapText(ctx, text, width, Math.max(1, Math.floor(available / lineHeight)));
    const blockHeight = lines.length * lineHeight;
    const offset =
        position === 'middle'
            ? (available - blockHeight) / 2
            : position === 'bottom'
              ? available - blockHeight
              : 0;
    if (outlined) {
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(2, fontSize * 0.1);
    }
    lines.forEach((line, index) => {
        const y = top + offset + index * lineHeight + fontSize / 12;
        if (outlined) ctx.strokeText(line, x, y, width);
        ctx.fillText(line, x, y, width);
    });
}

function draw(
    ctx: CanvasRenderingContext2D,
    slug: SocialImageSlug,
    layout: ImageLayout,
    options: SocialImageOptions,
    picture: Picture | undefined,
    guides: boolean,
    /** The original photo behind a cut-out one (for the blurred background). */
    backdrop = picture,
) {
    const { width, height, photoHeight, photoTop, preset } = layout;
    const smallest = Math.min(width, photoHeight);
    ctx.save();
    if (slug === 'profile-picture' && options.round) {
        ctx.beginPath();
        ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
        ctx.clip();
    }
    ctx.fillStyle = options.background;
    if (options.backgroundMode === 'gradient' && slug !== 'caption-image' && slug !== 'meme') {
        const angle = ((options.angle - 90) * Math.PI) / 180;
        const x = width / 2,
            y = height / 2;
        const size = Math.abs(Math.cos(angle) * x) + Math.abs(Math.sin(angle) * y);
        const dx = Math.cos(angle) * size,
            dy = Math.sin(angle) * size;
        const gradient = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
        gradient.addColorStop(0, options.background);
        gradient.addColorStop(1, options.accent);
        ctx.fillStyle = gradient;
    }
    ctx.fillRect(0, 0, width, height);
    if (picture) {
        const natural = slug === 'meme' || slug === 'caption-image';
        if (options.backgroundMode === 'blurred' && !natural) {
            ctx.save();
            ctx.filter = 'blur(' + Math.max(8, Math.round(smallest * 0.035)) + 'px)';
            paintPhoto(
                ctx,
                backdrop ?? picture,
                width,
                photoHeight,
                'cover',
                116,
                50,
                50,
                photoTop,
            );
            ctx.restore();
        }
        paintPhoto(
            ctx,
            picture,
            width,
            photoHeight,
            natural ? 'stretch' : options.fit,
            natural ? 100 : options.zoom,
            options.x,
            options.y,
            photoTop,
        );
        if (
            !natural &&
            !['image-resizer', 'profile-picture'].includes(slug) &&
            options.overlay > 0
        ) {
            ctx.fillStyle = 'rgb(0 0 0 / ' + options.overlay + '%)';
            ctx.fillRect(0, 0, width, height);
        }
    }
    if (!['image-resizer', 'profile-picture'].includes(slug)) {
        const padding = Math.max(4, smallest * 0.07);
        const inner = Math.max(1, width - padding * 2);
        const font = options.font === 'Impact' ? 'Impact, Arial Black, sans-serif' : options.font;
        const size = Math.max(8, Math.round((smallest * options.scale) / 100));
        const x =
            options.alignment === 'left'
                ? padding
                : options.alignment === 'right'
                  ? width - padding
                  : width / 2;
        ctx.textAlign = options.alignment;
        ctx.textBaseline = 'top';
        ctx.fillStyle = options.foreground;
        if (slug === 'meme') {
            const transform = (text: string) => (options.uppercase ? text.toUpperCase() : text);
            paintText(
                ctx,
                transform(options.title),
                size,
                font,
                inner,
                height * 0.36,
                x,
                padding / 2,
                'top',
                true,
            );
            paintText(
                ctx,
                transform(options.secondary),
                size,
                font,
                inner,
                height * 0.36,
                x,
                height * 0.64 - padding / 2,
                'bottom',
                true,
            );
        } else if (slug === 'caption-image') {
            const bandHeight = height - photoHeight;
            const top = photoTop ? 0 : photoHeight;
            paintText(
                ctx,
                options.title,
                Math.min(size, Math.max(8, bandHeight * 0.53)),
                font,
                inner,
                bandHeight,
                x,
                top,
                'middle',
            );
        } else {
            const secondary = options.secondary.trim();
            const marker = options.marker.trim();
            const subtitleSize = Math.round(size * 0.44);
            const markerSize = Math.round(size * 0.3);
            const titleBox = Math.max(size, height * (secondary ? 0.47 : 0.64));
            const secondaryBox = secondary ? subtitleSize * 2.38 : 0;
            const markerBox = marker ? markerSize * 1.7 : 0;
            const block = titleBox + secondaryBox + markerBox;
            const top =
                options.position === 'top'
                    ? padding
                    : options.position === 'bottom'
                      ? Math.max(padding, height - block - padding)
                      : Math.max(padding, (height - block) / 2);
            paintText(ctx, marker, markerSize, font, inner, markerBox, x, top, 'top');
            paintText(
                ctx,
                options.title,
                size,
                font,
                inner,
                titleBox,
                x,
                top + markerBox,
                options.position,
            );
            paintText(
                ctx,
                secondary,
                subtitleSize,
                font,
                inner,
                secondaryBox,
                x,
                top + markerBox + titleBox,
                'top',
            );
        }
    }
    ctx.restore();
    if (guides && slug !== 'meme' && slug !== 'caption-image') {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = Math.max(2, smallest * 0.008);
        ctx.lineWidth = Math.max(2, smallest * (slug === 'youtube-banner' ? 0.005 : 0.003));
        ctx.setLineDash([smallest * 0.018, smallest * 0.012]);
        if (preset.safe) ctx.strokeRect(...preset.safe);
        if (preset.avatar) {
            const [x, y, size] = preset.avatar;
            ctx.beginPath();
            ctx.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
            ctx.stroke();
        }
        ctx.restore();
    }
}

export function previewSocialImage(
    canvas: HTMLCanvasElement,
    slug: SocialImageSlug,
    layout: ImageLayout,
    options: SocialImageOptions,
    picture?: Picture,
    backdrop?: Picture,
) {
    const scale = Math.min(1, 1050 / Math.max(layout.width, layout.height));
    canvas.width = Math.max(1, Math.round(layout.width * scale));
    canvas.height = Math.max(1, Math.round(layout.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw images.');
    ctx.scale(canvas.width / layout.width, canvas.height / layout.height);
    draw(ctx, slug, layout, options, picture, options.guides, backdrop);
}

export async function exportSocialImage(
    slug: SocialImageSlug,
    layout: ImageLayout,
    options: SocialImageOptions,
    picture: Picture | undefined,
    mime: string,
    backdrop?: Picture,
) {
    const { canvas, context } = canvasAt(layout.width, layout.height);
    try {
        if (mime === 'image/jpeg') {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, layout.width, layout.height);
        }
        draw(context, slug, layout, options, picture, false, backdrop);
        return await encodeCanvas(canvas, mime);
    } finally {
        canvas.width = 0;
    }
}
