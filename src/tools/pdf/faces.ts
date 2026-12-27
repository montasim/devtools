import type { PdfDocument } from '@/lib/pdf-view';
import { findFaces } from '@/tools/images/page-engines';
import type { FoundArea } from '@/tools/pdf/find';
import { canvasBlob, drawAt } from '@/tools/pdf/raster';

export async function facesOnPage(doc: PdfDocument, number: number): Promise<FoundArea[]> {
    const { canvas } = await drawAt(doc, number, 110);
    const faces = await findFaces(await canvasBlob(canvas, 'image/png'), 'redact-pdf');
    canvas.width = 0;
    return faces.map((area) => ({ ...area, page: number - 1 }));
}
