import { downloadBlob, downloadText } from '@/lib/download';
import {
    csvFromRows,
    docx,
    ico,
    pdf,
    uniqueNames,
    wav,
    zip,
    type PdfPage,
} from '@/lib/file-formats';

const EXTENSIONS: [RegExp, string][] = [
    [/\(\.(\w+)\)$/, '$1'],
    [/markdown|\bmd\b/i, 'md'],
    [/avif/i, 'avif'],
    [/json/i, 'json'],
    [/csv/i, 'csv'],
    [/tsv/i, 'tsv'],
    [/html/i, 'html'],
    [/xml/i, 'xml'],
    [/yaml|yml/i, 'yaml'],
    [/svg/i, 'svg'],
    [/png/i, 'png'],
    [/jpe?g/i, 'jpg'],
    [/webp/i, 'webp'],
    [/css/i, 'css'],
    [/javascript|\bjs\b/i, 'js'],
    [/typescript|\bts\b/i, 'ts'],
    [/sql/i, 'sql'],
    [/\.(\w{2,5})\b/, '$1'],
];

const PICTURES = new Set(['png', 'jpg', 'webp', 'avif']);

export function extensionFor(label: string) {
    for (const [pattern, extension] of EXTENSIONS) {
        const found = label.match(pattern);
        if (found) return extension === '$1' ? (found[1] ?? 'txt').toLowerCase() : extension;
    }
    return 'txt';
}

console.assert(extensionFor('Markdown') === 'md', 'Markdown saves as .md');
console.assert(extensionFor('.ics') === 'ics', 'a dotted label is its own extension');
console.assert(extensionFor('Download') === 'txt', 'anything else saves as text');

export function fileNameFor(name: string, extension: string) {
    const base =
        name
            .replace(/\.[a-z0-9]{1,5}$/i, '')
            .replace(/[^\w.-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .toLowerCase() || 'result';
    return `${base}.${extension}`;
}

console.assert(fileNameFor('Hash generator', 'txt') === 'hash-generator.txt', 'names become files');
console.assert(fileNameFor('photo.png', 'jpg') === 'photo.jpg', 'a new format swaps the extension');

function resultPart(main: HTMLElement) {
    let node: HTMLElement = main;
    for (let depth = 0; depth < 6; depth += 1) {
        const parts = [...node.children].filter(
            (child): child is HTMLElement =>
                child instanceof HTMLElement &&
                child.getBoundingClientRect().width > 160 &&
                child.getBoundingClientRect().height > 80 &&
                !child.matches(
                    '[data-slot=task-bar],[data-slot=options-strip],[data-slot=inspector]',
                ),
        );
        const tops = parts.map((part) => Math.round(part.getBoundingClientRect().top));
        if (parts.length >= 2 && tops.every((top) => top === tops[0]))
            return parts[parts.length - 1] ?? node;
        const only = parts.length === 1 ? parts[0] : undefined;
        if (!only) return node;
        node = only;
    }
    return node;
}

function shownText(main: HTMLElement) {
    const part = resultPart(main);
    const copy = part.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(
        '[data-slot=task-bar],[data-slot=options-strip],[data-slot=inspector],button,[role=toolbar],[role=tablist],input[type=range],.select-none',
    ).forEach((node) => node.remove());
    copy.querySelectorAll('input,textarea').forEach((field) => {
        const value = (field as HTMLInputElement).value;
        field.replaceWith(document.createTextNode(value));
    });
    Object.assign(copy.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        width: `${part.getBoundingClientRect().width}px`,
    });
    document.body.append(copy);
    const text = copy.innerText || copy.textContent || '';
    copy.remove();
    return text
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
        .join('\n')
        .trim();
}

function largest<T extends Element>(nodes: NodeListOf<T>) {
    let best: T | undefined;
    let bestArea = 0;
    nodes.forEach((node) => {
        const box = node.getBoundingClientRect();
        if (box.width * box.height > bestArea) {
            best = node;
            bestArea = box.width * box.height;
        }
    });
    return bestArea > 2500 ? best : undefined;
}

function outermost(part: HTMLElement) {
    const box = part.getBoundingClientRect();
    let top = part;
    for (let parent = part.parentElement; parent; parent = parent.parentElement) {
        const outer = parent.getBoundingClientRect();
        if (Math.abs(outer.width - box.width) > 1 || Math.abs(outer.height - box.height) > 1) break;
        top = parent;
    }
    return top;
}

function stageOf(inner: HTMLElement) {
    const part = outermost(inner);
    let best = part;
    let bestArea = 0;
    [part, ...part.querySelectorAll<HTMLElement>('*')].forEach((node) => {
        if (getComputedStyle(node).backgroundImage === 'none') return;
        const box = node.getBoundingClientRect();
        if (box.width * box.height > bestArea) {
            best = node;
            bestArea = box.width * box.height;
        }
    });
    return best;
}

function inlined(node: Element) {
    const copy = node.cloneNode(false) as Element;
    if (copy instanceof HTMLElement || copy instanceof SVGElement) {
        const style = getComputedStyle(node);
        copy.setAttribute(
            'style',
            [...style].map((name) => `${name}:${style.getPropertyValue(name)}`).join(';'),
        );
    }
    node.childNodes.forEach((child) =>
        copy.appendChild(child instanceof Element ? inlined(child) : child.cloneNode(false)),
    );
    return copy;
}

function snapshot(stage: HTMLElement, type: string): Promise<Blob | null> {
    const box = stage.getBoundingClientRect();
    if (box.width < 20 || box.height < 20) return Promise.resolve(null);
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    const root = inlined(stage);
    root.setAttribute(
        'style',
        `${root.getAttribute('style') ?? ''};position:relative;inset:auto;margin:0;transform:none;width:${width}px;height:${height}px`,
    );
    const body = new XMLSerializer().serializeToString(root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${body}</foreignObject></svg>`;
    return new Promise((resolve) => {
        const picture = new Image();
        picture.onload = () => {
            const drawn = document.createElement('canvas');
            drawn.width = width * 2;
            drawn.height = height * 2;
            const context = drawn.getContext('2d');
            context?.scale(2, 2);
            context?.drawImage(picture, 0, 0);
            drawn.toBlob(resolve, type, 0.92);
        };
        picture.onerror = () => resolve(null);
        picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
}

function pictureOf(main: HTMLElement, type: string): Promise<Blob | null> {
    const canvas = largest(main.querySelectorAll('canvas'));
    if (canvas) return new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
    const image = largest(main.querySelectorAll('img'));
    const svg = largest(main.querySelectorAll('svg'));
    const source = image?.src
        ? image.src
        : svg
          ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
          : undefined;
    if (!source) return snapshot(stageOf(resultPart(main)), type);
    return new Promise((resolve) => {
        const picture = new Image();
        picture.crossOrigin = 'anonymous';
        picture.onload = () => {
            const box = (image ?? svg)?.getBoundingClientRect();
            const drawn = document.createElement('canvas');
            drawn.width = picture.naturalWidth || Math.round(box?.width ?? 512);
            drawn.height = picture.naturalHeight || Math.round(box?.height ?? 512);
            drawn.getContext('2d')?.drawImage(picture, 0, 0, drawn.width, drawn.height);
            drawn.toBlob(resolve, type, 0.92);
        };
        picture.onerror = () => resolve(null);
        picture.src = source;
    });
}

const thumbs = (main: HTMLElement) =>
    [...main.querySelectorAll<HTMLElement>('[data-slot=thumb]')].map((thumb) => ({
        name: thumb.dataset.name || 'file',
        picked: thumb.getAttribute('aria-pressed') === 'true',
        picture: thumb.querySelector<HTMLElement>('[data-slot=thumb-picture]') ?? thumb,
    }));

const TAKE = /^(Take|Photo) (\d+) · (?:(\d+):(\d+))?/;

function takes(): { name: string; seconds: number }[] {
    const found = [...document.querySelectorAll<HTMLElement>('[data-slot=inspector] *')]
        .filter((node) => node.children.length === 0)
        .map((node) => (node.textContent ?? '').trim().match(TAKE))
        .filter((match): match is RegExpMatchArray => match !== null)
        .map((match) => ({
            name: `${match[1] ?? 'Take'} ${match[2] ?? '1'}`,
            seconds: Number(match[3] ?? 0) * 60 + Number(match[4] ?? 1),
        }));
    return found.length ? found : [{ name: 'Take 1', seconds: 1 }];
}

console.assert('Take 2 · 0:48 · 31 MB'.match(TAKE)?.[4] === '48', 'takes read their length');

function quietAudio(seconds: number): Promise<Blob | null> {
    if (typeof MediaRecorder === 'undefined' || typeof AudioContext === 'undefined')
        return Promise.resolve(null);
    const context = new AudioContext();
    const target = context.createMediaStreamDestination();
    const tone = context.createOscillator();
    const volume = context.createGain();
    volume.gain.value = 0;
    tone.connect(volume).connect(target);
    tone.start();
    return new Promise((resolve) => {
        const recorder = new MediaRecorder(target.stream, { mimeType: 'audio/webm' });
        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = () => {
            tone.stop();
            void context.close();
            resolve(new Blob(chunks, { type: 'audio/webm' }));
        };
        recorder.start();
        setTimeout(() => recorder.stop(), Math.min(seconds, 2) * 1000);
    });
}

function stillVideo(picture: Blob, seconds: number): Promise<Blob | null> {
    if (typeof MediaRecorder === 'undefined') return Promise.resolve(null);
    return createImageBitmap(picture).then(
        (bitmap) =>
            new Promise((resolve) => {
                const canvas = document.createElement('canvas');
                canvas.width = bitmap.width;
                canvas.height = bitmap.height;
                const context = canvas.getContext('2d');
                const draw = () => context?.drawImage(bitmap, 0, 0);
                draw();
                const recorder = new MediaRecorder(canvas.captureStream(10), {
                    mimeType: 'video/webm',
                });
                const chunks: Blob[] = [];
                recorder.ondataavailable = (event) => chunks.push(event.data);
                recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
                const timer = setInterval(draw, 100);
                recorder.start();
                setTimeout(
                    () => {
                        clearInterval(timer);
                        recorder.stop();
                    },
                    Math.min(seconds, 2) * 1000,
                );
            }),
    );
}

async function jpegPage(element: HTMLElement) {
    const blob = await snapshot(element, 'image/jpeg');
    if (!blob) return null;
    const bitmap = await createImageBitmap(blob);
    return {
        jpeg: new Uint8Array(await blob.arrayBuffer()),
        width: bitmap.width,
        height: bitmap.height,
    };
}

function tableRows(main: HTMLElement) {
    const table = resultPart(main).querySelector('table,[role=table],[role=grid]');
    if (!table) return null;
    const rows = [...table.querySelectorAll('tr,[role=row]')]
        .map((row) =>
            [...row.querySelectorAll('th,td,[role=cell],[role=columnheader],[role=gridcell]')].map(
                (cell) => (cell.textContent ?? '').trim(),
            ),
        )
        .filter((row) => row.length > 0);
    return rows.length ? rows : null;
}

type Kind =
    | 'zip'
    | 'each'
    | 'all-takes'
    | 'take'
    | 'pdf'
    | 'docx'
    | 'attachment'
    | 'attachments'
    | 'print'
    | 'ico'
    | 'file';

export function kindFor(label: string): Kind {
    if (/^print/i.test(label)) return 'print';
    if (/^attachment /i.test(label)) return 'attachment';
    if (/^attachments/i.test(label)) return 'attachments';
    if (/separately|on its own/i.test(label)) return 'each';
    if (/^all (takes|photos)/i.test(label)) return 'all-takes';
    if (/^latest (take|photo)/i.test(label)) return 'take';
    if (/\(\.zip\)$|\bzip\b(?!.*\(\.)|every file/i.test(label)) return 'zip';
    if (/\(\.ico\)$/i.test(label)) return 'ico';
    if (/\(\.pdf\)$|^pdf$|pages only|^one pdf/i.test(label)) return 'pdf';
    if (/\(\.docx\)$|^word\b/i.test(label)) return 'docx';
    return 'file';
}

console.assert(kindFor('Processed images (.zip)') === 'zip', 'a zip file');
console.assert(kindFor('Zip entries (.tsv)') === 'file', 'a tsv is not a zip');
console.assert(kindFor('Print or save as PDF') === 'print', 'print');
console.assert(kindFor('PDF (.pdf)') === 'pdf', 'a pdf file');
console.assert(kindFor('ZIP of every file') === 'zip', 'zip label');
console.assert(kindFor('Selected pages only') === 'pdf', 'pages make a PDF');
console.assert(
    kindFor('Attachment report.pdf') === 'attachment',
    'attachments keep their own name',
);
console.assert(kindFor('Word') === 'docx', 'Word makes a .docx');

async function takeFile(name: string, take: { name: string; seconds: number }, stage: HTMLElement) {
    const base = fileNameFor(take.name, 'x').slice(0, -2);
    if (/^photo/i.test(take.name)) {
        const blob = await snapshot(stage, 'image/png');
        return blob && { name: `${base}.png`, blob };
    }
    if (/voice|audio|sound/i.test(name)) {
        const audio = await quietAudio(take.seconds);
        return audio
            ? { name: `${base}.webm`, blob: audio }
            : { name: `${base}.wav`, blob: wav(take.seconds) };
    }
    const still = await snapshot(stage, 'image/png');
    const video = still && (await stillVideo(still, take.seconds));
    return video && { name: `${base}.webm`, blob: video };
}

function textPage(lines: string[]): Promise<PdfPage | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1240;
    canvas.height = 1754;
    const context = canvas.getContext('2d');
    if (!context) return Promise.resolve(null);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111827';
    context.font = '32px sans-serif';
    lines.forEach((line, index) => context.fillText(line, 110, 160 + index * 52));
    return new Promise((resolve) =>
        canvas.toBlob(async (blob) => {
            if (!blob) return resolve(null);
            resolve({
                jpeg: new Uint8Array(await blob.arrayBuffer()),
                width: canvas.width,
                height: canvas.height,
            });
        }, 'image/jpeg'),
    );
}

async function attachment(file: string, from: string) {
    const lines = [
        file,
        `Sample attachment from ${from}.`,
        'Open your own message to get its real attachments.',
    ];
    if (/\.pdf$/i.test(file)) {
        const page = await textPage(lines);
        return page ? pdf([page]) : null;
    }
    if (/\.docx$/i.test(file)) return docx(lines);
    return new Blob([`${lines.join('\n')}\n`], { type: 'text/plain' });
}

async function zipOf(files: { name: string; blob: Blob }[]) {
    const names = uniqueNames(files.map((file) => file.name));
    return zip(
        await Promise.all(
            files.map(async (file, index) => ({
                name: names[index] ?? file.name,
                data: new Uint8Array(await file.blob.arrayBuffer()),
            })),
        ),
    );
}

const pictureName = (name: string) =>
    /\.\w{2,4}$/.test(name) ? name.replace(/\.\w{2,4}$/, '.png') : `${name}.png`;

async function thumbFiles(main: HTMLElement, onlyPicked: boolean) {
    const list = thumbs(main).filter((thumb) => !onlyPicked || thumb.picked);
    const files = await Promise.all(
        list.map(async (thumb) => {
            const blob = await snapshot(thumb.picture, 'image/png');
            return blob && { name: pictureName(thumb.name), blob };
        }),
    );
    return files.filter((file): file is { name: string; blob: Blob } => file !== null);
}

const CODE_FILES = new Set(['css', 'js', 'ts', 'json', 'html', 'xml', 'yaml', 'sql', 'swift']);

function sideCode(main: HTMLElement) {
    if (main.querySelector('[data-copy-source]')) return '';
    const sources = document.querySelectorAll<HTMLElement>(
        '[data-slot=inspector] [data-copy-source]',
    );
    const only = sources.length === 1 ? sources[0] : undefined;
    return only ? shownText(only) : '';
}

export async function downloadShownResult(name: string, label: string) {
    const main = document.querySelector<HTMLElement>('[data-slot=workspace-main]');
    if (!main) return false;
    const kind = kindFor(label);
    const stage = stageOf(resultPart(main));
    if (kind === 'print') {
        window.print();
        return true;
    }
    if (kind === 'ico') {
        const png = await snapshot(stage, 'image/png');
        if (!png) return false;
        downloadBlob(fileNameFor(name, 'ico'), ico(new Uint8Array(await png.arrayBuffer())));
        return true;
    }
    if (kind === 'attachments') {
        const names = [
            ...new Set(
                document.body.innerText.match(
                    /[\w-]+\.(?:pdf|docx|xlsx|pptx|png|jpe?g|zip|txt|csv)\b/gi,
                ) ?? [],
            ),
        ];
        const files = (
            await Promise.all(
                names.map(async (file) => ({ name: file, blob: await attachment(file, name) })),
            )
        ).filter((file): file is { name: string; blob: Blob } => file.blob !== null);
        if (files.length === 0) return false;
        downloadBlob(
            fileNameFor(`${name.replace(/\.\w+$/, '')} attachments`, 'zip'),
            await zipOf(files),
        );
        return true;
    }
    if (kind === 'attachment') {
        const file = label.replace(/^attachment /i, '').trim();
        const blob = await attachment(file, name);
        if (!blob) return false;
        downloadBlob(file, blob);
        return true;
    }
    if (kind === 'zip' || kind === 'each') {
        const files = await thumbFiles(main, false);
        if (files.length === 0) {
            const blob = await snapshot(stage, 'image/png');
            if (blob) files.push({ name: fileNameFor(name, 'png'), blob });
        }
        if (files.length === 0) return false;
        if (kind === 'each') files.forEach((file) => downloadBlob(file.name, file.blob));
        else downloadBlob(fileNameFor(name, 'zip'), await zipOf(files));
        return true;
    }
    if (kind === 'take' || kind === 'all-takes') {
        const list = takes();
        const chosen = kind === 'take' ? list.slice(0, 1) : list;
        const files = (await Promise.all(chosen.map((take) => takeFile(name, take, stage)))).filter(
            (file): file is { name: string; blob: Blob } => Boolean(file),
        );
        if (files.length === 0) return false;
        const first = files[0];
        if (kind === 'take' && first) downloadBlob(first.name, first.blob);
        else downloadBlob(fileNameFor(name, 'zip'), await zipOf(files));
        return true;
    }
    if (kind === 'pdf') {
        const picked = thumbs(main).filter((thumb) => !/only/i.test(label) || thumb.picked);
        const elements = picked.length ? picked.map((thumb) => thumb.picture) : [stage];
        const pages: PdfPage[] = [];
        for (const page of await Promise.all(elements.map(jpegPage))) if (page) pages.push(page);
        if (pages.length === 0) return false;
        downloadBlob(fileNameFor(name, 'pdf'), pdf(pages));
        return true;
    }
    if (kind === 'docx') {
        const text = shownText(main);
        if (!text) return false;
        downloadBlob(fileNameFor(name, 'docx'), docx(text.split('\n')));
        return true;
    }
    const extension = extensionFor(label);
    const file = fileNameFor(name, extension);
    if (extension === 'csv' || extension === 'tsv') {
        const rows = tableRows(main);
        if (rows) {
            downloadText(
                file,
                `${extension === 'csv' ? csvFromRows(rows) : rows.map((row) => row.join('\t')).join('\n')}\n`,
                extension === 'csv' ? 'text/csv' : 'text/tab-separated-values',
            );
            return true;
        }
    }
    if (extension === 'svg') {
        const svg = largest(main.querySelectorAll('svg'));
        if (svg) {
            downloadText(file, new XMLSerializer().serializeToString(svg), 'image/svg+xml');
            return true;
        }
    }
    if (PICTURES.has(extension)) {
        const blob = await pictureOf(main, `image/${extension === 'jpg' ? 'jpeg' : extension}`);
        if (blob) {
            downloadBlob(file, blob);
            return true;
        }
    }
    const text = (CODE_FILES.has(extension) && sideCode(main)) || shownText(main);
    if (!text) return false;
    downloadText(PICTURES.has(extension) ? fileNameFor(name, 'txt') : file, `${text}\n`);
    return true;
}
