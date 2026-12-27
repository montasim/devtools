type Picture = HTMLImageElement | HTMLVideoElement;
type Detector = new (options?: { formats?: string[] }) => {
    detect: (source: HTMLCanvasElement) => Promise<{ rawValue?: string }[]>;
};

const SIZES = [1600, 800, 400];

function pixelsOf(source: Picture, width: number, height: number, most: number) {
    const scale = Math.min(1, most / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('This browser can’t read pictures.');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { canvas, context };
}

async function byBrowser(canvas: HTMLCanvasElement) {
    const Reader = (window as Window & { BarcodeDetector?: Detector }).BarcodeDetector;
    if (!Reader) return undefined;
    const found = await new Reader({ formats: ['qr_code'] }).detect(canvas).catch(() => []);
    return found.find((item) => item.rawValue)?.rawValue;
}

export async function readQr(source: Picture, width: number, height: number, sizes = SIZES) {
    const { default: jsQR } = await import('jsqr');
    const longest = Math.max(width, height);
    const useful = sizes.filter((most, index) => index === 0 || most < longest);
    for (const most of useful) {
        const { canvas, context } = pixelsOf(source, width, height, most);
        const native = most === useful[0] ? await byBrowser(canvas) : undefined;
        if (native) return native;
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(data, canvas.width, canvas.height);
        const text = code && (code.data || String.fromCharCode(...code.binaryData));
        if (text) return text;
    }
    return undefined;
}
