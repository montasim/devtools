import { pixelsOf } from './image';

interface Detector {
    detect: (image: ImageBitmap) => Promise<{ rawValue: string }[]>;
}
type DetectorClass = {
    new (options: { formats: string[] }): Detector;
    getSupportedFormats?: () => Promise<string[]>;
};

/**
 * The text of the QR code in a picture, or null when there is none. The browser's own
 * BarcodeDetector first where it has one (fast); jsQR, loaded on first use, otherwise or when the
 * detector finds nothing.
 */
export async function readQr(bitmap: ImageBitmap): Promise<string | null> {
    const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
    if (Native) {
        try {
            const formats = await Native.getSupportedFormats?.();
            if (!formats || formats.includes('qr_code')) {
                const [hit] = await new Native({ formats: ['qr_code'] }).detect(bitmap);
                if (hit?.rawValue) return hit.rawValue;
            }
        } catch {
            // Detector unavailable on this system: jsQR below
        }
    }
    const { default: jsQR } = await import('jsqr');
    // Small codes in big photos need more pixels: try a quick size, then a larger one
    for (const side of [1024, 2400]) {
        const { data, width, height } = pixelsOf(bitmap, side);
        const hit = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
        if (hit?.data) return hit.data;
        if (Math.max(bitmap.width, bitmap.height) <= side) break;
    }
    return null;
}
