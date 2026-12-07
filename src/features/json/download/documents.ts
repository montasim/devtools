import { SCROLLBAR_CSS } from '@/lib/scrollbar-css';
import { defaultTreeAdapter as tree, parseFragment, type DefaultTreeAdapterTypes } from 'parse5';

import { type Change, escapeHtml, highlight, type Language } from '../engine';

/** Colours shared by HTML pages, images and Word (same as the result pane). */
export const TOKEN_COLOURS: Record<string, string> = {
    'tok-key': '#1d4ed8',
    'tok-str': '#15803d',
    'tok-num': '#b45309',
    'tok-bool': '#7c3aed',
    'tok-null': '#be123c',
    'tok-punc': '#64748b',
};
export const INK = '#1e293b';

export interface Run {
    text: string;
    color: string;
}

/** Each line of the coloured result as runs of text + colour (for images and Word). */
export function colouredLines(text: string, language: Language): Run[][] {
    return highlight(text, language)
        .split('\n')
        .map((line) => {
            const runs: Run[] = [];
            const walk = (node: DefaultTreeAdapterTypes.ChildNode, color: string) => {
                if (tree.isTextNode(node)) {
                    if (node.value) runs.push({ text: node.value.replace(/\t/g, '  '), color });
                } else if (tree.isElementNode(node)) {
                    const classes =
                        node.attrs.find(({ name }) => name === 'class')?.value.split(/\s+/) ?? [];
                    const token = classes.find((item) => Object.hasOwn(TOKEN_COLOURS, item));
                    node.childNodes.forEach((child) =>
                        walk(child, token ? TOKEN_COLOURS[token] : color),
                    );
                }
            };
            parseFragment(line).childNodes.forEach((node) => walk(node, INK));
            return runs;
        });
}

const stamp = () =>
    new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function page(title: string, body: string, extraCss = '') {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>body{margin:0;background:#f8fafc;color:${INK};font:14px/1.5 Inter,system-ui,-apple-system,Segoe UI,sans-serif}main{max-width:960px;margin:0 auto;padding:32px 24px}
h1{font-size:20px;margin:0}p.meta{margin:4px 0 20px;color:#64748b;font-size:12px}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}
pre{margin:0;padding:16px 0;font:13px/1.7 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;overflow:auto}.ln{display:inline-block;width:3em;padding-right:1em;text-align:right;color:#94a3b8;user-select:none}
${Object.entries(TOKEN_COLOURS)
    .map(([k, c]) => `.${k}{color:${c}}`)
    .join('')}${extraCss}
@media print{body{background:#fff}main{padding:0}.card{border:none}pre{white-space:pre-wrap;overflow:visible}}${SCROLLBAR_CSS}</style></head><body><main>${body}</main></body></html>`;
}

/** A standalone, coloured page of the result. */
export function codePage(text: string, language: Language, title: string, filename: string) {
    const lines = highlight(text, language)
        .split('\n')
        .map((l, i) => `<span class="ln">${i + 1}</span>${l}`)
        .join('\n');
    return page(
        `${title} · ${filename}`,
        `<h1>${escapeHtml(title)} result</h1><p class="meta">${escapeHtml(filename)} · made with DevTools · ${stamp()}</p><div class="card"><pre>${lines}</pre></div>`,
    );
}

/** A picture (SVG markup) on a page, for the HTML and PDF downloads of an image result. */
export function imagePage(svg: string, title: string, filename: string) {
    return page(
        `${title} · ${filename}`,
        `<h1>${escapeHtml(title)}</h1><p class="meta">${escapeHtml(filename)} · made with DevTools · ${stamp()}</p><div class="card" style="text-align:center">${svg}</div>`,
        '.card svg{max-width:100%;height:auto}',
    );
}

const TONE: Record<Change['kind'], [string, string, string]> = {
    added: ['#effaf3', '#1c6642', 'Added'],
    removed: ['#fff1f2', '#be123c', 'Removed'],
    changed: ['#fffbeb', '#b45309', 'Changed'],
    moved: ['#f0f9ff', '#0369a1', 'Reordered'],
};

/** A readable report of a Compare. */
export function compareReportPage(changes: Change[]) {
    const counts = changes.reduce<Partial<Record<Change['kind'], number>>>(
        (m, c) => ((m[c.kind] = (m[c.kind] ?? 0) + 1), m),
        {},
    );
    const val = (v: unknown) => `<code>${escapeHtml(JSON.stringify(v))}</code>`;
    const rows = changes
        .map(
            (c) =>
                `<tr style="box-shadow:inset 4px 0 ${TONE[c.kind][1]}"><td><span class="pill" style="background:${TONE[c.kind][0]};color:${TONE[c.kind][1]}">${TONE[c.kind][2]}</span></td><td><code>${escapeHtml(c.path)}</code></td><td>${c.kind === 'added' || c.kind === 'moved' ? '' : val(c.from)}</td><td>${c.kind === 'removed' || c.kind === 'moved' ? '' : val(c.to)}</td></tr>`,
        )
        .join('');
    const chips = (Object.keys(counts) as Change['kind'][])
        .map(
            (k) =>
                `<span class="pill" style="background:${TONE[k][0]};color:${TONE[k][1]}">${counts[k]} ${TONE[k][2].toLowerCase()}</span>`,
        )
        .join(' ');
    return page(
        'Compare report',
        `<h1>Compare report</h1><p class="meta">${changes.length} difference${changes.length === 1 ? '' : 's'} · made with DevTools · ${stamp()}</p><p>${chips}</p><div class="card"><table><thead><tr><th>Change</th><th>Path</th><th>Before</th><th>After</th></tr></thead><tbody>${rows}</tbody></table></div>`,
        'table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;font-weight:600;color:#475569;background:#f8fafc;padding:10px 14px;border-bottom:1px solid #e2e8f0}td{padding:10px 14px;border-top:1px solid #f1f5f9;vertical-align:top}code{font:12px "JetBrains Mono",ui-monospace,monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px}.pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600}',
    );
}

/** PDF: the same page through the browser's print dialog ("Save as PDF"). */
export function printHtml(html: string) {
    const f = Object.assign(document.createElement('iframe'), { title: 'Print' });
    Object.assign(f.style, {
        position: 'fixed',
        right: '0',
        bottom: '0',
        width: '0',
        height: '0',
        border: '0',
    });
    document.body.appendChild(f);
    const doc = f.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
        f.contentWindow?.focus();
        f.contentWindow?.print();
        window.setTimeout(() => f.remove(), 1000);
    }, 150);
}
