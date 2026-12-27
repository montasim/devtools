import type { Sheet } from '@/lib/resume/build';
import { drawResume, FRAME_HTML } from '@/lib/resume/layout';
import { idleContext } from '@/tools/define';
import { domPdf } from '@/tools/pdf/dom-pdf';
import { inFrame, loadedImages } from '@/tools/pdf/office';

export const resumePdf = (sheet: Sheet) =>
    inFrame(FRAME_HTML, sheet.size.width, async (doc) => {
        const drawn = await drawResume(doc, sheet);
        if (!drawn) throw new Error('The resume can’t be laid out. Reload the page and try again.');
        const { pages, faces } = drawn;
        await loadedImages(doc);
        const made = await domPdf(
            pages.map((root) => ({ root, height: sheet.size.height })),
            idleContext(),
            sheet.name,
            {
                fontFor: (family, bold, italic) =>
                    faces.find(
                        (face) =>
                            family.replaceAll('"', '').startsWith(face.family) &&
                            face.style === (bold ? 'bold' : italic ? 'italic' : 'normal'),
                    )?.bytes,
            },
        );
        return made.bytes;
    });
