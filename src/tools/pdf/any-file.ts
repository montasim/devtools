import { markdownPage, plainTextHtml, renderMarkdown } from '@/lib/markdown';
import { imagePages } from '@/lib/pdf-image-pages';
import { ToolError, type RunContext } from '@/tools/define';
import { reading, type Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { eachFile } from '@/tools/pdf/batch';
import { openEditable } from '@/tools/pdf/io';
import { copyPages, type PdfEngine } from '@/tools/pdf/pages';
import { pageImages } from '@/tools/pdf/raster';
import { isPdf, pdfMade, stemOf, type PdfResult } from '@/tools/pdf/report';

const PICTURE = /\.(?:jpe?g|png|webp|gif|bmp|avif|svg|hei[cf]|tiff?|ico)$/i;
const OLD: Record<string, string> = { doc: 'Word', ppt: 'PowerPoint' };

type Convert = (file: File, o: Options, context: RunContext) => Promise<PdfResult>;

const office = () => import('@/tools/pdf/office');

const fromHtml = async (html: string, file: File, context: RunContext) =>
    (await office()).htmlToPdf(
        [new File([html], file.name, { type: 'text/html' })],
        reading({}),
        context,
    );

const picture: Convert = async (file, _o, context) => {
    const type = file.type.startsWith('image/')
        ? file.type
        : `image/${file.name.split('.').at(-1)?.toLowerCase() ?? 'png'}`;
    context.signal.throwIfAborted();
    const [made] = await imagePages(
        [new File([file], file.name, { type })],
        [new File([file], file.name, { type })],
    );
    if (!isPdf(made))
        throw new ToolError('This picture can’t be opened', `${file.name} may be damaged.`);
    return {
        files: [pdfMade(new Uint8Array(await made.arrayBuffer()), stemOf(file.name), 1)],
        status: ['Ready to download', count(1, 'page')],
        tone: 'success',
        sections: [],
    };
};

const same: Convert = async (file) => {
    const doc = await openEditable(file);
    return {
        files: [
            {
                name: file.name,
                blob: new Blob([file], { type: 'application/pdf' }),
                pages: doc.getPageCount(),
            },
        ],
        status: ['It was a PDF already', count(doc.getPageCount(), 'page')],
        tone: 'success',
        sections: [],
    };
};

const KINDS: [RegExp, Convert][] = [
    [/\.pdf$/i, same],
    [PICTURE, picture],
    [/\.docx$/i, async (file, o, context) => (await office()).wordToPdf([file], o, context)],
    [
        /\.(?:xlsx|xlsm|xlsb|xls|ods|csv|tsv)$/i,
        async (file, o, context) => (await office()).sheetToPdf([file], o, context),
    ],
    [/\.pptx$/i, async (file, o, context) => (await office()).slidesToPdf([file], o, context)],
    [
        /\.epub$/i,
        async (file, _o, context) =>
            (await import('@/tools/pdf/epub')).epubToPdf([file], reading({ paper: 'A4' }), context),
    ],
    [/\.html?$/i, async (file, _o, context) => fromHtml(await file.text(), file, context)],
    [
        /\.(?:md|markdown)$/i,
        async (file, _o, context) =>
            fromHtml(
                markdownPage(renderMarkdown(await file.text()), { title: stemOf(file.name) }),
                file,
                context,
            ),
    ],
    [
        /\.rtf$/i,
        async (file, _o, context) => {
            const { rtfHtml } = await import('@/tools/pdf/rtf');
            const source = new TextDecoder('windows-1252').decode(await file.arrayBuffer());
            if (!source.startsWith('{\\rtf'))
                throw new ToolError('This RTF can’t be opened', `${file.name} isn’t an RTF file.`);
            return fromHtml(rtfHtml(source), file, context);
        },
    ],
    [
        /\.(?:txt|log|text)$/i,
        async (file, _o, context) => fromHtml(plainTextHtml(await file.text()), file, context),
    ],
];

export const ANY_FILE =
    '.pdf,.docx,.xlsx,.xlsm,.xlsb,.xls,.ods,.csv,.tsv,.pptx,.epub,.html,.htm,.md,.markdown,.rtf,.txt,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg,.heic,.heif';

export async function anyToPdf(file: File, o: Options, context: RunContext) {
    const convert = KINDS.find(([pattern]) => pattern.test(file.name))?.[1];
    if (convert) return convert(file, o, context);
    const ending = file.name.split('.').at(-1)?.toLowerCase() ?? '';
    const app = OLD[ending];
    throw new ToolError(
        `${file.name} can’t be turned into a PDF`,
        app
            ? `This is the format ${app} used before 2007. Open it in ${app}, save it as .${ending}x and add the new copy.`
            : 'Use a PDF, Word, Excel, PowerPoint, EPUB, HTML, Markdown, RTF, text or image file.',
    );
}

const single: PdfEngine = async ([file], o, context) => {
    if (!file) throw new ToolError('Add a file', 'Choose the files to turn into PDFs.');
    return anyToPdf(file, o, context);
};

export const fileToPdf: PdfEngine = async (files, o, context) => {
    const made = await eachFile(single)(files, o, context);
    if (o.s('together') !== 'One PDF' || made.files.length < 2) return made;
    const docs = [];
    for (const { name, blob } of made.files) docs.push(await openEditable(new File([blob], name)));
    const joined = await copyPages(
        docs,
        docs.flatMap((doc, file) => doc.getPageIndices().map((page) => ({ file, page }))),
    );
    const pages = joined.getPageCount();
    return {
        ...made,
        files: [pdfMade(await joined.save(), 'files', pages)],
        status: [`${count(docs.length, 'file')} in one PDF`, count(pages, 'page')],
    };
};

const ENGINES: Record<string, string> = {
    JPEG: 'pdf-to-jpg',
    PNG: 'pdf-to-png',
    WebP: 'pdf-to-webp',
};

const pictures: PdfEngine = async (files, o, context) => {
    const { files: made } = await single(files, o, context);
    return pageImages(ENGINES[o.s('format')] ?? 'pdf-to-jpg')(
        made.map(({ name, blob }) => new File([blob], name, { type: 'application/pdf' })),
        o,
        context,
    );
};

export const fileToImages = eachFile(pictures);
