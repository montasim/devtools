import QRCode from 'qrcode';

import { downloadBlob } from '@/lib/download';

export function qrFileName(href: string) {
    const name = href
        .replace(/^https?:\/\//, '')
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '');
    return `qr-${name || 'link'}.png`;
}

console.assert(
    qrFileName('https://devtoolsn.vercel.app/k3Lm9') === 'qr-devtoolsn-vercel-app-k3Lm9.png',
    'the QR file is named after the link',
);

export async function downloadQr(href: string) {
    const url = await QRCode.toDataURL(href, { width: 512, margin: 2 });
    downloadBlob(qrFileName(href), await (await fetch(url)).blob());
}

export function qrShape(href: string) {
    const { size, data } = QRCode.create(href, { errorCorrectionLevel: 'M' }).modules;
    const path = Array.from(data, (dark, at) =>
        dark ? `M${at % size} ${Math.floor(at / size)}h1v1h-1z` : '',
    ).join('');
    return { size, path };
}

console.assert(
    qrShape('https://devtoolsn.vercel.app/k3Lm9').path.startsWith('M0 0h1v1h-1z'),
    'a QR code starts with its corner square',
);
