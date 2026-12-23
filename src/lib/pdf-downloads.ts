import { downloadBlob, downloadText } from '@/lib/download';
import type { FilesDownload } from '@/lib/files-downloads';
import { buildZip } from '@/lib/zip';
import { idleContext } from '@/tools/define';
import { reading } from '@/tools/images/options';
import { isPdf, tableCsv, tableJson, type PdfMade, type PdfResult } from '@/tools/pdf/report';

const KINDS: Record<string, string> = {
    pdf: 'PDF (.pdf)',
    jpg: 'JPEG (.jpg)',
    png: 'PNG (.png)',
    webp: 'WebP (.webp)',
    docx: 'Word (.docx)',
    xlsx: 'Excel (.xlsx)',
    pptx: 'PowerPoint (.pptx)',
    epub: 'EPUB (.epub)',
};

const labelOf = (name: string) => KINDS[name.split('.').at(-1)?.toLowerCase() ?? ''] ?? name;

export const pdfFiles = (result: PdfResult) =>
    [
        ...result.files,
        ...(!result.files.length && result.words
            ? [
                  {
                      name: result.words.name,
                      blob: new Blob([result.words.content], { type: result.words.type }),
                  },
              ]
            : []),
    ].map(({ name, blob }) => new File([blob], name, { type: blob.type }));

async function saveZip(name: string, files: PdfMade[]) {
    const { blob } = await buildZip(
        files.map((file) => ({ path: file.name, data: file.blob })),
        false,
    );
    downloadBlob(`${name}.zip`, blob);
}

async function savePages(file: PdfMade, dpi: number) {
    const { pageImages } = await import('@/tools/pdf/raster');
    const source = new File([file.blob], file.name, { type: 'application/pdf' });
    const made = await pageImages('pdf-to-png')(
        [source],
        reading({ range: '', dpi, quality: 90 }),
        idleContext(),
    );
    const [first] = made.files;
    if (made.files.length > 1) await saveZip(file.name.replace(/\.pdf$/i, ''), made.files);
    else if (first) downloadBlob(first.name, first.blob);
}

export function pdfDownloads(id: string, result: PdfResult, dpi = 150): FilesDownload[] {
    const { files, table, words } = result;
    const [first] = files;
    const base = result.base ?? first?.name.replace(/\.[^.]+$/, '') ?? id;
    const made: FilesDownload[] =
        files.length > 1
            ? [
                  { label: 'Everything (.zip)', run: () => saveZip(base, files) },
                  ...(files.length <= 20
                      ? files.map((file) => ({
                            label: file.name,
                            run: () => downloadBlob(file.name, file.blob),
                        }))
                      : []),
              ]
            : first
              ? [{ label: labelOf(first.name), run: () => downloadBlob(first.name, first.blob) }]
              : [];
    const report: FilesDownload[] = table
        ? [
              {
                  label: 'Table (.csv)',
                  run: () => downloadText(`${base}.csv`, tableCsv(table), 'text/csv'),
              },
              {
                  label: 'Data (.json)',
                  run: () => downloadText(`${base}.json`, tableJson(table), 'application/json'),
              },
          ]
        : [];
    const text: FilesDownload[] = words?.content
        ? [
              {
                  label: words.label,
                  run: () => downloadText(words.name, words.content, words.type),
              },
          ]
        : [];
    const pages: FilesDownload[] =
        id === 'reorder-pdf-pages' && first && isPdf(first.blob)
            ? [{ label: 'Pages as PNG images', run: () => savePages(first, dpi) }]
            : [];
    return [...made, ...text, ...report, ...pages];
}

console.assert(
    pdfDownloads('split-pdf', {
        files: ['a.pdf', 'b.pdf'].map((name) => ({ name, blob: new Blob() })),
        status: ['', ''],
        sections: [],
    })[0]?.label === 'Everything (.zip)',
    'several PDFs come as one ZIP',
);
