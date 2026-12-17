export type ZipFile = { name: string; data: Uint8Array };

const TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

export function crc32(data: Uint8Array) {
    let crc = 0xffffffff;
    for (const byte of data) crc = (TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

function header(size: number, fill: (view: DataView) => void) {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
}

export function makeZip(files: ZipFile[]) {
    const parts: Uint8Array[] = [];
    const central: Uint8Array[] = [];
    let offset = 0;
    for (const file of files) {
        const name = new TextEncoder().encode(file.name);
        const crc = crc32(file.data);
        const size = file.data.length;
        const local = header(30, (view) => {
            view.setUint32(0, 0x04034b50, true);
            view.setUint16(4, 20, true);
            view.setUint16(6, 0x0800, true);
            view.setUint32(14, crc, true);
            view.setUint32(18, size, true);
            view.setUint32(22, size, true);
            view.setUint16(26, name.length, true);
        });
        parts.push(local, name, file.data);
        central.push(
            header(46, (view) => {
                view.setUint32(0, 0x02014b50, true);
                view.setUint16(4, 20, true);
                view.setUint16(6, 20, true);
                view.setUint16(8, 0x0800, true);
                view.setUint32(16, crc, true);
                view.setUint32(20, size, true);
                view.setUint32(24, size, true);
                view.setUint16(28, name.length, true);
                view.setUint32(42, offset, true);
            }),
            name,
        );
        offset += local.length + name.length + size;
    }
    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = header(22, (view) => {
        view.setUint32(0, 0x06054b50, true);
        view.setUint16(8, files.length, true);
        view.setUint16(10, files.length, true);
        view.setUint32(12, centralSize, true);
        view.setUint32(16, offset, true);
    });
    return new Blob(
        [...parts, ...central, end].map((part) => part.slice().buffer),
        {
            type: 'application/zip',
        },
    );
}

console.assert(
    crc32(new TextEncoder().encode('123456789')) === 0xcbf43926,
    'zip checksums use CRC-32',
);
