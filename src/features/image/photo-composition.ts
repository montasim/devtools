import type { DesignValues } from '@/features/design/specs';
import type { Region } from '@/features/security/file-redaction';

import { canvasAt } from './browser-canvas';
import type { Picture } from './image';
import type { ImageWorkflow } from './image-workflows';
import { enabled, number, string } from './photo-effects';

const position = (values: DesignValues, key: string) => number(values, key, 50) / 100;

/** Exact size: the pixel rectangle, kept inside the image (0 width or height = to the edge). */
export function exactRect(image: { width: number; height: number }, values: DesignValues) {
    const px = (key: string) => Math.max(0, Math.round(number(values, key, 0)));
    const x = Math.min(px('cropLeft'), image.width - 1);
    const y = Math.min(px('cropTop'), image.height - 1);
    const w = Math.min(px('cropWidth') || image.width, image.width - x);
    const h = Math.min(px('cropHeight') || image.height, image.height - y);
    return { x, y, w, h };
}

export function transformed(image: Picture, values: DesignValues, region?: Region, circle = false) {
    const exact =
        !region && !circle && string(values, 'ratio', 'Original') === 'Exact size'
            ? exactRect(image, values)
            : null;
    const [a, b] = string(values, 'ratio', 'Original').split(':').map(Number);
    const ratio = circle ? 1 : a / b;
    const w = exact
        ? exact.w
        : region
          ? Math.max(1, Math.round(image.width * region.width))
          : Math.round(ratio ? Math.min(image.width, image.height * ratio) : image.width);
    const h = exact
        ? exact.h
        : region
          ? Math.max(1, Math.round(image.height * region.height))
          : Math.round(ratio ? Math.min(image.height, image.width / ratio) : image.height);
    const x = exact
        ? exact.x
        : region
          ? Math.floor(region.x * image.width)
          : Math.round((image.width - w) * position(values, 'anchorX'));
    const y = exact
        ? exact.y
        : region
          ? Math.floor(region.y * image.height)
          : Math.round((image.height - h) * position(values, 'anchorY'));
    const angle = (number(values, 'angle') * Math.PI) / 180;
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const width = Math.max(1, Math.ceil(w * cos + h * sin - 1e-9));
    const height = Math.max(1, Math.ceil(w * sin + h * cos - 1e-9));
    const result = canvasAt(width, height);
    const ctx = result.context;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(angle);
    ctx.scale(enabled(values, 'flipX') ? -1 : 1, enabled(values, 'flipY') ? -1 : 1);
    if (circle) {
        ctx.beginPath();
        ctx.arc(0, 0, w / 2, 0, 2 * Math.PI);
        ctx.clip();
    }
    ctx.drawImage(image.bitmap, x, y, w, h, -w / 2, -h / 2, w, h);
    ctx.restore();
    return result;
}

export function roundImage(source: HTMLCanvasElement, radius: number) {
    const result = canvasAt(source.width, source.height);
    result.context.beginPath();
    result.context.roundRect(
        0,
        0,
        source.width,
        source.height,
        Math.min(radius, source.width / 2, source.height / 2),
    );
    result.context.clip();
    result.context.drawImage(source, 0, 0);
    return result;
}

export function textOverlay(context: CanvasRenderingContext2D, values: DesignValues) {
    const label = string(values, 'text');
    if (!label.trim()) return;
    const { width, height } = context.canvas;
    const fontSize = number(values, 'fontSize', 36);
    const x = position(values, 'anchorX') * (width - 1);
    const y = position(values, 'anchorY') * (height - 1);
    context.save();
    context.globalAlpha = number(values, 'opacity', 100) / 100;
    context.font = '600 ' + fontSize + 'px ' + string(values, 'font', 'system-ui');
    context.fillStyle = string(values, 'color', '#ffffff');
    context.strokeStyle = string(values, 'outline', '#172033');
    context.lineWidth = number(values, 'outlineWidth', 2);
    context.lineJoin = 'round';
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    const paint = (left: number, top: number) => {
        if (context.lineWidth > 0 && number(values, 'outlineWidth', 2) > 0)
            context.strokeText(label, left, top, width * 0.95);
        context.fillText(label, left, top, width * 0.95);
    };
    if (enabled(values, 'repeat')) {
        const horizontal = Math.max(
            80,
            fontSize * 4,
            context.measureText(label).width + fontSize * 2,
        );
        const vertical = Math.max(48, fontSize * 3);
        for (let row = 0; row * vertical < height; row++) {
            for (let col = 0; col * horizontal < width; col++)
                paint((col + (row % 2 ? 0.25 : 0.7)) * horizontal, (row + 0.5) * vertical);
        }
    } else paint(x, y);
    context.restore();
}

export function overlayImage(
    context: CanvasRenderingContext2D,
    overlay: Picture,
    values: DesignValues,
) {
    const { width, height } = context.canvas;
    const scale = Math.min(
        (width * number(values, 'layerSize', 32)) / 100 / overlay.width,
        height / overlay.height,
    );
    const w = scale * overlay.width,
        h = scale * overlay.height;
    context.save();
    context.globalAlpha = number(values, 'layerOpacity', 80) / 100;
    context.drawImage(
        overlay.bitmap,
        (width - w) * position(values, 'layerX'),
        (height - h) * position(values, 'layerY'),
        w,
        h,
    );
    context.restore();
}

type FrameStyle = 'Plain' | 'Browser' | 'macOS' | 'Windows' | 'Phone' | 'Laptop';
export function frameStyle(slug: ImageWorkflow, values: DesignValues): FrameStyle {
    switch (slug) {
        case 'browser-frame':
            return 'Browser';
        case 'macos-frame':
            return 'macOS';
        case 'windows-frame':
            return 'Windows';
        case 'phone-frame':
            return 'Phone';
        case 'laptop-frame':
            return 'Laptop';
        case 'screenshot-studio':
            return string(values, 'frame', 'Browser') as FrameStyle;
        default:
            return 'Plain';
    }
}

export function frameImage(
    source: HTMLCanvasElement,
    style: FrameStyle,
    values: DesignValues,
    regions: Region[] = [],
) {
    const device = style === 'Phone' || style === 'Laptop';
    const laptop = style === 'Laptop';
    const header =
        style === 'Browser' ? 46 : style === 'macOS' || style === 'Windows' ? 34 : device ? 20 : 0;
    const pad = number(values, 'padding', 40);
    const rim = device ? 12 : number(values, 'border');
    const base = device ? (laptop ? 26 : 16) : rim;
    const inset = pad + (laptop ? 22 : 0);
    const width = source.width + 2 * (inset + rim);
    const top = header || rim;
    const height = source.height + 2 * pad + top + base;
    const canvas = canvasAt(width, height);
    const ctx = canvas.context;
    ctx.fillStyle = string(values, 'background', '#eef2ff');
    ctx.fillRect(0, 0, width, height);
    const w = source.width + rim * 2,
        h = height - pad * 2;
    const radius = Math.min(w / 2, h / 2, style === 'Phone' ? 32 : number(values, 'radius', 20));
    ctx.beginPath();
    ctx.roundRect(inset, pad, w, h, radius);
    ctx.fillStyle = device
        ? values.device === 'Light'
            ? '#cbd5e1'
            : '#172033'
        : string(values, 'borderColor', '#ffffff');
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.38)';
    ctx.shadowBlur = number(values, 'shadow', 20);
    ctx.shadowOffsetY = number(values, 'shadow', 20) / 2;
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.clip();
    if (header && !device) {
        ctx.fillStyle = style === 'Windows' ? '#edf1f6' : '#f8fafc';
        ctx.fillRect(inset, pad, w, header);
        ctx.fillStyle = '#334155';
        ctx.font = '13px system-ui';
        ctx.textBaseline = 'middle';
        if (style === 'Browser' || style === 'macOS') {
            ['#fb7185', '#fbbf24', '#4ade80'].forEach((fill, index) => {
                if (18 + index * 14 >= w) return;
                ctx.beginPath();
                ctx.arc(inset + 14 + index * 14, pad + header / 2, 4, 0, 2 * Math.PI);
                ctx.fillStyle = fill;
                ctx.fill();
            });
        }
        if (style === 'Browser' && w > 140) {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.roundRect(inset + 65, pad + 10, w - 78, 26, 7);
            ctx.fill();
        }
        if (w > 85) {
            ctx.fillStyle = '#334155';
            ctx.fillText(
                style === 'Browser'
                    ? [string(values, 'title'), string(values, 'address')]
                          .filter(Boolean)
                          .join(' · ')
                    : string(values, 'title', 'Preview'),
                inset + (style === 'Windows' ? 12 : 76),
                pad + header / 2,
                Math.max(1, w - 80),
            );
        }
        if (style === 'Windows' && w > 145)
            ctx.fillText('−  □  ×', inset + w - 54, pad + header / 2);
    }
    const photoX = inset + rim;
    const photoY = pad + top;
    ctx.drawImage(source, photoX, photoY);
    ctx.lineWidth = number(values, 'markerSize', 4);
    ctx.strokeStyle = string(values, 'markerColor', '#ff3b63');
    for (const box of regions)
        ctx.strokeRect(
            photoX + box.x * source.width,
            photoY + box.y * source.height,
            box.width * source.width,
            box.height * source.height,
        );
    ctx.restore();
    if (laptop) {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.roundRect(pad, height - pad - 10, width - 2 * pad, 12, 5);
        ctx.fill();
    }
    return canvas;
}

export function combineImages(images: Picture[], vertical: boolean, values: DesignValues) {
    const gap = number(values, 'gap');
    const widths = images.map(({ width }) => width);
    const heights = images.map(({ height }) => height);
    const sum = (values: number[]) =>
        values.reduce((total, value) => total + value, 0) + gap * (values.length - 1);
    const result = canvasAt(
        vertical ? Math.max(...widths) : sum(widths),
        vertical ? sum(heights) : Math.max(...heights),
    );
    result.context.fillStyle = string(values, 'background', '#eef2ff');
    result.context.fillRect(0, 0, result.canvas.width, result.canvas.height);
    let offset = 0;
    for (const { width, height, bitmap } of images) {
        result.context.drawImage(
            bitmap,
            vertical ? Math.round((result.canvas.width - width) / 2) : offset,
            vertical ? offset : Math.round((result.canvas.height - height) / 2),
        );
        offset += (vertical ? height : width) + gap;
    }
    return result;
}

export function compareImages(first: Picture, second: Picture, values: DesignValues) {
    const width = Math.max(first.width, second.width);
    const height = Math.max(first.height, second.height);
    const result = canvasAt(width, height);
    const ctx = result.context;
    ctx.drawImage(first.bitmap, 0, 0);
    if (values.mode === 'Difference') {
        const left = ctx.getImageData(0, 0, width, height);
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(second.bitmap, 0, 0);
        const right = ctx.getImageData(0, 0, width, height);
        for (let i = 0; i < left.data.length; i += 4) {
            for (let c = 0; c < 3; c++) {
                left.data[i + c] =
                    Math.abs(
                        left.data[i + c] * left.data[i + 3] - right.data[i + c] * right.data[i + 3],
                    ) / 255;
            }
            left.data[i + 3] = Math.max(left.data[i + 3], right.data[i + 3]);
        }
        ctx.putImageData(left, 0, 0);
    } else {
        const cut = Math.round((width * number(values, 'position', 50)) / 100);
        ctx.clearRect(cut, 0, width - cut, height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cut, 0, width - cut, height);
        ctx.clip();
        ctx.drawImage(second.bitmap, 0, 0);
        ctx.restore();
    }
    return result;
}
