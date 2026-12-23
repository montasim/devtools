let brush: CanvasRenderingContext2D | null | undefined;

export function emWidth(text: string, font: string) {
    if (typeof document === 'undefined') return text.length * 0.5;
    brush ??= document.createElement('canvas').getContext('2d');
    if (!brush) return text.length * 0.5;
    brush.font = font;
    return brush.measureText(text).width / 100;
}
