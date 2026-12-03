import {
    BrowserIcon,
    CodeIcon,
    Doc01Icon,
    File01Icon,
    Image01Icon,
    ImageCompositionIcon,
    Note01Icon,
    Pdf01Icon,
} from '@hugeicons/core-free-icons';

import { codePage, imagePage } from '@/features/json/download/documents';
import type { DownloadFormat } from '@/features/json/download/formats';
import { codeSvg, svgToPng } from '@/features/json/download/images';
import { wordDocument } from '@/features/json/download/office';
import { fileBase } from '@/lib/download';

const FENCE = '```';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Longer texts get no picture: an image of thousands of lines is neither readable nor small. */
const IMAGE_LINES = 500;

/**
 * The same formats as the other tools' Download menu, for a text result: the file itself (the
 * default), JSON when there is a structured form, then documents and images of the text.
 */
export function textFormats({
    text,
    file,
    title,
    mime = 'text/plain;charset=utf-8',
    label = 'Text file',
    json,
    lines,
}: {
    /** The text, or a function that makes it when a download is picked (long lists). */
    text: string | (() => string);
    file: string;
    title: string;
    mime?: string;
    label?: string;
    /** The same content as JSON (built only when picked). */
    json?: () => string;
    /** How many lines a lazy text has (images are offered for short ones only). */
    lines?: number;
}): DownloadFormat[] {
    const get = typeof text === 'function' ? text : () => text;
    const base = fileBase(file);
    const page = () => codePage(get(), 'text', title, file);
    const formats: DownloadFormat[] = [
        {
            id: 'main',
            group: 'Data',
            label,
            hint: 'The result as shown',
            icon: File01Icon,
            file,
            isDefault: true,
            build: async () => ({ data: get(), mime }),
        },
    ];
    if (json)
        formats.push({
            id: 'json',
            group: 'Data',
            label: 'JSON',
            hint: 'Every value with its name, for scripts and tools',
            icon: CodeIcon,
            file: `${base}.json`,
            build: async () => ({ data: json(), mime: 'application/json' }),
        });
    formats.push(
        {
            id: 'md',
            group: 'Documents',
            label: 'Markdown',
            hint: 'In a code block, for READMEs, tickets and PRs',
            icon: Note01Icon,
            file: `${base}.md`,
            build: async () => ({ data: `${FENCE}\n${get()}\n${FENCE}\n`, mime: 'text/markdown' }),
        },
        {
            id: 'html',
            group: 'Documents',
            label: 'HTML page',
            hint: 'The result as a standalone page',
            icon: BrowserIcon,
            file: `${base}.html`,
            build: async () => ({ data: page(), mime: 'text/html' }),
        },
        {
            id: 'pdf',
            group: 'Documents',
            label: 'PDF',
            hint: 'Prints the result — choose “Save as PDF”',
            icon: Pdf01Icon,
            file: `${base}.pdf`,
            print: page,
        },
        {
            id: 'docx',
            group: 'Documents',
            label: 'Word document',
            hint: 'The result in a .docx',
            icon: Doc01Icon,
            file: `${base}.docx`,
            build: async () => ({
                data: await wordDocument({
                    title,
                    meta: `${file} · made with DevTools`,
                    code: { text: get(), language: 'text' },
                }),
                mime: DOCX,
            }),
        },
    );
    if ((lines ?? get().split('\n').length) <= IMAGE_LINES)
        formats.push(
            {
                id: 'png',
                group: 'Images',
                label: 'PNG image',
                hint: 'A picture of the result, for slides and tickets',
                icon: Image01Icon,
                file: `${base}.png`,
                build: async () => ({
                    data: await svgToPng(codeSvg(get(), 'text', file)),
                    mime: 'image/png',
                }),
            },
            {
                id: 'svg',
                group: 'Images',
                label: 'SVG image',
                hint: 'Sharp at any size, editable in design tools',
                icon: ImageCompositionIcon,
                file: `${base}.svg`,
                build: async () => ({ data: codeSvg(get(), 'text', file), mime: 'image/svg+xml' }),
            },
        );
    return formats;
}

/**
 * The Download menu for a picture (QR codes, SVGs): the image itself, the other image format, and
 * a page with it on (HTML, PDF).
 */
export function imageFormats({
    svg,
    png,
    base,
    title,
    first = 'png',
}: {
    /** The SVG markup. */
    svg: string;
    /** Draw the PNG (defaults to the SVG at twice its size). */
    png?: () => Promise<Blob>;
    /** The file name without its extension. */
    base: string;
    title: string;
    /** Which image is the main download. */
    first?: 'png' | 'svg';
}): DownloadFormat[] {
    const page = () => imagePage(svg, title, `${base}.${first}`);
    const images: DownloadFormat[] = [
        {
            id: 'png',
            group: 'Images',
            label: 'PNG image',
            hint: 'For slides, docs and anywhere that takes a picture',
            icon: Image01Icon,
            file: `${base}.png`,
            build: async () => ({
                data: await (png ?? (() => svgToPng(svg)))(),
                mime: 'image/png',
            }),
        },
        {
            id: 'svg',
            group: 'Images',
            label: 'SVG image',
            hint: 'Sharp at any size, editable in design tools',
            icon: ImageCompositionIcon,
            file: `${base}.svg`,
            build: async () => ({ data: svg, mime: 'image/svg+xml' }),
        },
    ];
    if (first === 'svg') images.reverse();
    images[0].isDefault = true;
    return [
        ...images,
        {
            id: 'html',
            group: 'Documents',
            label: 'HTML page',
            hint: 'The image on a standalone page',
            icon: BrowserIcon,
            file: `${base}.html`,
            build: async () => ({ data: page(), mime: 'text/html' }),
        },
        {
            id: 'pdf',
            group: 'Documents',
            label: 'PDF',
            hint: 'Prints the image — choose “Save as PDF”',
            icon: Pdf01Icon,
            file: `${base}.pdf`,
            print: page,
        },
    ];
}
