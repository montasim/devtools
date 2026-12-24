import { PDFArray, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';

import { byteLabel } from '@/lib/text-counts';
import type { RunContext } from '@/tools/define';
import { changeText, count } from '@/tools/images/report';
import { openBytes, qpdf } from '@/tools/pdf/io';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { stemOf } from '@/tools/pdf/report';

const lossless = async (bytes: Uint8Array) =>
    (
        await (
            await qpdf()
        ).optimize(bytes, {
            objectStreams: 'generate',
            compressStreams: true,
            recompressFlate: true,
            removeUnreferenced: true,
        })
    ).bytes;

const A4_LONG_INCHES = 11.7;

async function smallerImages(file: File, dpi: number, quality: number, context: RunContext) {
    const { doc } = await openFirst([file]);
    const most = Math.round(dpi * A4_LONG_INCHES);
    const name = (text: string) => PDFName.of(text);
    let changed = 0;
    let images = 0;
    const objects = doc.context.enumerateIndirectObjects();
    for (const [at, [ref, object]] of objects.entries()) {
        context.signal.throwIfAborted();
        if (!(object instanceof PDFRawStream)) continue;
        const { dict } = object;
        if (dict.get(name('Subtype')) !== name('Image')) continue;
        images += 1;
        const filter = dict.get(name('Filter'));
        const only = filter instanceof PDFArray && filter.size() === 1 ? filter.get(0) : filter;
        const space = dict.lookup(name('ColorSpace'));
        const plain =
            space === name('DeviceRGB') ||
            space === name('DeviceGray') ||
            (space instanceof PDFArray &&
                ['ICCBased', 'CalRGB', 'CalGray'].some((kind) => space.get(0) === name(kind)));
        if (only !== name('DCTDecode') || !plain || dict.has(name('Decode'))) continue;
        const before = object.getContents();
        const bitmap = await createImageBitmap(
            new Blob([Uint8Array.from(before)], { type: 'image/jpeg' }),
        ).catch(() => undefined);
        if (!bitmap) continue;
        const scale = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = new OffscreenCanvas(width, height);
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        const after = new Uint8Array(await blob.arrayBuffer());
        if (after.length >= before.length * 0.95) continue;
        const next = dict.clone(doc.context);
        next.set(name('Width'), PDFNumber.of(width));
        next.set(name('Height'), PDFNumber.of(height));
        next.set(name('ColorSpace'), name('DeviceRGB'));
        next.set(name('BitsPerComponent'), PDFNumber.of(8));
        next.set(name('Filter'), name('DCTDecode'));
        next.delete(name('DecodeParms'));
        next.set(name('Length'), PDFNumber.of(after.length));
        doc.context.assign(ref, PDFRawStream.of(next, after));
        changed += 1;
        context.progress(at + 1, objects.length);
    }
    return { bytes: await lossless(await doc.save()), changed, images };
}

const LADDER: [number, number][] = [
    [150, 0.75],
    [120, 0.65],
    [96, 0.55],
    [72, 0.45],
    [60, 0.35],
];

export const compressPdf: PdfEngine = async (files, o, context) => {
    const { file, doc } = await openFirst(files);
    const pages = doc.getPageCount();
    const { bytes: open } = await openBytes(file);
    const result = (bytes: Uint8Array, how: string, tone: 'success' | 'warning' = 'success') => {
        const smaller = bytes.length < file.size;
        const blob = smaller
            ? new Blob([Uint8Array.from(bytes)], { type: 'application/pdf' })
            : file;
        return {
            files: [{ name: `${stemOf(file.name)}-compressed.pdf`, blob, pages }],
            status: [
                smaller ? changeText(file.size, bytes.length) : 'Already as small as it gets',
                how,
            ] as [string, string],
            tone: smaller ? tone : ('warning' as const),
            sections: [
                {
                    title: 'Size',
                    facts: [
                        ['Before', byteLabel(file.size)],
                        ['After', byteLabel(blob.size)],
                    ] as [string, string][],
                },
            ],
        };
    };
    const base = await lossless(open);
    if (o.s('mode') === 'Lossless') return result(base, 'Nothing looks different');
    if (o.s('mode') === 'Smaller images') {
        const made = await smallerImages(file, o.n('dpi'), o.n('quality') / 100, context);
        const best = made.bytes.length < base.length ? made.bytes : base;
        return result(
            best,
            made.images
                ? `${made.changed} of ${count(made.images, 'image')} made smaller`
                : 'It has no images to make smaller',
        );
    }
    const target = Number.parseFloat(o.s('target')) * 1024 * 1024;
    if (file.size <= target) return result(open, `It is under ${o.s('target')} already`);
    if (base.length <= target) return result(base, 'It fits without changing the images');
    let smallest = base;
    for (const [dpi, quality] of LADDER) {
        const { bytes } = await smallerImages(file, dpi, quality, context);
        if (bytes.length < smallest.length) smallest = bytes;
        if (bytes.length <= target) return result(bytes, `Images at ${dpi} DPI`);
    }
    return result(smallest, `It can’t reach ${o.s('target')}: this is the smallest`, 'warning');
};
