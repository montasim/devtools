import { escapeHtml } from '@/lib/markdown';
import { buildZip } from '@/lib/zip';
import { ToolError } from '@/tools/define';
import { count } from '@/tools/images/report';
import { docHtml } from '@/tools/pdf/doc-blocks';
import { domPdf } from '@/tools/pdf/dom-pdf';
import { paperSize } from '@/tools/pdf/layout';
import {
    every,
    finished,
    inFrame,
    loadedImages,
    needed,
    openPackage,
    page,
    partPath,
    prop,
    TO_PIXELS,
} from '@/tools/pdf/office';
import { bodyOf, pageBlocks, type Block } from '@/tools/pdf/page-layout';
import { needWords, readPages, shotKey, unreadNote } from '@/tools/pdf/page-reader';
import type { PdfEngine } from '@/tools/pdf/pages';
import { stemOf } from '@/tools/pdf/report';
import { XML_UNSAFE } from '@/tools/pdf/xml-text';

export const EPUB_TYPE = 'application/epub+zip';
const MOST_CHAPTERS = 1000;
const MARGIN = 54;

type Book = Awaited<ReturnType<typeof openPackage>>;

const plainPath = (path: string) => decodeURIComponent(path.split('#')[0] ?? '');

const broken = () =>
    new ToolError(
        'This EPUB can’t be opened',
        'It may be damaged or protected by its shop. Only books without copy protection can be read.',
    );

async function chapterNames(book: Book, opf: string, items: Map<string, Element>) {
    const names = new Map<string, string>();
    const listed = [...items.values()];
    const nav = listed.find((item) => prop(item, 'properties').split(/\s+/).includes('nav'));
    const ncx = listed.find((item) => prop(item, 'media-type') === 'application/x-dtbncx+xml');
    const add = (from: string, target: string, name: string) => {
        const path = plainPath(partPath(from, target));
        if (name.trim() && !names.has(path)) names.set(path, name.replace(/\s+/g, ' ').trim());
    };
    if (nav) {
        const path = plainPath(partPath(opf, prop(nav, 'href')));
        const doc = await book.xml(path);
        for (const link of doc ? every(doc, 'a') : [])
            add(path, prop(link, 'href'), link.textContent);
    }
    if (!names.size && ncx) {
        const path = plainPath(partPath(opf, prop(ncx, 'href')));
        const doc = await book.xml(path);
        for (const spot of doc ? every(doc, 'navPoint') : [])
            add(
                path,
                prop(every(spot, 'content')[0], 'src'),
                every(spot, 'text')[0]?.textContent ?? '',
            );
    }
    return names;
}

const cleanCss = (css: string) =>
    css
        .replace(/@import[^;]+;/gi, '')
        .replace(/@font-face\s*\{[^}]*\}/gi, '')
        .replace(/url\([^)]*\)/gi, 'none')
        .replace(/<\/?style/gi, '');

async function chapterHtml(book: Book, path: string, styles: Set<string>) {
    const bytes = await book.read(path);
    if (!bytes) return undefined;
    const source = new TextDecoder().decode(bytes);
    const strict = new DOMParser().parseFromString(source, 'application/xhtml+xml');
    const doc = strict.querySelector('parsererror')
        ? new DOMParser().parseFromString(source, 'text/html')
        : strict;
    const body = every(doc, 'body')[0];
    if (!body) return undefined;
    for (const link of every(doc, 'link')) {
        if (!/stylesheet/i.test(prop(link, 'rel'))) continue;
        const css = await book.read(plainPath(partPath(path, prop(link, 'href'))));
        if (css) styles.add(cleanCss(new TextDecoder().decode(css)));
    }
    for (const style of every(doc, 'style')) styles.add(cleanCss(style.textContent));
    for (const name of ['script', 'iframe', 'object', 'embed', 'audio', 'video'])
        for (const node of every(body, name)) node.remove();
    for (const image of [...every(body, 'img'), ...every(body, 'image')]) {
        const key = image.localName === 'img' ? 'src' : 'href';
        const target = prop(image, key);
        const data =
            target && !/^data:/.test(target)
                ? await book.picture(plainPath(partPath(path, target)))
                : target;
        if (!data) image.remove();
        else if (key === 'src') image.setAttribute('src', data);
        else {
            image.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
            image.setAttribute('href', data);
        }
    }
    for (const node of every(body, '*'))
        for (const { name } of [...node.attributes])
            if (/^on/i.test(name)) node.removeAttribute(name);
    const heading = ['h1', 'h2', 'h3'].map((name) => every(body, name)[0]).find(Boolean);
    const inner = [...body.childNodes]
        .map((node) => new XMLSerializer().serializeToString(node))
        .join('');
    return { inner, heading: heading?.textContent.replace(/\s+/g, ' ').trim() ?? '' };
}

const SIZES: Record<string, number> = { Small: 13, Medium: 15, Large: 18 };

export const epubToPdf: PdfEngine = async (files, o, context) => {
    const file = needed(files, /\.epub$/i, 'an EPUB book', 'Choose an .epub file.');
    const book = await openPackage(file, context);
    const container = await book.xml('META-INF/container.xml');
    const opf = prop(container ? every(container, 'rootfile')[0] : undefined, 'full-path');
    const doc = opf ? await book.xml(opf) : undefined;
    if (!doc || (await book.read('META-INF/rights.xml'))) throw broken();
    const items = new Map(every(doc, 'item').map((item) => [prop(item, 'id'), item]));
    const names = await chapterNames(book, opf, items);
    const styles = new Set<string>();
    const chapters: { html: string; title: string }[] = [];
    const spine = every(doc, 'itemref')
        .filter((one) => prop(one, 'linear') !== 'no')
        .slice(0, MOST_CHAPTERS);
    for (const entry of spine) {
        context.signal.throwIfAborted();
        const item = items.get(prop(entry, 'idref'));
        const path = plainPath(partPath(opf, prop(item, 'href')));
        const made = item ? await chapterHtml(book, path, styles) : undefined;
        if (made?.inner.trim())
            chapters.push({
                html: `<section>${made.inner}</section>`,
                title: names.get(path) ?? made.heading,
            });
    }
    if (!chapters.length) throw broken();
    const [width, height] = paperSize(o.s('paper') || 'A5', false).map((side) => side * TO_PIXELS);
    const size = SIZES[o.s('textSize')] ?? SIZES.Medium;
    const css = `${[...styles].join('\n')}
html{background:#fff}
body{margin:0!important;padding:0!important;width:${width}px;font-size:${size}px;font-family:Georgia,"Times New Roman",serif}
section{width:${width}px;padding:${MARGIN}px!important;box-sizing:border-box}
section img,section svg{max-width:100%;max-height:${height - 2 * MARGIN - 8}px;height:auto}
section svg{width:100%}
pre{overflow-wrap:anywhere}`;
    return inFrame(page(chapters.map((one) => one.html).join(''), css), width, async (view) => {
        await loadedImages(view);
        const title = every(doc, 'title')[0]?.textContent.trim() || stemOf(file.name);
        const roots = [...view.body.children].filter(
            (node): node is HTMLElement => node.localName === 'section',
        );
        const made = await domPdf(
            roots.map((root, index) => ({ root, height, title: chapters[index]?.title })),
            context,
            title,
        );
        const result = finished(file, made, count(chapters.length, 'part'));
        const named = chapters.filter((one) => one.title).length;
        return {
            ...result,
            sections: [
                {
                    title: 'Book',
                    facts: [
                        ['Title', title],
                        ['Chapters', `${count(named, 'bookmark')}`],
                    ],
                },
                ...result.sections,
            ],
        };
    });
};

type Chapter = { title: string; blocks: { block: Block; page: number }[] };

const PAGES_A_PART = 10;

export function chaptersOf(pages: Block[][], title: string): Chapter[] {
    const all = pages.flatMap((blocks, index) => blocks.map((block) => ({ block, page: index })));
    const tops = all.filter(({ block }) => block.kind === 'h1').length;
    const level = tops > 1 || !all.some(({ block }) => block.kind === 'h2') ? ['h1'] : ['h1', 'h2'];
    const split = all.some(({ block }) => level.includes(block.kind));
    const chapters: Chapter[] = [];
    let after = false;
    for (const one of all) {
        const heads = split
            ? level.includes(one.block.kind) && !after
            : Math.floor(one.page / PAGES_A_PART) >= chapters.length && one.page > 0;
        const last = chapters.at(-1);
        if (!last || heads)
            chapters.push({
                title: split
                    ? level.includes(one.block.kind)
                        ? one.block.text
                        : title
                    : pages.length > PAGES_A_PART
                      ? `Part ${chapters.length + 1}`
                      : title,
                blocks: [one],
            });
        else last.blocks.push(one);
        after = level.includes(one.block.kind);
    }
    return chapters;
}

const xhtml = (title: string, body: string, language: string, head = '') =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${language}" xml:lang="${language}"><head><title>${escapeHtml(title)}</title>${head}</head><body>\n${body}\n</body></html>`;

const BOOK_CSS =
    'body{line-height:1.5}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #999;padding:.3em .5em;text-align:left}';

const legal = (text: string) =>
    text.replace(/[\ud800-\udbff][\udc00-\udfff]|[\s\S]/g, (one) =>
        one.length > 1 ? one : one.replace(XML_UNSAFE, ''),
    );

export const pdfToEpub: PdfEngine = async (files, o, context) => {
    const { file, doc, pages, unread } = await readPages(files, o, context, { shots: true });
    if (!pages.some((one) => one.shots.size)) needWords(pages, unread);
    const { info } = await doc.getMetadata();
    const about = info as { Title?: string; Author?: string; Language?: string };
    const title = legal(about.Title?.trim() || stemOf(file.name));
    const author = legal(about.Author?.trim() ?? '');
    const language = /^[a-z]{2,3}(?:-[a-z\d]+)*$/i.test(about.Language ?? '')
        ? (about.Language ?? 'en')
        : 'en';
    const body = bodyOf(pages.map((one) => one.zones));
    const chapters = chaptersOf(
        pages.map((one) => pageBlocks(one.zones, body)),
        title,
    );
    const pictures: { path: string; blob: Blob }[] = [];
    const parts = chapters.map((chapter) => {
        const html = docHtml(
            chapter.blocks.map(({ block }) => block),
            (block) => {
                const at = chapter.blocks.find((one) => one.block === block)?.page ?? 0;
                const blob = pages[at]?.shots.get(shotKey(block.box));
                if (!blob) return undefined;
                const type = blob.type === 'image/png' ? 'png' : 'jpg';
                const path = `images/picture-${pictures.length + 1}.${type}`;
                pictures.push({ path, blob });
                return path;
            },
        );
        return legal(html);
    });
    const names = chapters.map((_, index) => `chapter-${index + 1}.xhtml`);
    const id = `urn:uuid:${crypto.randomUUID()}`;
    const link = '<link rel="stylesheet" type="text/css" href="style.css"/>';
    const safe = (text: string) => escapeHtml(legal(text)).slice(0, 2000);
    const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="${language}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${id}</dc:identifier><dc:title>${escapeHtml(title)}</dc:title>${author ? `<dc:creator>${escapeHtml(author)}</dc:creator>` : ''}<dc:language>${language}</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/>${names.map((name, index) => `<item id="c${index + 1}" href="${name}" media-type="application/xhtml+xml"/>`).join('')}${pictures.map(({ path, blob }, index) => `<item id="p${index + 1}" href="${path}" media-type="${blob.type}"/>`).join('')}</manifest><spine toc="ncx">${names.map((_, index) => `<itemref idref="c${index + 1}"/>`).join('')}</spine></package>`;
    const nav = xhtml(
        title,
        `<nav epub:type="toc"><h1>Contents</h1><ol>${chapters.map((one, index) => `<li><a href="${names[index]}">${safe(one.title)}</a></li>`).join('')}</ol></nav>`,
        language,
    );
    const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${escapeHtml(title)}</text></docTitle><navMap>${chapters.map((one, index) => `<navPoint id="n${index + 1}" playOrder="${index + 1}"><navLabel><text>${safe(one.title)}</text></navLabel><content src="${names[index]}"/></navPoint>`).join('')}</navMap></ncx>`;
    const text = (path: string, data: string) => ({ path, data: new Blob([data]) });
    const { blob } = await buildZip(
        [
            text('mimetype', EPUB_TYPE),
            text(
                'META-INF/container.xml',
                '<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
            ),
            text('OEBPS/content.opf', opf),
            text('OEBPS/nav.xhtml', nav),
            text('OEBPS/toc.ncx', ncx),
            text('OEBPS/style.css', BOOK_CSS),
            ...parts.map((html, index) =>
                text(
                    `OEBPS/${names[index]}`,
                    xhtml(legal(chapters[index]?.title ?? title), html, language, link),
                ),
            ),
            ...pictures.map((one) => ({ path: `OEBPS/${one.path}`, data: one.blob })),
        ],
        true,
        { signal: context.signal },
    );
    return {
        files: [
            {
                name: `${stemOf(file.name)}.epub`,
                blob: new Blob([blob], { type: EPUB_TYPE }),
            },
        ],
        status: [
            unread
                ? `${count(unread, 'scanned page')} not read`
                : count(chapters.length, 'chapter'),
            count(pages.length, 'page'),
        ],
        tone: unread ? 'warning' : 'success',
        sections: [
            {
                title: 'Book',
                facts: [
                    ['Title', title],
                    ['Chapters', String(chapters.length)],
                    ['Pictures', String(pictures.length)],
                    ...unreadNote(unread),
                    ['Page numbers', 'Left out'],
                ],
            },
        ],
    };
};
