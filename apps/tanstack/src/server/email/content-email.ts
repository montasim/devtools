const escapeHtml = (s: string) =>
    s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
    );

export interface ContentEmail {
    /** e.g. "Hash · Generate" */
    source: string;
    title?: string;
    note?: string;
    content: string;
}

/** The content itself, as readable monospace text (HTML + plain). No tracking, no images, no links. */
export function renderContentEmail(m: ContentEmail) {
    const name = m.title || `${m.source} result`;
    const subject = `${name} — sent from DevTools`;
    const text = [
        `${name}`,
        `Sent from DevTools (${m.source}).`,
        ...(m.note ? ['', m.note] : []),
        '',
        '----------------------------------------',
        m.content,
        '----------------------------------------',
    ].join('\n');
    const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font:14px/1.6 Inter,system-ui,sans-serif;color:#1e293b">
<div style="max-width:720px;margin:0 auto;padding:32px 20px">
  <div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px">
    <p style="margin:0 0 4px;font-size:12px;color:#64748b">DevTools · ${escapeHtml(m.source)}</p>
    <h1 style="margin:0 0 12px;font-size:18px">${escapeHtml(name)}</h1>
    ${m.note ? `<p style="margin:0 0 16px;padding:12px 14px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;white-space:pre-line">${escapeHtml(m.note)}</p>` : ''}
    <pre style="margin:0;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word">${escapeHtml(m.content)}</pre>
  </div>
  <p style="margin:16px 0 0;font-size:11px;color:#94a3b8;text-align:center">Someone used DevTools to send you this. Nothing was stored.</p>
</div></body></html>`;
    return { subject, text, html };
}
