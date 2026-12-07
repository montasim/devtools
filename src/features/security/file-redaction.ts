export interface Region {
    x: number;
    y: number;
    width: number;
    height: number;
}

export function regionBetween(x: number, y: number, endX: number, endY: number): Region {
    return {
        x: Math.min(x, endX),
        y: Math.min(y, endY),
        width: Math.abs(endX - x),
        height: Math.abs(endY - y),
    };
}

export function coverRegions(context: CanvasRenderingContext2D, regions: Region[]) {
    const { width, height } = context.canvas;
    context.fillStyle = '#000000';
    for (const region of regions) {
        const x = Math.floor(region.x * width);
        const y = Math.floor(region.y * height);
        context.fillRect(
            x,
            y,
            Math.ceil((region.x + region.width) * width) - x,
            Math.ceil((region.y + region.height) * height) - y,
        );
    }
}
