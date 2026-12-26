import { openArchive } from '@/lib/archive';
import { renderWord } from '@/lib/docx-view';
import { escapeHtml } from '@/lib/markdown';
import { ToolError, type RunContext } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { domPdf, type Sheet } from '@/tools/pdf/dom-pdf';
import { paperSize } from '@/tools/pdf/layout';
import type { PdfEngine } from '@/tools/pdf/pages';
import { pdfMade, stemOf, type PdfResult } from '@/tools/pdf/report';

export const TO_PIXELS = 96 / 72;

const SAFE =
    '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:">';

const BASE_CSS = `*{box-sizing:border-box}
body{margin:0;background:#fff;color:#1b2333;font:14.6667px/1.5 Arial,Helvetica,sans-serif}
table{border-collapse:collapse;max-width:100%}
td,th{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top}
img,svg{max-width:100%}
pre,code{font-family:"Courier New",monospace}
pre{white-space:pre-wrap}
h1,h2,h3{line-height:1.25}`;

export async function inFrame<Value>(
    html: string,
    width: number,
    work: (doc: Document) => Promise<Value>,
) {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:1200px;border:0`;
    frame.srcdoc = html;
    const loaded = new Promise<void>((resolve) =>
        frame.addEventListener('load', () => resolve(), { once: true }),
    );
    document.body.append(frame);
    try {
        await loaded;
        const doc = frame.contentDocument;
        if (!doc)
            throw new ToolError(
                'This document can’t be laid out',
                'Reload the page and try again.',
            );
        await doc.fonts.ready;
        return await work(doc);
    } finally {
        frame.remove();
    }
}

export const loadedImages = (root: ParentNode) =>
    Promise.all(
        [...root.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)),
    );

export const page = (body: string, css = '') =>
    `<!doctype html><html lang="en"><head>${SAFE}<style>${BASE_CSS}${css}</style></head><body>${body}</body></html>`;

export function finished(
    file: { name: string },
    made: { bytes: Uint8Array; pages: number; words: number },
    first: string,
): PdfResult {
    return {
        files: [pdfMade(made.bytes, stemOf(file.name), made.pages)],
        status: [first, count(made.pages, 'page')],
        tone: 'success',
        sections: [
            {
                title: 'Good to know',
                facts: [
                    ['Text', 'It can be selected and searched'],
                    [
                        'Fonts',
                        'Drawn in Helvetica, Times or Courier, whichever is nearest to the original',
                    ],
                ],
            },
        ],
    };
}

export const needed = (files: File[], pattern: RegExp, what: string, older: string) => {
    const [file] = files;
    if (!file) throw new ToolError(`Add ${what}`, 'Choose a file from your device.');
    if (!pattern.test(file.name)) throw new ToolError(`This isn’t ${what}`, older);
    return file;
};

export const wordToPdf: PdfEngine = async (files, _o, context) => {
    const file = needed(
        files,
        /\.docx$/i,
        'a Word document',
        'Choose a .docx file. Save older .doc files as .docx in Word first.',
    );
    return inFrame(
        page('', 'body{font-size:initial;line-height:initial}td,th{border:0;padding:0}'),
        1200,
        async (doc) => {
            const styles = doc.createElement('div');
            const body = doc.createElement('div');
            doc.body.append(styles, body);
            const sections = await renderWord(file, body, styles).catch(() => {
                throw new ToolError(
                    'This Word file can’t be opened',
                    'It may be damaged. Open it in Word, save it again as .docx and try the new copy.',
                );
            });
            await loadedImages(body);
            const view = doc.defaultView;
            const sheets = sections.map((root): Sheet => {
                const least = Number.parseFloat(view?.getComputedStyle(root).minHeight ?? '');
                if (least > 100) return { root, height: least };
                Object.assign(root.style, {
                    width: '794px',
                    padding: '96px',
                    boxSizing: 'border-box',
                });
                return { root, height: 1122.5 };
            });
            if (!sheets.length)
                throw new ToolError('This document is empty', 'It has no pages to save.');
            const made = await domPdf(sheets, context, stemOf(file.name));
            return finished(file, made, 'Ready to download');
        },
    );
};

const MOST_ROWS = 5000;
const MOST_COLUMNS = 100;

export const sheetToPdf: PdfEngine = async (files, o, context) => {
    const file = needed(
        files,
        /\.(xlsx|xlsm|xlsb|xls|ods|numbers|csv|tsv)$/i,
        'a spreadsheet',
        'Choose an Excel, OpenDocument or CSV file.',
    );
    const X = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const read = () => {
        try {
            return X.read(buffer, { type: 'array', cellDates: true });
        } catch {
            throw new ToolError(
                'This spreadsheet can’t be opened',
                'It may be damaged or locked with a password. Save it again and try the new copy.',
            );
        }
    };
    const opened = read();
    let rows = 0;
    const parts = opened.SheetNames.flatMap((name) => {
        const sheet = opened.Sheets[name];
        if (!sheet) return [];
        const table = X.utils.sheet_to_json<unknown[]>(sheet, {
            header: 1,
            raw: false,
            blankrows: false,
            defval: '',
        });
        const columns = Math.max(0, ...table.map((row) => row.length));
        if (!table.length || !columns) return [];
        rows += table.length;
        if (rows > MOST_ROWS || columns > MOST_COLUMNS)
            throw new ToolError(
                'This spreadsheet is too large',
                `A PDF takes up to ${MOST_ROWS.toLocaleString('en-US')} rows and ${MOST_COLUMNS} columns. Save the part you need as its own file.`,
            );
        const line = (row: unknown[], tag: 'td' | 'th') =>
            `<tr>${Array.from({ length: columns }, (_, at) => `<${tag}>${escapeHtml(String(row[at] ?? ''))}</${tag}>`).join('')}</tr>`;
        const [head = [], ...rest] = table;
        return [
            `<section><h2>${escapeHtml(name)}</h2><table>${line(head, 'th')}${rest.map((row) => line(row, 'td')).join('')}</table></section>`,
        ];
    });
    if (!parts.length)
        throw new ToolError('This spreadsheet is empty', 'None of its sheets has any cells.');
    const [width, height] = paperSize('A4', o.s('orientation') !== 'Portrait').map(
        (side) => side * TO_PIXELS,
    ) as [number, number];
    const css = `section{width:${width}px;padding:48px;font-size:11.5px;line-height:1.35}h2{margin:0 0 10px;font-size:16px}table{width:100%;max-width:none}th{background:#eef2f6}td,th{padding:4px 6px}`;
    return inFrame(page(parts.join(''), css), width, async (doc) => {
        const sheets = [...doc.querySelectorAll<HTMLElement>('section')].map((root) => ({
            root,
            height,
        }));
        const made = await domPdf(sheets, context, stemOf(file.name));
        return finished(file, made, `${count(parts.length, 'sheet')}, ${count(rows, 'row')}`);
    });
};

export const htmlToPdf: PdfEngine = async (files, o, context) => {
    const [file] = files;
    const source = file ? await file.text() : o.s('source');
    if (!source.trim()) throw new ToolError('Add some HTML', 'Paste it, or choose an .html file.');
    const parsed = new DOMParser().parseFromString(source, 'text/html');
    parsed.querySelectorAll('script, base, meta, link, iframe, object, embed').forEach((node) => {
        node.remove();
    });
    const [width, height] = paperSize('A4', false).map((side) => side * TO_PIXELS) as [
        number,
        number,
    ];
    const css = `body{width:${width}px;padding:56px}`;
    const styles = [...parsed.querySelectorAll('style')].map((node) => node.outerHTML).join('');
    parsed.querySelectorAll('style').forEach((node) => {
        node.remove();
    });
    const title = parsed.title.trim() || (file ? stemOf(file.name) : 'page');
    const html = page(parsed.body.innerHTML).replace(
        '</head>',
        `${styles}<style>html{background:#fff}${css}</style></head>`,
    );
    return inFrame(html, width, async (doc) => {
        await loadedImages(doc);
        const blocked = [...doc.querySelectorAll('img')].filter(
            (image) => !image.naturalWidth,
        ).length;
        const made = await domPdf([{ root: doc.body, height }], context, title);
        if (!made.words && !doc.querySelector('img, svg'))
            throw new ToolError(
                'There is nothing to print',
                'The HTML has no visible text or pictures.',
            );
        const result = finished(
            { name: file?.name ?? `${title}.html` },
            made,
            blocked
                ? `${count(blocked, 'picture')} left out: web addresses aren’t opened`
                : 'Ready to download',
        );
        return { ...result, tone: blocked ? 'warning' : 'success' };
    });
};

const child = (node: Element | undefined, name: string) =>
    [...(node?.children ?? [])].find((one) => one.localName === name);
export const every = (node: Document | Element, name: string) => [
    ...node.getElementsByTagNameNS('*', name),
];
export const prop = (node: Element | undefined, name: string) =>
    [...(node?.attributes ?? [])].find((one) => one.localName === name)?.value ?? '';

export function partPath(from: string, target: string) {
    const parts = target.startsWith('/') ? [] : from.split('/').slice(0, -1);
    for (const token of target.replace(/^\//, '').split('/')) {
        if (token === '..') parts.pop();
        else if (token && token !== '.') parts.push(token);
    }
    return parts.join('/');
}

const PICTURES: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
    svg: 'image/svg+xml',
};

export async function openPackage(file: File, context: RunContext) {
    const archive = await openArchive(file, { signal: context.signal }).catch(() => undefined);
    const places = new Map(archive?.entries.map((entry, index) => [entry.path, index]));
    const read = async (path: string) => {
        const at = places.get(path);
        return at === undefined ? undefined : archive?.read(at, context.signal);
    };
    const xml = async (path: string) => {
        const bytes = await read(path);
        return bytes
            ? new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml')
            : undefined;
    };
    const links = async (path: string) => {
        const at = path.lastIndexOf('/') + 1;
        const doc = await xml(`${path.slice(0, at)}_rels/${path.slice(at)}.rels`);
        return (doc ? every(doc, 'Relationship') : [])
            .filter((node) => prop(node, 'TargetMode') !== 'External')
            .map((node) => ({
                id: prop(node, 'Id'),
                type: prop(node, 'Type').split('/').at(-1) ?? '',
                path: partPath(path, prop(node, 'Target')),
            }));
    };
    const picture = async (path: string) => {
        const type = PICTURES[path.split('.').at(-1)?.toLowerCase() ?? ''];
        const bytes = type ? await read(path) : undefined;
        if (!type || !bytes) return undefined;
        return new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(new Blob([Uint8Array.from(bytes)], { type }));
        });
    };
    return { read, xml, links, picture };
}

type Package = Awaited<ReturnType<typeof openPackage>>;
type Frame = { x: number; y: number; w: number; h: number };
type Theme = Map<string, string>;

const EMU = 9525;

const frameOf = (node: Element): Frame | undefined => {
    const form = every(node, 'xfrm')[0];
    const off = child(form, 'off');
    const ext = child(form, 'ext');
    if (!off || !ext) return undefined;
    return {
        x: Number(prop(off, 'x')) / EMU,
        y: Number(prop(off, 'y')) / EMU,
        w: Number(prop(ext, 'cx')) / EMU,
        h: Number(prop(ext, 'cy')) / EMU,
    };
};

const THEME_NAMES: Record<string, string> = { tx1: 'dk1', tx2: 'dk2', bg1: 'lt1', bg2: 'lt2' };

function colorIn(node: Element | undefined, theme: Theme) {
    const fill = child(node, 'solidFill') ?? (node?.localName === 'solidFill' ? node : undefined);
    const exact = prop(child(fill, 'srgbClr'), 'val');
    if (/^[a-f\d]{6}$/i.test(exact)) return `#${exact}`;
    const name = prop(child(fill, 'schemeClr'), 'val');
    return theme.get(THEME_NAMES[name] ?? name);
}

const holderKey = (node: Element) => {
    const holder = every(node, 'ph')[0];
    return holder ? [prop(holder, 'type') || 'body', prop(holder, 'idx')] : undefined;
};

function holdersIn(doc: Document | undefined) {
    const known = new Map<string, Element>();
    for (const node of doc ? every(doc, 'sp') : []) {
        const [type = '', index = ''] = holderKey(node) ?? [];
        if (!type) continue;
        if (index) known.set(`#${index}`, node);
        if (!known.has(type)) known.set(type, node);
    }
    return known;
}

const ALIGN: Record<string, string> = { ctr: 'center', r: 'right', just: 'justify' };
const TITLES = new Set(['title', 'ctrTitle']);

function wordsHtml(node: Element, theme: Theme, start: number, inherited: Element | undefined) {
    const shrink = Number(prop(every(node, 'normAutofit')[0], 'fontScale')) / 100_000 || 1;
    const first = child(every(inherited ?? node, 'lstStyle')[0], 'lvl1pPr');
    const bullets = holderKey(node)?.[0] === 'body' || holderKey(node)?.[0] === 'obj';
    const base = Number(prop(child(first, 'defRPr'), 'sz')) / 100 || start;
    return every(node, 'p')
        .map((paragraph) => {
            const about = child(paragraph, 'pPr');
            const level = Number(prop(about, 'lvl')) || 0;
            const spacing = child(about, 'lnSpc');
            const exact = Number(prop(child(spacing, 'spcPts'), 'val')) / 100;
            const loose = Number(prop(child(spacing, 'spcPct'), 'val')) / 100_000;
            const leading = exact
                ? `line-height:${exact * TO_PIXELS}px;`
                : loose
                  ? `line-height:${loose * 1.2};`
                  : '';
            const align = ALIGN[prop(about, 'algn') || prop(first, 'algn')] ?? 'left';
            const pieces = [...paragraph.children]
                .map((run) => {
                    if (run.localName === 'br') return '<br>';
                    if (run.localName !== 'r' && run.localName !== 'fld') return '';
                    const look = child(run, 'rPr');
                    const size =
                        (Number(prop(look, 'sz')) / 100 || Math.max(10, base - level * 2)) * shrink;
                    const color = colorIn(look, theme);
                    const face = prop(child(look, 'latin'), 'typeface').replace(/[^\w -]/g, '');
                    const css = [
                        face && !prop(child(look, 'latin'), 'typeface').startsWith('+')
                            ? `font-family:'${face}',Arial,sans-serif`
                            : '',
                        `font-size:${size * TO_PIXELS}px`,
                        prop(look, 'b') === '1' ? 'font-weight:700' : '',
                        prop(look, 'i') === '1' ? 'font-style:italic' : '',
                        /sng|dbl/.test(prop(look, 'u')) ? 'text-decoration:underline' : '',
                        color ? `color:${color}` : '',
                    ].filter(Boolean);
                    const text = every(run, 't')
                        .map((part) => part.textContent)
                        .join('');
                    return `<span style="${css.join(';')}">${escapeHtml(text)}</span>`;
                })
                .join('');
            const bulleted =
                pieces &&
                !child(about, 'buNone') &&
                (child(about, 'buChar') || child(about, 'buAutoNum') || bullets);
            const mark = bulleted
                ? `<span style="font-size:${base * shrink * TO_PIXELS}px;position:absolute;left:0">•</span>`
                : '';
            const indent = (bulleted ? 24 : 0) + level * 28;
            return `<p style="margin:0 0 ${exact ? 0 : 0.3}em;${leading}text-align:${align};position:relative;margin-left:${level * 28}px;padding-left:${indent - level * 28}px">${mark}${pieces || '&nbsp;'}</p>`;
        })
        .join('');
}

async function slideHtml(pack: Package, path: string, size: { width: number; height: number }) {
    const doc = await pack.xml(path);
    if (!doc) return undefined;
    const links = await pack.links(path);
    const layoutPath = links.find((link) => link.type === 'slideLayout')?.path ?? '';
    const layout = await pack.xml(layoutPath);
    const masterPath =
        (await pack.links(layoutPath)).find((link) => link.type === 'slideMaster')?.path ?? '';
    const master = await pack.xml(masterPath);
    const themePath =
        (await pack.links(masterPath)).find((link) => link.type === 'theme')?.path ?? '';
    const themeDoc = await pack.xml(themePath);
    const theme: Theme = new Map(
        [...(themeDoc ? (every(themeDoc, 'clrScheme')[0]?.children ?? []) : [])].map((node) => [
            node.localName,
            `#${prop(node.children[0], 'lastClr') || prop(node.children[0], 'val')}`,
        ]),
    );
    const holders = [holdersIn(layout), holdersIn(master)];
    const parentOf = (node: Element) => {
        const [type = '', index = ''] = holderKey(node) ?? [];
        if (!type) return [];
        return holders.flatMap(
            (known) =>
                known.get(`#${index}`) ??
                known.get(type) ??
                known.get(type === 'ctrTitle' ? 'title' : 'body') ??
                [],
        );
    };
    const box = ({ x, y, w, h }: Frame) =>
        `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const draw = async (
        nodes: Element[],
        own: typeof links,
        placeholders: boolean,
    ): Promise<string[]> => {
        const parts: string[] = [];
        for (const node of nodes) {
            if (node.localName === 'grpSp') {
                parts.push(...(await draw([...node.children], own, placeholders)));
                continue;
            }
            if (holderKey(node) && !placeholders) continue;
            const parents = parentOf(node);
            const frame = frameOf(node) ?? parents.map(frameOf).find(Boolean);
            if (!frame) continue;
            if (node.localName === 'pic') {
                const id = prop(every(node, 'blip')[0], 'embed');
                const source = await pack.picture(own.find((link) => link.id === id)?.path ?? '');
                if (source) parts.push(`<img alt="" style="${box(frame)}" src="${source}">`);
            } else if (node.localName === 'graphicFrame') {
                const rows = every(node, 'tr').map(
                    (row) =>
                        `<tr>${every(row, 'tc')
                            .map((cell) => `<td>${wordsHtml(cell, theme, 14, undefined)}</td>`)
                            .join('')}</tr>`,
                );
                if (rows.length)
                    parts.push(
                        `<div style="${box(frame)}"><table style="width:100%">${rows.join('')}</table></div>`,
                    );
            } else if (node.localName === 'sp') {
                const about = child(node, 'spPr');
                const fill = colorIn(about, theme);
                const line = colorIn(child(about, 'ln'), theme);
                const body = child(node, 'txBody');
                const type = holderKey(node)?.[0] ?? '';
                const anchor =
                    prop(every(node, 'bodyPr')[0], 'anchor') ||
                    parents.map((one) => prop(every(one, 'bodyPr')[0], 'anchor')).find(Boolean) ||
                    't';
                const middle = { ctr: 'center', b: 'flex-end' }[anchor] ?? 'flex-start';
                const frameLook = every(node, 'bodyPr')[0];
                const inset = (name: string, usual: number) => {
                    const value = prop(frameLook, name);
                    return value === '' ? usual : Number(value) / EMU;
                };
                const room = `padding:${inset('tIns', 5)}px ${inset('rIns', 10)}px ${inset('bIns', 5)}px ${inset('lIns', 10)}px`;
                const angle = Number(prop(every(node, 'xfrm')[0], 'rot')) / 60_000;
                const more = `${prop(frameLook, 'wrap') === 'none' ? 'white-space:pre;' : ''}${angle ? `transform:rotate(${angle}deg);` : ''}`;
                const words = body
                    ? wordsHtml(node, theme, TITLES.has(type) ? 40 : type ? 24 : 18, parents[0])
                    : '';
                parts.push(
                    `<div style="${box(frame)};display:flex;flex-direction:column;justify-content:${middle};${room};${more}${fill ? `background:${fill};` : ''}${line ? `border:1px solid ${line};` : ''}">${words}</div>`,
                );
            }
        }
        return parts;
    };
    const back = [doc, layout, master]
        .map((one) => (one ? every(one, 'bgPr')[0] : undefined))
        .map((one) => colorIn(one, theme))
        .find(Boolean);
    const tree = (one: Document | undefined) => [
        ...(one ? (every(one, 'spTree')[0]?.children ?? []) : []),
    ];
    const parts = [
        ...(await draw(tree(master), await pack.links(masterPath), false)),
        ...(await draw(tree(layout), await pack.links(layoutPath), false)),
        ...(await draw(tree(doc), links, true)),
    ];
    const ink = theme.get('dk1') ?? '#1b2333';
    return `<section style="position:relative;overflow:hidden;width:${size.width}px;height:${size.height}px;background:${back ?? '#fff'};color:${ink}">${parts.join('')}</section>`;
}

const MOST_SLIDES = 300;

export const slidesToPdf: PdfEngine = async (files, _o: Options, context) => {
    const file = needed(
        files,
        /\.pptx$/i,
        'a PowerPoint file',
        'Choose a .pptx file. Save older .ppt files as .pptx in PowerPoint first.',
    );
    const pack = await openPackage(file, context);
    const main = 'ppt/presentation.xml';
    const doc = await pack.xml(main);
    if (!doc)
        throw new ToolError(
            'This PowerPoint file can’t be opened',
            'It may be damaged or locked with a password. Save it again as .pptx.',
        );
    const links = await pack.links(main);
    const room = every(doc, 'sldSz')[0];
    const size = {
        width: (Number(prop(room, 'cx')) || 9_144_000) / EMU,
        height: (Number(prop(room, 'cy')) || 5_143_500) / EMU,
    };
    const slides = every(doc, 'sldId').slice(0, MOST_SLIDES);
    const made: string[] = [];
    for (const slide of slides) {
        context.signal.throwIfAborted();
        const id = [...slide.attributes].find((one) => one.localName === 'id' && one.prefix)?.value;
        const path = links.find((link) => link.id === id)?.path;
        const html = path ? await slideHtml(pack, path, size) : undefined;
        if (html) made.push(html);
        context.progress(made.length, slides.length);
    }
    if (!made.length)
        throw new ToolError('This presentation has no slides', 'Add a slide and save it again.');
    return inFrame(page(made.join('')), size.width, async (view) => {
        await loadedImages(view);
        const sheets = [...view.querySelectorAll<HTMLElement>('section')].map((root) => ({
            root,
            height: size.height,
        }));
        const result = finished(
            file,
            await domPdf(sheets, context, stemOf(file.name)),
            `${count(made.length, 'slide')}, one on each page`,
        );
        return {
            ...result,
            sections: [
                ...result.sections,
                {
                    title: 'Left out',
                    facts: [['Charts and effects', 'Charts, animations and video aren’t drawn']],
                },
            ],
        };
    });
};

console.assert(
    partPath('ppt/slides/slide1.xml', '../media/image1.png') === 'ppt/media/image1.png',
    'parts of an Office file are found',
);
