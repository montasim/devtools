export function sizeText(mb: number) {
    if (mb < 1) return `${Number((mb * 1000).toFixed(1))} KB`;
    if (mb >= 1000) return `${Number((mb / 1000).toFixed(2))} GB`;
    return `${Number(mb.toFixed(1))} MB`;
}

console.assert(
    sizeText(0.0008) === '0.8 KB' && sizeText(12.34) === '12.3 MB' && sizeText(2500) === '2.5 GB',
    'sizes read in KB, MB or GB',
);
