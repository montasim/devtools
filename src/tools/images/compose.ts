import {
    canvasFrom,
    canvasOf,
    colorOf,
    copyOf,
    penOf,
    pixelsOf,
    type Canvas,
    type Pen,
} from '@/tools/images/canvas';
import type { Area, Options } from '@/tools/images/options';
import {
    adjust,
    applyLook,
    blurPixels,
    clamp,
    noAdjustments,
    pixelate,
    warp,
    type Adjustments,
} from '@/tools/images/pixels';

const FONTS: Record<string, string> = {
    'system-ui': 'system-ui, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    monospace: 'Consolas, "SF Mono", Menlo, monospace',
    impact: 'Impact, "Arial Narrow Bold", "Oswald", sans-serif',
    handwritten: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
};

const radians = (degrees: number) => (degrees * Math.PI) / 180;

const shapeOf = (ratio: string) => {
    const [across = 0, down = 0] = ratio.split(':').map(Number);
    return across > 0 && down > 0 ? across / down : undefined;
};

export function crop(source: Canvas, x: number, y: number, width: number, height: number) {
    const left = clamp(Math.round(x), 0, source.width - 1);
    const top = clamp(Math.round(y), 0, source.height - 1);
    const w = clamp(Math.round(width), 1, source.width - left);
    const h = clamp(Math.round(height), 1, source.height - top);
    if (w === source.width && h === source.height) return source;
    const [canvas, pen] = canvasOf(w, h);
    pen.drawImage(source, left, top, w, h, 0, 0, w, h);
    return canvas;
}

export function cropToShape(source: Canvas, shape: number, anchorX: number, anchorY: number) {
    const width = Math.min(source.width, source.height * shape);
    const height = Math.min(source.height, source.width / shape);
    return crop(
        source,
        ((source.width - Math.round(width)) * anchorX) / 100,
        ((source.height - Math.round(height)) * anchorY) / 100,
        width,
        height,
    );
}

export function insideSize(width: number, height: number, angle: number) {
    const turned = Math.abs(radians(angle));
    const sin = Math.abs(Math.sin(turned));
    const cos = Math.abs(Math.cos(turned));
    const long = Math.max(width, height);
    const short = Math.min(width, height);
    if (short <= 2 * sin * cos * long || Math.abs(sin - cos) < 1e-10) {
        const half = short / 2;
        return width >= height
            ? { width: half / Math.max(sin, 1e-9), height: half / Math.max(cos, 1e-9) }
            : { width: half / Math.max(cos, 1e-9), height: half / Math.max(sin, 1e-9) };
    }
    const spread = cos * cos - sin * sin;
    return {
        width: (width * cos - height * sin) / spread,
        height: (height * cos - width * sin) / spread,
    };
}

export function rotate(source: Canvas, angle: number, flipX = false, flipY = false, trim = false) {
    const turned = ((angle % 360) + 360) % 360;
    if (!turned && !flipX && !flipY) return source;
    const sin = Math.abs(Math.sin(radians(turned)));
    const cos = Math.abs(Math.cos(radians(turned)));
    const width = Math.round(source.width * cos + source.height * sin);
    const height = Math.round(source.width * sin + source.height * cos);
    const [canvas, pen] = canvasOf(width, height);
    pen.translate(width / 2, height / 2);
    pen.rotate(radians(turned));
    pen.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    pen.drawImage(source, -source.width / 2, -source.height / 2);
    if (!trim || turned % 90 === 0) return canvas;
    const inner = insideSize(source.width, source.height, turned);
    const w = Math.floor(inner.width) - 1;
    const h = Math.floor(inner.height) - 1;
    return crop(canvas, (width - w) / 2, (height - h) / 2, w, h);
}

function straighten(source: Canvas, angle: number) {
    if (!angle) return source;
    const { width, height } = source;
    const sin = Math.abs(Math.sin(radians(angle)));
    const cos = Math.cos(radians(angle));
    const zoom = cos + sin * Math.max(width / height, height / width);
    const [canvas, pen] = canvasOf(width, height);
    pen.translate(width / 2, height / 2);
    pen.rotate(radians(angle));
    pen.scale(zoom, zoom);
    pen.drawImage(source, -width / 2, -height / 2);
    return canvas;
}

function perspective(source: Canvas, vertical: number, horizontal: number) {
    if (!vertical && !horizontal) return source;
    const { width, height } = source;
    const across = (Math.abs(vertical) / 100) * width * 0.35;
    const down = (Math.abs(horizontal) / 100) * height * 0.35;
    const top = vertical > 0 ? across : 0;
    const bottom = vertical < 0 ? across : 0;
    const left = horizontal < 0 ? down : 0;
    const right = horizontal > 0 ? down : 0;
    return canvasFrom(
        warp(
            pixelsOf(source),
            [
                [-top, -left],
                [width + top, -right],
                [width + bottom, height + right],
                [-bottom, height + left],
            ],
            width,
            height,
        ),
    );
}

export function transform(source: Canvas, o: Options): Canvas {
    const area = o.areas[0];
    let out = area
        ? crop(
              source,
              area.x * source.width,
              area.y * source.height,
              area.width * source.width,
              area.height * source.height,
          )
        : source;
    out = straighten(out, o.n('straighten'));
    out = rotate(out, o.n('angle'), o.b('flipX'), o.b('flipY'), o.b('trim'));
    out = perspective(out, o.n('vertical'), o.n('horizontal'));
    const shape = o.b('circle') ? 1 : shapeOf(o.s('ratio'));
    return shape ? cropToShape(out, shape, o.n('anchorX'), o.n('anchorY')) : out;
}

export function tone(source: Canvas, o: Options): Canvas {
    const adjustments = Object.fromEntries(
        Object.keys(noAdjustments).map((key) => [key, o.n(key)]),
    ) as Adjustments;
    const look = o.s('look');
    const share = ('lookStrength' in o.values ? o.n('lookStrength') : o.n('strength')) / 100;
    const changed = Object.values(adjustments).some(Boolean);
    const styled = Boolean(look) && look !== 'Original' && share > 0;
    if (!changed && !styled) return source;
    const pixels = pixelsOf(source);
    const adjusted = changed ? adjust(pixels, adjustments) : pixels;
    return canvasFrom(styled ? applyLook(adjusted, look, share) : adjusted);
}

export function frame(source: Canvas, o: Options): Canvas {
    const unit = Math.min(source.width, source.height) / 100;
    const border = o.n('border') * unit;
    const shadow = o.n('shadow') * unit;
    const radius = (o.b('circle') ? 50 : o.n('radius')) * unit;
    const padding = Math.max(o.n('padding') * unit, shadow * 1.6);
    const filled = !o.b('transparent') && 'transparent' in o.values;
    if (!border && !radius && !padding && !filled) return source;
    const [body, bodyPen] = canvasOf(source.width + border * 2, source.height + border * 2);
    bodyPen.save();
    bodyPen.beginPath();
    bodyPen.roundRect(border, border, source.width, source.height, radius);
    bodyPen.clip();
    bodyPen.drawImage(source, border, border);
    bodyPen.restore();
    if (border) {
        bodyPen.fillStyle = o.s('borderColor');
        bodyPen.beginPath();
        bodyPen.roundRect(0, 0, body.width, body.height, radius ? radius + border : 0);
        bodyPen.roundRect(border, border, source.width, source.height, radius);
        bodyPen.fill('evenodd');
    }
    const [canvas, pen] = canvasOf(body.width + padding * 2, body.height + padding * 2);
    if (filled) {
        pen.fillStyle = o.s('background');
        pen.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (shadow) {
        pen.shadowColor = 'rgba(0, 0, 0, 0.45)';
        pen.shadowBlur = shadow;
        pen.shadowOffsetY = shadow * 0.35;
    }
    pen.drawImage(body, padding, padding);
    return canvas;
}

function wrapped(pen: Pen, text: string, width: number) {
    return text.split(/\r?\n/).flatMap((line) => {
        const lines: string[] = [];
        let current = '';
        for (const word of line.split(' ')) {
            const next = current ? `${current} ${word}` : word;
            if (current && pen.measureText(next).width > width) {
                lines.push(current);
                current = word;
            } else current = next;
        }
        return [...lines, current];
    });
}

export function writeText(source: Canvas, o: Options): Canvas {
    const raw = o.s('text').trim();
    const opacity = o.n('opacity') / 100;
    if (!raw || !opacity) return source;
    const canvas = copyOf(source);
    const pen = penOf(canvas);
    const size = Math.max(4, (o.n('fontSize') / 100) * canvas.width);
    const outline = (o.n('outlineWidth') / 100) * size;
    const margin = Math.max(outline, canvas.width * 0.03);
    pen.font = `700 ${size}px ${FONTS[o.s('font')] ?? FONTS['system-ui']}`;
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    const lines = wrapped(
        pen,
        o.b('uppercase') ? raw.toLocaleUpperCase() : raw,
        canvas.width - margin * 2,
    );
    const width = Math.max(...lines.map((line) => pen.measureText(line).width));
    const height = lines.length * size * 1.2;
    const left = margin + ((canvas.width - margin * 2 - width) * o.n('anchorX')) / 100;
    const top = margin + ((canvas.height - margin * 2 - height) * o.n('anchorY')) / 100;
    const [layer, ink] = canvasOf(canvas.width, canvas.height);
    ink.font = pen.font;
    ink.textBaseline = 'middle';
    ink.textAlign = 'center';
    ink.lineJoin = 'round';
    lines.forEach((line, index) => {
        const y = top + size * 1.2 * (index + 0.5);
        if (outline) {
            ink.strokeStyle = o.s('outline');
            ink.lineWidth = outline * 2;
            ink.strokeText(line, left + width / 2, y);
        }
        ink.fillStyle = o.s('color');
        ink.fillText(line, left + width / 2, y);
    });
    pen.globalAlpha = opacity;
    pen.drawImage(layer, 0, 0);
    return canvas;
}

export function watermark(source: Canvas, o: Options): Canvas {
    const text = o.s('text').trim();
    if (!text) return source;
    const canvas = copyOf(source);
    const pen = penOf(canvas);
    const size = Math.max(4, (o.n('fontSize') / 100) * canvas.width);
    const weight = { Regular: 400, Bold: 700, Black: 900 }[o.s('weight')] ?? 700;
    pen.font = `${weight} ${size}px ${FONTS['system-ui']}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.globalAlpha = o.n('opacity') / 100;
    pen.fillStyle = o.s('color');
    if (o.b('dropShadow')) {
        pen.shadowColor = 'rgba(0, 0, 0, 0.55)';
        pen.shadowBlur = size * 0.12;
        pen.shadowOffsetY = size * 0.05;
    }
    const width = pen.measureText(text).width;
    const angle = radians(o.n('angle'));
    if (o.b('repeat')) {
        const reach = Math.hypot(canvas.width, canvas.height) / 2;
        const across = width + size * 2;
        const down = size * 3.2;
        pen.translate(canvas.width / 2, canvas.height / 2);
        pen.rotate(angle);
        for (let row = -Math.ceil(reach / down); row * down <= reach; row++)
            for (
                let column = -Math.ceil(reach / across) - 1;
                column * across <= reach + across;
                column++
            )
                pen.fillText(text, (column + (row % 2 ? 0.5 : 0)) * across, row * down);
        return canvas;
    }
    const wide = Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * size;
    const tall = Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * size;
    const margin = canvas.width * 0.02;
    pen.translate(
        margin + wide / 2 + ((canvas.width - margin * 2 - wide) * o.n('anchorX')) / 100,
        margin + tall / 2 + ((canvas.height - margin * 2 - tall) * o.n('anchorY')) / 100,
    );
    pen.rotate(angle);
    pen.fillText(text, 0, 0);
    return canvas;
}

export const edit = (source: Canvas, o: Options) =>
    frame(writeText(tone(transform(source, o), o), o), o);

export type Cover = 'black' | 'blur' | 'pixelate';

export function cover(source: Canvas, areas: Area[], how: Cover, amount: number) {
    const canvas = copyOf(source);
    const pen = penOf(canvas);
    for (const area of areas) {
        const x = Math.floor(area.x * canvas.width);
        const y = Math.floor(area.y * canvas.height);
        const width = Math.min(canvas.width - x, Math.ceil(area.width * canvas.width) + 1);
        const height = Math.min(canvas.height - y, Math.ceil(area.height * canvas.height) + 1);
        if (width < 1 || height < 1) continue;
        if (how === 'black') {
            pen.fillStyle = '#000000';
            pen.fillRect(x, y, width, height);
            continue;
        }
        const part = pen.getImageData(x, y, width, height);
        const hidden =
            how === 'blur'
                ? blurPixels(part, Math.max(2, (Math.min(width, height) * amount) / 250))
                : pixelate(part, amount);
        pen.putImageData(
            new ImageData(hidden.data as Uint8ClampedArray<ArrayBuffer>, width, height),
            x,
            y,
        );
    }
    return canvas;
}

export type Shell = 'Plain' | 'Browser' | 'macOS' | 'Windows' | 'Phone' | 'Laptop';

function shortened(pen: Pen, text: string, width: number) {
    if (pen.measureText(text).width <= width) return text;
    let end = text.length;
    while (end > 0 && pen.measureText(`${text.slice(0, end)}…`).width > width) end -= 1;
    return end ? `${text.slice(0, end)}…` : '';
}

function windowShell(shot: Canvas, shell: Shell, o: Options, corner: number) {
    const dark = o.s('theme') === 'Dark';
    const unit = clamp(shot.width / 1200, 0.35, 4);
    const browser = shell === 'Browser';
    const bar = Math.round((browser ? 84 : 40) * unit);
    const [canvas, pen] = canvasOf(shot.width, shot.height + bar);
    const ink = dark ? '#e5e7eb' : '#374151';
    pen.beginPath();
    pen.roundRect(0, 0, canvas.width, canvas.height, corner);
    pen.clip();
    pen.fillStyle = dark ? '#1f2430' : '#eceff3';
    pen.fillRect(0, 0, canvas.width, bar);
    pen.drawImage(shot, 0, bar);
    pen.textBaseline = 'middle';
    pen.font = `500 ${15 * unit}px ${FONTS['system-ui']}`;
    const row = 20 * unit;
    if (shell !== 'Windows')
        ['#ff5f57', '#febc2e', '#28c840'].forEach((color, index) => {
            pen.fillStyle = color;
            pen.beginPath();
            pen.arc((22 + index * 21) * unit, row, 6.5 * unit, 0, Math.PI * 2);
            pen.fill();
        });
    else {
        pen.strokeStyle = ink;
        pen.lineWidth = 1.4 * unit;
        const right = canvas.width - 24 * unit;
        pen.beginPath();
        pen.moveTo(right - 5 * unit, row - 5 * unit);
        pen.lineTo(right + 5 * unit, row + 5 * unit);
        pen.moveTo(right + 5 * unit, row - 5 * unit);
        pen.lineTo(right - 5 * unit, row + 5 * unit);
        pen.rect(right - 51 * unit, row - 5 * unit, 10 * unit, 10 * unit);
        pen.moveTo(right - 97 * unit, row);
        pen.lineTo(right - 87 * unit, row);
        pen.stroke();
    }
    const title = o.s('title');
    pen.fillStyle = ink;
    if (browser) {
        const tab = Math.min(240 * unit, canvas.width - 110 * unit);
        pen.fillStyle = dark ? '#343b4a' : '#ffffff';
        pen.beginPath();
        pen.roundRect(96 * unit, 6 * unit, tab, 36 * unit, [9 * unit, 9 * unit, 0, 0]);
        pen.fill();
        pen.fillRect(0, 40 * unit, canvas.width, 44 * unit);
        pen.fillStyle = ink;
        pen.fillText(shortened(pen, title, tab - 28 * unit), 110 * unit, 23 * unit);
        pen.fillStyle = dark ? '#1f2430' : '#eceff3';
        pen.beginPath();
        pen.roundRect(18 * unit, 47 * unit, canvas.width - 36 * unit, 30 * unit, 15 * unit);
        pen.fill();
        pen.fillStyle = ink;
        pen.fillText(
            shortened(pen, o.s('address'), canvas.width - 80 * unit),
            36 * unit,
            62.5 * unit,
        );
    } else if (shell === 'Windows')
        pen.fillText(shortened(pen, title, canvas.width - 160 * unit), 16 * unit, row);
    else {
        pen.textAlign = 'center';
        pen.fillText(shortened(pen, title, canvas.width - 190 * unit), canvas.width / 2, row);
    }
    return canvas;
}

function deviceShell(shot: Canvas, shell: Shell, o: Options) {
    const dark = o.s('theme') === 'Dark';
    const body = dark ? '#15171c' : '#e3e6ea';
    const edge = dark ? '#3a3f49' : '#b8bec7';
    const short = Math.min(shot.width, shot.height);
    if (shell === 'Phone') {
        const bezel = short * 0.045;
        const round = short * 0.13;
        const [canvas, pen] = canvasOf(shot.width + bezel * 2, shot.height + bezel * 2);
        pen.fillStyle = edge;
        pen.beginPath();
        pen.roundRect(0, 0, canvas.width, canvas.height, round);
        pen.fill();
        pen.fillStyle = body;
        pen.beginPath();
        const rim = bezel * 0.18;
        pen.roundRect(rim, rim, canvas.width - rim * 2, canvas.height - rim * 2, round - rim);
        pen.fill();
        pen.save();
        pen.beginPath();
        pen.roundRect(bezel, bezel, shot.width, shot.height, round - bezel);
        pen.clip();
        pen.drawImage(shot, bezel, bezel);
        pen.restore();
        if (shot.height > shot.width) {
            pen.fillStyle = '#08090b';
            pen.beginPath();
            const pill = shot.width * 0.27;
            pen.roundRect(
                (canvas.width - pill) / 2,
                bezel + shot.width * 0.025,
                pill,
                shot.width * 0.07,
                shot.width * 0.035,
            );
            pen.fill();
        }
        return canvas;
    }
    const bezel = shot.width * 0.022;
    const side = shot.width * 0.1;
    const base = shot.width * 0.035;
    const lid = shot.height + bezel * 2.4;
    const [canvas, pen] = canvasOf(shot.width + bezel * 2 + side * 2, lid + base);
    pen.fillStyle = dark ? '#15171c' : '#23262d';
    pen.beginPath();
    pen.roundRect(side, 0, shot.width + bezel * 2, lid, [bezel * 1.4, bezel * 1.4, 0, 0]);
    pen.fill();
    pen.drawImage(shot, side + bezel, bezel * 1.2);
    pen.fillStyle = dark ? '#4a505c' : '#cfd4db';
    pen.beginPath();
    pen.roundRect(0, lid, canvas.width, base, [base * 0.15, base * 0.15, base * 0.8, base * 0.8]);
    pen.fill();
    pen.fillStyle = dark ? '#2c313a' : '#aeb5bf';
    pen.beginPath();
    pen.roundRect(canvas.width * 0.44, lid, canvas.width * 0.12, base * 0.35, [
        0,
        0,
        base * 0.3,
        base * 0.3,
    ]);
    pen.fill();
    return canvas;
}

function tilt(source: Canvas, up: number, side: number) {
    if (!up && !side) return source;
    const { width, height } = source;
    const far = Math.max(width, height) * 2.2;
    const corners = [
        [-width / 2, -height / 2],
        [width / 2, -height / 2],
        [width / 2, height / 2],
        [-width / 2, height / 2],
    ].map(([x = 0, y = 0]) => {
        const z1 = x * Math.sin(radians(side));
        const x1 = x * Math.cos(radians(side));
        const y2 = y * Math.cos(radians(up)) - z1 * Math.sin(radians(up));
        const z2 = y * Math.sin(radians(up)) + z1 * Math.cos(radians(up));
        const near = far / (far + z2);
        return [x1 * near, y2 * near] as [number, number];
    });
    const left = Math.min(...corners.map(([x]) => x));
    const top = Math.min(...corners.map(([, y]) => y));
    const right = Math.max(...corners.map(([x]) => x));
    const bottom = Math.max(...corners.map(([, y]) => y));
    return canvasFrom(
        warp(
            pixelsOf(source),
            corners.map(([x, y]) => [x - left, y - top]),
            Math.ceil(right - left),
            Math.ceil(bottom - top),
        ),
    );
}

function paintBackdrop(pen: Pen, canvas: Canvas, shot: Canvas, o: Options) {
    const mode = o.s('backgroundMode');
    if (mode === 'None') return;
    if (mode === 'Blurred') {
        const small = copyOf(shot, 96, Math.max(1, (96 * shot.height) / shot.width));
        const soft = canvasFrom(blurPixels(pixelsOf(small), 5));
        const zoom = Math.max(canvas.width / soft.width, canvas.height / soft.height) * 1.1;
        const width = soft.width * zoom;
        const height = soft.height * zoom;
        pen.drawImage(
            soft,
            (canvas.width - width) / 2,
            (canvas.height - height) / 2,
            width,
            height,
        );
        return;
    }
    pen.fillStyle = o.s('background');
    if (mode === 'Gradient') {
        const angle = radians(o.n('backgroundAngle') - 90);
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        const reach = (Math.abs(canvas.width * x) + Math.abs(canvas.height * y)) / 2;
        const gradient = pen.createLinearGradient(
            canvas.width / 2 - x * reach,
            canvas.height / 2 - y * reach,
            canvas.width / 2 + x * reach,
            canvas.height / 2 + y * reach,
        );
        gradient.addColorStop(0, o.s('background'));
        gradient.addColorStop(1, o.s('background2'));
        pen.fillStyle = gradient;
    }
    pen.fillRect(0, 0, canvas.width, canvas.height);
}

function highlighted(source: Canvas, o: Options) {
    if (!o.areas.length) return source;
    const canvas = copyOf(source);
    const pen = penOf(canvas);
    pen.strokeStyle = o.s('markerColor');
    pen.lineWidth = o.n('markerSize') * Math.max(1, canvas.width / 1200);
    for (const area of o.areas) {
        pen.beginPath();
        pen.roundRect(
            area.x * canvas.width,
            area.y * canvas.height,
            area.width * canvas.width,
            area.height * canvas.height,
            pen.lineWidth * 2,
        );
        pen.stroke();
    }
    return canvas;
}

export function mockup(source: Canvas, shell: Shell, o: Options): Canvas {
    const shot = highlighted(source, o);
    const corner = (Math.min(shot.width, shot.height) * o.n('radius')) / 100;
    let body: Canvas;
    if (shell === 'Phone' || shell === 'Laptop') body = deviceShell(shot, shell, o);
    else if (shell === 'Plain') {
        const [plain, pen] = canvasOf(shot.width, shot.height);
        pen.beginPath();
        pen.roundRect(0, 0, shot.width, shot.height, corner);
        pen.clip();
        pen.drawImage(shot, 0, 0);
        body = plain;
    } else body = windowShell(shot, shell, o, corner);
    body = rotate(tilt(body, o.n('tiltY'), o.n('tiltX')), o.n('angle'));
    const padding = (Math.max(body.width, body.height) * o.n('padding')) / 100;
    const caption = o.s('text').trim();
    const words = caption ? (body.width * o.n('fontSize')) / 100 : 0;
    let width = body.width + padding * 2;
    let height = body.height + padding * 2 + words * 1.6;
    const shape = shapeOf(o.s('aspect'));
    if (shape) {
        if (width / height < shape) width = height * shape;
        else height = width / shape;
    }
    const [canvas, pen] = canvasOf(width, height);
    paintBackdrop(pen, canvas, shot, o);
    const left = (canvas.width - body.width) / 2;
    const top = (canvas.height - body.height - words * 1.6) / 2 + words * 1.6;
    const shade = o.n('shadow') / 100;
    pen.save();
    if (shade) {
        const size = Math.max(body.width, body.height);
        pen.shadowColor = colorOf('#000000', shade * 0.8);
        pen.shadowBlur = size * 0.05;
        pen.shadowOffsetY = size * 0.018;
    }
    pen.drawImage(body, left, top);
    pen.restore();
    if (caption) {
        pen.font = `700 ${words}px ${FONTS['system-ui']}`;
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        pen.fillStyle = o.s('color');
        pen.fillText(
            shortened(pen, caption, canvas.width * 0.94),
            canvas.width / 2,
            top - words * 0.9,
        );
    }
    return canvas;
}

const PLACES: Record<string, number> = {
    Start: 0,
    Top: 0,
    Left: 0,
    Center: 0.5,
    End: 1,
    Bottom: 1,
    Right: 1,
};

export function join(sources: Canvas[], across: boolean, o: Options): Canvas {
    const thick = (canvas: Canvas) => (across ? canvas.height : canvas.width);
    const long = (canvas: Canvas) => (across ? canvas.width : canvas.height);
    const wanted = Math.min(...sources.map(thick));
    const pieces = o.b('match')
        ? sources.map((canvas) =>
              thick(canvas) === wanted
                  ? canvas
                  : copyOf(
                        canvas,
                        Math.round((canvas.width * wanted) / thick(canvas)),
                        Math.round((canvas.height * wanted) / thick(canvas)),
                    ),
          )
        : sources;
    const gap = o.n('gap');
    const length = pieces.reduce((sum, canvas) => sum + long(canvas), gap * (pieces.length - 1));
    const depth = Math.max(...pieces.map(thick));
    const [canvas, pen] = across ? canvasOf(length, depth) : canvasOf(depth, length);
    if (!o.b('transparent')) {
        pen.fillStyle = o.s('background');
        pen.fillRect(0, 0, canvas.width, canvas.height);
    }
    const place = PLACES[o.s('align')] ?? 0.5;
    let at = 0;
    for (const piece of pieces) {
        const side = Math.round((depth - thick(piece)) * place);
        pen.drawImage(piece, across ? at : side, across ? side : at);
        at += long(piece) + gap;
    }
    return canvas;
}

export function contactSheet(shots: { name: string; canvas: Canvas }[], o: Options): Canvas {
    const columns = Math.min(shots.length, o.n('columns'));
    const rows = Math.ceil(shots.length / columns);
    const tile = o.n('tile');
    const gap = o.n('gap');
    const small = Math.max(11, Math.round(tile * 0.05));
    const label = o.b('captions') ? Math.round(small * 2) : 0;
    const title = o.s('title').trim();
    const width = columns * tile + (columns + 1) * gap;
    const head = title ? Math.round(clamp(width * 0.035, 18, 72)) : 0;
    const [canvas, pen] = canvasOf(width, rows * (tile + label) + (rows + 1) * gap + head * 1.8);
    pen.fillStyle = o.s('background');
    pen.fillRect(0, 0, canvas.width, canvas.height);
    const back = pen.getImageData(0, 0, 1, 1).data;
    const light = 0.3 * (back[0] ?? 0) + 0.59 * (back[1] ?? 0) + 0.11 * (back[2] ?? 0) > 140;
    const ink = light ? '#1f2937' : '#f3f4f6';
    pen.textBaseline = 'middle';
    pen.fillStyle = ink;
    if (title) {
        pen.font = `700 ${head}px ${FONTS['system-ui']}`;
        pen.fillText(shortened(pen, title, width - gap * 2), gap, gap + head * 0.7);
    }
    pen.textAlign = 'center';
    pen.font = `500 ${small}px ${FONTS['system-ui']}`;
    shots.forEach(({ name, canvas: shot }, index) => {
        const x = gap + (index % columns) * (tile + gap);
        const y = gap + head * 1.8 + Math.floor(index / columns) * (tile + label + gap);
        const zoom = Math.min(tile / shot.width, tile / shot.height);
        const shown = copyOf(
            shot,
            Math.max(1, Math.round(shot.width * zoom)),
            Math.max(1, Math.round(shot.height * zoom)),
        );
        pen.drawImage(
            shown,
            Math.round(x + (tile - shown.width) / 2),
            Math.round(y + (tile - shown.height) / 2),
        );
        if (label) pen.fillText(shortened(pen, name, tile), x + tile / 2, y + tile + label / 2);
    });
    return canvas;
}

export function split(source: Canvas, columns: number, rows: number) {
    const parts: { row: number; column: number; canvas: Canvas }[] = [];
    const edge = (size: number, at: number, count: number) => Math.round((size * at) / count);
    for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
            const x = edge(source.width, column, columns);
            const y = edge(source.height, row, rows);
            parts.push({
                row: row + 1,
                column: column + 1,
                canvas: crop(
                    source,
                    x,
                    y,
                    edge(source.width, column + 1, columns) - x,
                    edge(source.height, row + 1, rows) - y,
                ),
            });
        }
    return parts;
}

const turnedInside = insideSize(100, 50, 90);
console.assert(
    Math.abs(turnedInside.width - 50) < 1e-6 && Math.abs(turnedInside.height - 100) < 1e-6,
    'a quarter turn swaps the sides',
);
const inside45 = insideSize(100, 100, 45);
console.assert(
    Math.abs(inside45.width - 70.7107) < 0.001 && Math.abs(inside45.height - 70.7107) < 0.001,
    'the largest upright square inside a square turned 45°',
);
