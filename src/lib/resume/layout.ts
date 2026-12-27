import type { Block, Sheet } from '@/lib/resume/build';
import { loadFonts, type Face } from '@/lib/resume/fonts';
import { PAGE_CSS } from '@/lib/resume/page-css';

export const FRAME_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data: blob:"><style>${PAGE_CSS}</style></head><body></body></html>`;

const BOTTOM = 46;
const MOST_PAGES = 40;

type Page = { root: HTMLElement; main: HTMLElement; side?: HTMLElement };

function newPage(doc: Document, sheet: Sheet, isFirst: boolean): Page {
    const make = (name: string, parent: HTMLElement) => {
        const made = doc.createElement('div');
        made.className = name;
        parent.append(made);
        return made;
    };
    const root = make(`page ${sheet.classes}${isFirst ? '' : ' next'}`, doc.body);
    root.setAttribute(
        'style',
        `${sheet.vars};width:${sheet.size.width}px;height:${sheet.size.height}px`,
    );
    if (sheet.side && /aside-(tint|dark)/.test(sheet.classes)) make('back', root);
    if (isFirst && !sheet.headInMain) make('head', root).innerHTML = sheet.head;
    const cols = make('cols', root);
    const main = make('main', cols);
    if (isFirst && sheet.headInMain) make('head', main).innerHTML = sheet.head;
    return { root, main, ...(sheet.side ? { side: make('side', cols) } : {}) };
}

function newBlock(doc: Document, block: Block) {
    const made = doc.createElement('div');
    made.className = `block ${block.kind
        .split(' ')
        .map((one) => `b-${one}`)
        .join(' ')}`;
    if (block.next) made.dataset.next = '';
    made.innerHTML = `<div class="in">${block.html}</div>`;
    return made;
}

function cutTall(block: HTMLElement, limit: number) {
    const doc = block.ownerDocument;
    const walker = doc.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const range = doc.createRange();
    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        for (const { index, 0: word } of node.data.matchAll(/\S+/g)) {
            range.setStart(node, index);
            range.setEnd(node, index + word.length);
            if (range.getBoundingClientRect().bottom <= limit) continue;
            range.setStart(node, index);
            range.setEndAfter(block.lastChild ?? block);
            const rest = block.cloneNode(false) as HTMLElement;
            rest.append(range.extractContents());
            return rest;
        }
    }
    return undefined;
}

function fill(blocks: Block[], doc: Document, boxAt: (page: number) => HTMLElement) {
    let page = 0;
    const limitAt = (box: HTMLElement) =>
        (box.closest('.page')?.getBoundingClientRect().bottom ?? 0) - BOTTOM + 0.5;
    const isOver = (made: HTMLElement) =>
        made.getBoundingClientRect().bottom > limitAt(made.parentElement ?? made);
    for (const block of blocks) {
        let made: HTMLElement = newBlock(doc, block);
        boxAt(page).append(made);
        if (!isOver(made)) continue;
        const moved = [made];
        let before = made.previousElementSibling as HTMLElement | null;
        while (before?.dataset.next !== undefined) {
            moved.unshift(before);
            before = before.previousElementSibling as HTMLElement | null;
        }
        if (before && page < MOST_PAGES) {
            page += 1;
            boxAt(page).append(...moved);
        }
        while (isOver(made) && page < MOST_PAGES) {
            const rest = cutTall(made, limitAt(boxAt(page)));
            if (!rest || !made.textContent.trim()) break;
            page += 1;
            boxAt(page).append(rest);
            made = rest;
        }
    }
}

export async function drawResume(doc: Document, sheet: Sheet, isCurrent = () => true) {
    const faces: Face[] = await loadFonts(doc, sheet.vars);
    if (!isCurrent()) return undefined;
    doc.body.replaceChildren();
    doc.documentElement.lang = 'en';
    const pages = [newPage(doc, sheet, true)];
    const pageAt = (at: number) => {
        while (pages.length <= at) pages.push(newPage(doc, sheet, false));
        return pages[at] as Page;
    };
    fill(sheet.main, doc, (at) => pageAt(at).main);
    if (sheet.side) fill(sheet.side, doc, (at) => pageAt(at).side as HTMLElement);
    return { pages: pages.map((page) => page.root), faces };
}
