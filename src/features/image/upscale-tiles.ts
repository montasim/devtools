/** Each part's own area; the model sees a margin around it so seams don't show. */
export const TILE = 256;
export const OVERLAP = 16;

/** x/y/w/h: the part kept. sx/sy/sw/sh: the area sent to the model, margin included. */
export interface Tile {
    x: number;
    y: number;
    w: number;
    h: number;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
}

/** The image cut into parts that cover it exactly once. */
export function upscaleTiles(width: number, height: number, tile = TILE, overlap = OVERLAP) {
    const tiles: Tile[] = [];
    for (let y = 0; y < height; y += tile)
        for (let x = 0; x < width; x += tile) {
            const w = Math.min(tile, width - x);
            const h = Math.min(tile, height - y);
            const sx = Math.max(0, x - overlap);
            const sy = Math.max(0, y - overlap);
            tiles.push({
                x,
                y,
                w,
                h,
                sx,
                sy,
                sw: Math.min(width, x + w + overlap) - sx,
                sh: Math.min(height, y + h + overlap) - sy,
            });
        }
    return tiles;
}

/** The size within max pixels, keeping the shape; unchanged when it already fits. */
export function fitPixels(width: number, height: number, max: number) {
    if (width * height <= max) return { width, height };
    const k = Math.sqrt(max / (width * height));
    return {
        width: Math.max(1, Math.floor(width * k)),
        height: Math.max(1, Math.floor(height * k)),
    };
}
