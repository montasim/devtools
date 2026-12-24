export type PageRange = { pages: number[]; parts: number[][] } | { error: string };

export function parsePageRange(text: string, total: number): PageRange | undefined {
    const typed = text.trim();
    if (!typed) return undefined;
    const parts: number[][] = [];
    for (const item of typed
        .split(/[,;]+/)
        .map((part) => part.trim())
        .filter(Boolean)) {
        const match = /^(\d*)\s*(?:[-–]\s*(\d*))?$/.exec(item);
        if (!match || (!match[1] && !match[2])) return { error: `“${item}” isn’t a page range` };
        const from = match[1] ? Number(match[1]) : 1;
        const to = match[2] !== undefined ? (match[2] ? Number(match[2]) : total) : from;
        if (from < 1 || to < 1 || from > total || to > total)
            return { error: `Page ${Math.max(from, to)} is past the last page (${total})` };
        const step = from <= to ? 1 : -1;
        parts.push(
            Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + index * step),
        );
    }
    return { pages: [...new Set(parts.flat())].sort((a, b) => a - b), parts };
}

export function rangeLabel(pages: number[]) {
    const runs: string[] = [];
    let start = pages[0];
    pages.forEach((page, index) => {
        const next = pages[index + 1];
        if (next === page + 1) return;
        runs.push(start === page ? `${page}` : `${start}–${page}`);
        start = next;
    });
    return runs.join(', ');
}

const A4_INCHES: [number, number] = [8.27, 11.69];

export function pagePixels(dpi: number, inches: [number, number] = A4_INCHES) {
    return [Math.round(inches[0] * dpi), Math.round(inches[1] * dpi)] as const;
}

const BYTES_PER_PIXEL = {
    JPEG: (quality: number) => 0.03 + (quality / 100) ** 2 * 0.25,
    WebP: (quality: number) => 0.02 + (quality / 100) ** 2 * 0.17,
    PNG: () => 0.45,
};

export type ImageFormat = keyof typeof BYTES_PER_PIXEL;

export function imageBytes(format: ImageFormat, dpi: number, quality = 90) {
    const [width, height] = pagePixels(dpi);
    return width * height * BYTES_PER_PIXEL[format](quality);
}

export function compressedBytes(bytes: number, dpi: number, quality: number) {
    const images = bytes * 0.7;
    const scale =
        Math.min(1, (dpi / 300) ** 2) * (BYTES_PER_PIXEL.JPEG(quality) / BYTES_PER_PIXEL.JPEG(95));
    return bytes - images + images * scale;
}

export function byteSize(bytes: number) {
    if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function textMatches(lines: string[], query: string) {
    const wanted = query.trim().toLowerCase();
    if (!wanted) return 0;
    return lines.reduce((sum, line) => sum + line.toLowerCase().split(wanted).length - 1, 0);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.assert(parsePageRange('  ', 12) === undefined, 'blank range');
console.assert(
    same(parsePageRange('1-3, 5, 11-', 12), {
        pages: [1, 2, 3, 5, 11, 12],
        parts: [[1, 2, 3], [5], [11, 12]],
    }),
    'ranges',
);
console.assert('error' in (parsePageRange('Zed 42', 12) ?? {}), 'bad range');
console.assert('error' in (parsePageRange('13', 12) ?? {}), 'past the end');
console.assert(rangeLabel([1, 2, 3, 5, 7, 8]) === '1–3, 5, 7–8', 'range label');
console.assert(same(pagePixels(144), [1191, 1683]), 'A4 at 144 DPI');
console.assert(imageBytes('JPEG', 144, 50) < imageBytes('JPEG', 144, 90), 'quality shrinks');
console.assert(textMatches(['Pay in 30 days', 'days'], 'DAYS') === 2, 'matches');
console.assert(
    compressedBytes(1000, 120, 50) < compressedBytes(1000, 120, 90) &&
        compressedBytes(1000, 60, 70) < compressedBytes(1000, 240, 70),
    'compression follows resolution and quality',
);
