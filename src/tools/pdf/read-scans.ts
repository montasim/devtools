import type { PdfDocument } from '@/lib/pdf-view';
import { byteLabel, wordsOf } from '@/lib/text-counts';
import { count } from '@/tools/images/report';
import { openReader } from '@/tools/images/text-reader';
import { addInvisible, invisibleFont } from '@/tools/pdf/invisible-text';
import { pageIndices } from '@/tools/pdf/layout';
import type { Run } from '@/tools/pdf/page-layout';
import { scanPage } from '@/tools/pdf/page-reader';
import { readLanguages } from '@/tools/pdf/read-options';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { readPdf } from '@/tools/pdf/raster';
import { pdfMade, stemOf } from '@/tools/pdf/report';

async function hasWords(doc: PdfDocument, number: number) {
    const { items } = await (await doc.getPage(number)).getTextContent();
    return items.some((item) => 'str' in item && item.str.trim());
}

export const searchableScan: PdfEngine = async (files, o, context) => {
    const { file, doc: view } = await readPdf(files);
    const picked = pageIndices(o.s('range'), view.numPages);
    const every = o.s('pages') === 'All pages';
    const wanted: number[] = [];
    for (const index of picked) if (every || !(await hasWords(view, index + 1))) wanted.push(index);
    const total = view.numPages;
    if (!wanted.length)
        return {
            files: [
                {
                    name: `${stemOf(file.name)}-searchable.pdf`,
                    blob: new Blob([file], { type: 'application/pdf' }),
                    pages: total,
                },
            ],
            status: ['Every page has text already', count(total, 'page')],
            tone: 'muted',
            sections: [
                {
                    title: 'Nothing to read',
                    facts: [['To read it again', 'Set Read to All pages']],
                },
            ],
        };
    const reader = await openReader(readLanguages(o.values), context);
    const read = new Map<number, Run[]>();
    try {
        for (const [at, index] of wanted.entries()) {
            context.signal.throwIfAborted();
            context.stage?.(`Reading page ${index + 1}, ${at + 1} of ${wanted.length}`);
            read.set(index, (await scanPage(view, index + 1, reader)).runs);
            context.progress(at + 1, wanted.length);
        }
    } finally {
        reader.close();
    }
    const { doc } = await openFirst(files);
    const font = invisibleFont(doc);
    for (const [index, runs] of read) addInvisible(doc.getPage(index), font, runs);
    const words = [...read.values()].flat().reduce((sum, run) => sum + wordsOf(run.text).length, 0);
    const blank = [...read].filter(([, runs]) => !runs.length).map(([index]) => index + 1);
    const made = pdfMade(await doc.save(), `${stemOf(file.name)}-searchable`, total);
    return {
        files: [made],
        status: [
            words ? `${count(words, 'word')} can be searched` : 'No words were found',
            `${count(total, 'page')}, ${byteLabel(made.blob.size)}`,
        ],
        tone: words && !blank.length ? 'success' : 'warning',
        sections: [
            {
                title: 'Reading',
                facts: [
                    ['Pages read', `${wanted.length} of ${total}`],
                    ['Words', words.toLocaleString('en-US')],
                    ...(blank.length
                        ? [['No words on', `Page ${blank.join(', ')}`] as [string, string]]
                        : []),
                    ['Looks', 'The same: the words lie unseen over the picture'],
                ],
            },
        ],
    };
};
