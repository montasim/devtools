import { rgbHex } from '@/tools/images/pixels';

export async function pixelAt(image: Blob, x: number, y: number) {
    const bitmap = await createImageBitmap(image);
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const pen = canvas.getContext('2d');
        if (!pen) return undefined;
        pen.drawImage(bitmap, -Math.floor(x * bitmap.width), -Math.floor(y * bitmap.height));
        const [r = 0, g = 0, b = 0, alpha = 0] = pen.getImageData(0, 0, 1, 1).data;
        return alpha ? rgbHex([r, g, b]) : undefined;
    } finally {
        bitmap.close();
    }
}
