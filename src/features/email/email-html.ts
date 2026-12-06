const ALLOWED = new Set(
    'address b blockquote br caption code dd del div dl dt em h1 h2 h3 h4 h5 h6 hr i li ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul'.split(
        ' ',
    ),
);
const DROP = new Set(
    'audio button embed form iframe img input link math meta object picture script select source style svg template textarea video'.split(
        ' ',
    ),
);

/** Parse inside an inert template. Only fresh formatting elements and text enter the preview. */
export function emailPreview(html: string) {
    const source = document.createElement('template');
    source.innerHTML = html.slice(0, 250_000);
    const output = document.createElement('div');
    const copy = (from: Node, to: Node, depth: number) => {
        if (depth > 64) return;
        for (const child of from.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                to.appendChild(document.createTextNode(child.textContent ?? ''));
            } else if (child instanceof Element && !DROP.has(child.localName)) {
                const tag = ALLOWED.has(child.localName)
                    ? document.createElement(child.localName)
                    : null;
                if (tag) to.appendChild(tag);
                copy(child, tag ?? to, depth + 1);
            }
        }
    };
    copy(source.content, output, 0);
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;">' +
        '<style>:root{color-scheme:light dark}body{margin:1rem;font:14px/1.55 system-ui;overflow-wrap:anywhere}pre{white-space:pre-wrap}table{max-width:100%;border-collapse:collapse}td,th{padding:.25em}</style>' +
        '</head><body>' +
        output.innerHTML +
        '</body></html>'
    );
}
