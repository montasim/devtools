import { htmlToMarkdown } from '@/lib/markdown';

const OPTIONS = {
    className: 'docx',
    inWrapper: true,
    breakPages: true,
    useBase64URL: true,
    renderComments: false,
    renderChanges: false,
};

export async function renderWord(file: Blob, body: HTMLElement, styles: HTMLElement) {
    const { renderAsync } = await import('docx-preview');
    body.replaceChildren();
    styles.replaceChildren();
    await renderAsync(file, body, styles, OPTIONS);
    return [...body.querySelectorAll<HTMLElement>('section.docx')];
}

export const WORD_FRAME_CSS = `
:host { display: block; }
.docx-wrapper { background: transparent !important; padding: 0 !important; gap: 16px; }
.docx-wrapper > section.docx { margin: 0 !important; box-shadow: 0 2px 10px rgb(0 0 0 / 0.15) !important; }
`;

export function wordHtmlForMarkdown(root: ParentNode) {
    const copy = document.createElement('div');
    for (const section of root.querySelectorAll('section.docx article'))
        copy.append(section.cloneNode(true));
    for (const paragraph of copy.querySelectorAll('p')) {
        const heading = /(?:^|_)(?:heading|title)(\d?)\b/i.exec(paragraph.className);
        const listed = /docx-num-/.test(paragraph.className);
        if (!heading && !listed) continue;
        const tag = heading ? `h${Math.min(6, Number(heading[1] || 1))}` : 'li';
        const replaced = document.createElement(tag);
        replaced.append(...paragraph.childNodes);
        if (listed && !heading) {
            const list = document.createElement('ul');
            list.append(replaced);
            paragraph.replaceWith(list);
        } else paragraph.replaceWith(replaced);
    }
    return copy.innerHTML.replace(/<\/ul>\s*<ul>/g, '');
}

export async function wordMarkdown(file: Blob) {
    const body = document.createElement('div');
    const styles = document.createElement('div');
    await renderWord(file, body, styles);
    return htmlToMarkdown(wordHtmlForMarkdown(body));
}
