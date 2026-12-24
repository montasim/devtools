import { makeZip } from '@/lib/zip';

const LOOKS = [
    { skin: '#d4935a', top: '#b9b4aa', legs: '#3b3b38' },
    { skin: '#a8714a', top: '#6f8fb3', legs: '#2f3a4a' },
    { skin: '#e2b48c', top: '#c9876a', legs: '#4a4038' },
];

function cutout(look: (typeof LOOKS)[number]): Promise<Uint8Array> {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const pen = canvas.getContext('2d');
    if (!pen) return Promise.reject(new Error('Canvas is not available'));
    pen.fillStyle = look.skin;
    pen.beginPath();
    pen.arc(256, 150, 62, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = look.top;
    pen.fillRect(166, 214, 180, 150);
    pen.fillStyle = look.legs;
    pen.fillRect(176, 364, 160, 118);
    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => {
            if (!blob) return reject(new Error('The image could not be made'));
            void blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)));
        }, 'image/png'),
    );
}

export async function sampleCutoutsZip() {
    const images = await Promise.all(LOOKS.map(cutout));
    return makeZip(images.map((data, index) => ({ name: `cut-out-${index + 1}.png`, data })));
}
