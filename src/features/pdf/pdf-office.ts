import type { DesignValues } from '@/features/design/specs';
import { extractEntry, readZip } from '@/features/files/zip-reader';
import { htmlToMarkdown, sanitizeDocumentHtml } from '@/features/json/engine/markdown-tools';
import { escapeHtml } from '@/features/json/engine/types';

import { textFile, type PdfOutput } from './pdf-workflow-io';
import type { PdfWorkflow } from './pdf-workflows';

const stem = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'document';

const child = (node: Element, name: string) =>
    Array.from(node.children).find((element) => element.localName === name);
const all = (node: Document | Element, name: string) =>
    Array.from(node.getElementsByTagNameNS('*', name));
const prop = (node: Element | undefined, name: string) =>
    Array.from(node?.attributes ?? []).find((attribute) => attribute.localName === name)?.value ??
    '';
const xml = (text: string) => {
    const document = new DOMParser().parseFromString(text, 'application/xml');
    if (document.documentElement.localName === 'parsererror')
        throw new Error('The Office document contains invalid XML.');
    return document;
};
const printPage = (body: string, css = '') =>
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    '<title>DevTools PDF export</title><style>body{font:11pt/1.55 system-ui,sans-serif;margin:0;color:#172033}' +
    'table{width:100%;border-collapse:collapse}td,th{border:1px solid #cbd5e1;padding:5pt}img{max-width:100%}pre{white-space:pre-wrap}' +
    'h1,h2,h3{break-after:avoid}p{margin:0 0 .75em}@page{margin:15mm}' +
    css +
    '</style></head><body>' +
    body +
    '</body></html>';

function partPath(from: string, target: string) {
    const parts = target.startsWith('/') ? [] : from.split('/').slice(0, -1);
    for (const token of target.replace(/^\//, '').split('/')) {
        if (token === '..') {
            if (!parts.length) return '';
            parts.pop();
        } else if (token && token !== '.') parts.push(token);
    }
    return parts.join('/');
}

async function packageReader(file: File, signal: AbortSignal) {
    const archive = await readZip(file);
    const directory = new Map(archive.entries.map((entry) => [entry.name, entry]));
    let bytesRead = 0;
    const bytes = async (path: string) => {
        const entry = directory.get(path);
        if (!entry?.extractable) return;
        if (entry.size > 20 * 1024 * 1024 || (bytesRead += entry.size) > 120 * 1024 * 1024)
            throw new Error('The uncompressed Office content exceeds the browser limit.');
        return extractEntry(file, entry, archive.start, signal);
    };
    const readXml = async (path: string) => {
        const data = await bytes(path);
        return data ? xml(new TextDecoder().decode(data)) : undefined;
    };
    const relationships = async (path: string) => {
        const slash = path.lastIndexOf('/');
        const doc = await readXml(
            path.slice(0, slash + 1) + '_rels/' + path.slice(slash + 1) + '.rels',
        );
        return new Map(
            doc
                ? all(doc, 'Relationship')
                      .filter((node) => prop(node, 'TargetMode') !== 'External')
                      .map((node) => [prop(node, 'Id'), partPath(path, prop(node, 'Target'))])
                : [],
        );
    };
    const cached = new Map<string, string>();
    const image = async (path: string) => {
        if (cached.has(path)) return cached.get(path);
        const ext = path.split('.').at(-1)?.toLowerCase();
        const mime =
            ext === 'png'
                ? 'png'
                : ext === 'jpg' || ext === 'jpeg'
                  ? 'jpeg'
                  : ext === 'gif'
                    ? 'gif'
                    : ext === 'webp'
                      ? 'webp'
                      : '';
        if (!mime) return;
        const data = await bytes(path);
        if (!data) return;
        const url = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('An embedded image could not be read.'));
            reader.readAsDataURL(new Blob([data], { type: 'image/' + mime }));
        });
        cached.set(path, url);
        return url;
    };
    return { readXml, relationships, image };
}

async function wordBody(file: File, signal: AbortSignal, images = true) {
    const pkg = await packageReader(file, signal);
    const path = 'word/document.xml';
    const doc = await pkg.readXml(path);
    if (!doc) throw new Error('Choose a DOCX document.');
    const rel = await pkg.relationships(path);
    const body = all(doc, 'body')[0];
    if (!body) throw new Error('The document contains no readable body.');
    async function paragraph(node: Element) {
        let content = '';
        for (const run of all(node, 'r')) {
            const props = child(run, 'rPr');
            let text = '';
            for (const piece of Array.from(run.children)) {
                if (piece.localName === 't') text += escapeHtml(piece.textContent ?? '');
                else if (piece.localName === 'tab') text += '&emsp;';
                else if (piece.localName === 'br')
                    text +=
                        prop(piece, 'type') === 'page'
                            ? '<span style="break-after:page;display:block"></span>'
                            : '<br>';
                else if (images && piece.localName === 'drawing') {
                    for (const item of all(piece, 'blip')) {
                        const image = await pkg.image(rel.get(prop(item, 'embed')) ?? '');
                        if (image) text += '<img alt="" src="' + image + '">';
                    }
                }
            }
            if (props && child(props, 'b') && prop(child(props, 'b'), 'val') !== '0')
                text = '<strong>' + text + '</strong>';
            if (props && child(props, 'i') && prop(child(props, 'i'), 'val') !== '0')
                text = '<em>' + text + '</em>';
            if (props && child(props, 'u') && prop(child(props, 'u'), 'val') !== 'none')
                text = '<u>' + text + '</u>';
            content += text;
        }
        const props = child(node, 'pPr');
        const style = prop(props && child(props, 'pStyle'), 'val');
        const heading = /^Heading([1-6])$/i.exec(style)?.[1];
        const tag = heading ? 'h' + heading : 'p';
        const alignment = prop(props && child(props, 'jc'), 'val');
        const align = ['left', 'right', 'center', 'justify'].includes(alignment)
            ? alignment
            : alignment === 'both'
              ? 'justify'
              : 'left';
        return (
            '<' +
            tag +
            ' style="text-align:' +
            align +
            '">' +
            (content || '&nbsp;') +
            '</' +
            tag +
            '>'
        );
    }
    const blocks = [];
    for (const node of Array.from(body.children)) {
        signal.throwIfAborted();
        if (node.localName === 'p') blocks.push(await paragraph(node));
        if (node.localName === 'tbl') {
            const rows = [];
            for (const tr of Array.from(node.children).filter(
                (element) => element.localName === 'tr',
            )) {
                const cells = [];
                for (const td of Array.from(tr.children).filter(
                    (element) => element.localName === 'tc',
                ))
                    cells.push(
                        '<td>' +
                            (
                                await Promise.all(
                                    Array.from(td.children)
                                        .filter((element) => element.localName === 'p')
                                        .map(paragraph),
                                )
                            ).join('') +
                            '</td>',
                    );
                rows.push('<tr>' + cells.join('') + '</tr>');
            }
            blocks.push('<table>' + rows.join('') + '</table>');
        }
    }
    return blocks.join('\n');
}

const MAX_SHEET_ROWS = 5000;
const MAX_SHEET_COLUMNS = 100;

async function sheetsHtml(file: File, signal: AbortSignal) {
    const X = await import('xlsx');
    const book = X.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const sections = [];
    let rows = 0;
    for (const name of book.SheetNames) {
        signal.throwIfAborted();
        const table = X.utils.sheet_to_json<unknown[]>(book.Sheets[name], {
            header: 1,
            raw: false,
            blankrows: false,
            defval: '',
        });
        if (!table.length) continue;
        rows += table.length;
        if (rows > MAX_SHEET_ROWS)
            throw new Error('Choose a workbook with ' + MAX_SHEET_ROWS + ' rows or fewer.');
        const width = Math.max(...table.map((row) => row.length));
        if (width > MAX_SHEET_COLUMNS)
            throw new Error('Choose sheets with ' + MAX_SHEET_COLUMNS + ' columns or fewer.');
        const cells = (row: unknown[], tag: 'th' | 'td') =>
            '<tr>' +
            Array.from(
                { length: width },
                (_, i) => '<' + tag + '>' + escapeHtml(String(row[i] ?? '')) + '</' + tag + '>',
            ).join('') +
            '</tr>';
        sections.push(
            '<section><h2>' +
                escapeHtml(name) +
                '</h2><table><thead>' +
                cells(table[0], 'th') +
                '</thead><tbody>' +
                table
                    .slice(1)
                    .map((row) => cells(row, 'td'))
                    .join('') +
                '</tbody></table></section>',
        );
    }
    return sections;
}

async function slidesHtml(file: File, signal: AbortSignal) {
    const pkg = await packageReader(file, signal);
    const path = 'ppt/presentation.xml';
    const doc = await pkg.readXml(path);
    if (!doc) throw new Error('Choose a PPTX presentation.');
    const rel = await pkg.relationships(path);
    const size = all(doc, 'sldSz')[0];
    const width = Number(prop(size, 'cx')) || 9144000,
        height = Number(prop(size, 'cy')) || 5143500;
    if (width < 914400 || height < 914400 || width > 50000000 || height > 50000000)
        throw new Error('The slide dimensions are outside the supported range.');
    const slides = all(doc, 'sldId');
    if (!slides.length || slides.length > 150)
        throw new Error('Choose a presentation with 1–150 slides.');
    const sections = [];
    for (const slide of slides) {
        signal.throwIfAborted();
        const relation =
            Array.from(slide.attributes).find(
                (attribute) => attribute.localName === 'id' && attribute.namespaceURI,
            )?.value ?? '';
        const slidePath = rel.get(relation);
        if (!slidePath) continue;
        const content = await pkg.readXml(slidePath);
        if (!content) continue;
        const resources = await pkg.relationships(slidePath);
        const elements = [];
        const tree = all(content, 'spTree')[0];
        for (const [i, node] of Array.from(tree?.children ?? []).entries()) {
            if (node.localName !== 'sp' && node.localName !== 'pic') continue;
            const transformation = all(node, 'xfrm')[0];
            const off = transformation && child(transformation, 'off');
            const ext = transformation && child(transformation, 'ext');
            const fraction = (raw: string, extent: number, fallback: number) => {
                const value = raw ? (Number(raw) / extent) * 100 : fallback;
                return Number.isFinite(value) ? Math.max(-200, Math.min(200, value)) : fallback;
            };
            const x = fraction(prop(off, 'x'), width, 6),
                y = fraction(prop(off, 'y'), height, Math.min(85, i * 15 + 5));
            const w = fraction(prop(ext, 'cx'), width, 88),
                h = fraction(prop(ext, 'cy'), height, 15);
            const box = 'left:' + x + '%;top:' + y + '%;width:' + w + '%;height:' + h + '%;';
            if (node.localName === 'pic') {
                const image = await pkg.image(
                    resources.get(prop(all(node, 'blip')[0], 'embed')) ?? '',
                );
                if (image)
                    elements.push(
                        '<img alt="" style="position:absolute;object-fit:contain;' +
                            box +
                            '" src="' +
                            image +
                            '">',
                    );
                continue;
            }
            const paragraphs = all(node, 'p').map((paragraph) => {
                const props = child(paragraph, 'pPr');
                const alignment =
                    { ctr: 'center', r: 'right', just: 'justify' }[prop(props, 'algn')] ?? 'left';
                const runs = all(paragraph, 'r').map((run) => {
                    const style = child(run, 'rPr');
                    const color = style && all(style, 'srgbClr')[0];
                    const ink = prop(color, 'val');
                    const size = Math.max(8, Math.min(96, Number(prop(style, 'sz')) / 100 || 18));
                    return (
                        '<span style="font-size:' +
                        size +
                        'pt;' +
                        (prop(style, 'b') === '1' ? 'font-weight:700;' : '') +
                        (prop(style, 'i') === '1' ? 'font-style:italic;' : '') +
                        (/^[a-f\d]{6}$/i.test(ink) ? 'color:#' + ink + ';' : '') +
                        '">' +
                        escapeHtml(
                            all(run, 't')
                                .map((part) => part.textContent)
                                .join(''),
                        ) +
                        '</span>'
                    );
                });
                return '<p style="margin:0;text-align:' + alignment + '">' + runs.join('') + '</p>';
            });
            if (paragraphs.length)
                elements.push(
                    '<div style="position:absolute;overflow:hidden;' +
                        box +
                        '">' +
                        paragraphs.join('') +
                        '</div>',
                );
        }
        const background = all(content, 'bg')[0];
        const color = background && all(background, 'srgbClr')[0];
        const fill = /^[a-f\d]{6}$/i.test(prop(color, 'val')) ? '#' + prop(color, 'val') : '#fff';
        sections.push(
            '<section style="background:' + fill + '">' + elements.join('') + '</section>',
        );
    }
    if (!sections.length) throw new Error('The presentation does not contain readable slides.');
    return {
        count: sections.length,
        html: printPage(
            sections.join('\n'),
            '@page{size:' +
                width / 914400 +
                'in ' +
                height / 914400 +
                'in;margin:0}section{position:relative;overflow:hidden;width:' +
                width / 914400 +
                'in;height:' +
                height / 914400 +
                'in;break-after:page;print-color-adjust:exact}section:last-child{break-after:auto}',
        ),
    };
}

export async function convertOffice(
    slug: PdfWorkflow,
    file: File | undefined,
    source: string,
    signal: AbortSignal,
    options: DesignValues = {},
): Promise<PdfOutput> {
    if (slug === 'html-to-pdf') {
        const html = sanitizeDocumentHtml(file ? await file.text() : source);
        if (!html.trim()) return { summary: 'No printable content', empty: true };
        return { summary: 'Sanitized HTML is ready to print', print: printPage(html) };
    }
    if (!file) throw new Error('Choose an Office document.');
    if (slug === 'word-to-pdf')
        return {
            summary: 'DOCX document is ready to print',
            print: printPage(await wordBody(file, signal)),
        };
    if (slug === 'word-to-markdown') {
        const markdown = htmlToMarkdown(await wordBody(file, signal, false))
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        if (!markdown) return { summary: 'The document contains no text', empty: true };
        return {
            summary: markdown.split(/\s+/).length + ' words · images are left out',
            text: markdown,
            files: [textFile(markdown + '\n', stem(file) + '.md', 'text/markdown')],
        };
    }
    if (slug === 'excel-to-pdf') {
        const sections = await sheetsHtml(file, signal);
        if (!sections.length) return { summary: 'The workbook contains no cells', empty: true };
        return {
            summary:
                sections.length +
                (sections.length === 1 ? ' sheet' : ' sheets') +
                ' ready to print',
            print: printPage(
                sections.join('\n'),
                '@page{size:A4 ' +
                    (options.orientation === 'Portrait' ? 'portrait' : 'landscape') +
                    '}section{break-after:page}section:last-child{break-after:auto}' +
                    'table{font-size:8.5pt}th{background:#f1f5f9;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}',
            ),
        };
    }
    const { html, count } = await slidesHtml(file, signal);
    return { summary: count + ' slides, one per PDF page', print: html };
}
