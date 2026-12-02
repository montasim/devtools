import { brandEmail, escapeHtml, noteBlock } from './layout';

export interface ContentEmail {
    /** The public site address (BASE_URL): the header GIF and footer link come from there. */
    origin: string;
    /** e.g. "Hash · Generate" */
    source: string;
    title?: string;
    note?: string;
    content: string;
}

/** The content itself as readable monospace text, in the DevTools email layout. No links to open. */
export function renderContentEmail(m: ContentEmail) {
    const name = m.title || `${m.source} result`;
    const subject = `${name} · sent from DevTools`;
    const text = [
        `${name}`,
        `Sent from DevTools (${m.source}).`,
        ...(m.note ? ['', m.note] : []),
        '',
        '----------------------------------------',
        m.content,
        '----------------------------------------',
    ].join('\n');
    const html = brandEmail({
        origin: m.origin,
        width: 640,
        preheader: `${m.source} result, sent from DevTools.`,
        eyebrow: m.source,
        title: name,
        body: `${noteBlock(m.note)}<pre style="margin:0;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0f172a;white-space:pre-wrap;word-break:break-word">${escapeHtml(m.content)}</pre>`,
        after: 'Someone used DevTools to send you this. Nothing was stored.',
    });
    return { subject, text, html };
}
