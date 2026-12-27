const KEPT_SIDE = 480;
const SHOWN_SIDE = 420;
export const PHOTO_LIMIT = 25_000_000;

function canvasOf(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const brush = canvas.getContext('2d');
    if (!brush) throw new Error('This browser can’t draw the photo. Use a newer one.');
    brush.imageSmoothingQuality = 'high';
    return { canvas, brush };
}

export async function keptPhoto(file: File) {
    if (file.size > PHOTO_LIMIT) throw new Error('Choose a photo smaller than 25 MB');
    const picture = await createImageBitmap(file).catch(() => undefined);
    if (!picture) throw new Error('This photo can’t be opened. Choose a JPG, PNG or WebP');
    const scale = Math.min(1, KEPT_SIDE / Math.min(picture.width, picture.height));
    const { canvas, brush } = canvasOf(picture.width * scale, picture.height * scale);
    brush.fillStyle = '#ffffff';
    brush.fillRect(0, 0, canvas.width, canvas.height);
    brush.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    return canvas.toDataURL('image/jpeg', 0.85);
}

export type Crop = { zoom: number; x: number; y: number };

export const cropOf = (width: number, height: number, { zoom, x, y }: Crop) => {
    const side = Math.min(width, height) / (Math.max(100, zoom) / 100);
    return {
        side,
        x: ((width - side) * Math.min(100, Math.max(0, x))) / 100,
        y: ((height - side) * Math.min(100, Math.max(0, y))) / 100,
    };
};

export async function roundPhoto(source: string, crop: Crop) {
    const picture = new Image();
    picture.src = source;
    await picture.decode();
    const cut = cropOf(picture.naturalWidth, picture.naturalHeight, crop);
    const { canvas, brush } = canvasOf(SHOWN_SIDE, SHOWN_SIDE);
    brush.beginPath();
    brush.arc(SHOWN_SIDE / 2, SHOWN_SIDE / 2, SHOWN_SIDE / 2, 0, Math.PI * 2);
    brush.clip();
    brush.drawImage(picture, cut.x, cut.y, cut.side, cut.side, 0, 0, SHOWN_SIDE, SHOWN_SIDE);
    return canvas.toDataURL('image/png');
}

console.assert(
    JSON.stringify(cropOf(400, 600, { zoom: 200, x: 50, y: 0 })) === '{"side":200,"x":100,"y":0}',
    'zooming keeps the photo in its circle',
);
