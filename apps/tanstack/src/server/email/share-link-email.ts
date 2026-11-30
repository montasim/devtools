const escapeHtml = (s: string) =>
    s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
    );

export interface ShareLinkEmail {
    url: string;
    title: string | null;
    taskLabel: string;
    expiresAt: Date | null;
    protectedByPassword: boolean;
    note?: string;
}

/** Plain, readable email (HTML + text) with the shared link. No tracking, no images. */
export function renderShareLinkEmail(m: ShareLinkEmail) {
    const name = m.title || `A JSON ${m.taskLabel.toLowerCase()} result`;
    const expiry = m.expiresAt
        ? `The link expires on ${m.expiresAt.toUTCString().replace(' GMT', ' UTC')}.`
        : 'The link does not expire.';
    const pw = m.protectedByPassword
        ? 'It is password-protected — ask the sender for the password.'
        : '';
    const subject = `${name} — shared with you on DevTools`;
    const text = [
        `Someone shared "${name}" with you on DevTools.`,
        m.note ? `\nNote: ${m.note}\n` : '',
        `Open it: ${m.url}`,
        '',
        expiry,
        pw,
        '',
        'It opens as a read-only copy; nothing you do there changes the original.',
    ]
        .filter((l) => l !== undefined)
        .join('\n');
    const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font:14px/1.6 Inter,system-ui,sans-serif;color:#1e293b">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px">
    <p style="margin:0 0 4px;font-size:12px;color:#64748b">DevTools · JSON ${escapeHtml(m.taskLabel)}</p>
    <h1 style="margin:0 0 12px;font-size:18px">${escapeHtml(name)}</h1>
    <p style="margin:0 0 16px">Someone shared this with you. It opens as a read-only copy.</p>
    ${m.note ? `<p style="margin:0 0 16px;padding:12px 14px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;white-space:pre-line">${escapeHtml(m.note)}</p>` : ''}
    <a href="${escapeHtml(m.url)}" style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#0f172a;text-decoration:none;font-weight:600">Open the shared link</a>
    <p style="margin:16px 0 0;font-size:12px;color:#64748b">${escapeHtml(expiry)} ${escapeHtml(pw)}</p>
  </div>
  <p style="margin:16px 0 0;font-size:11px;color:#94a3b8;text-align:center">Or paste this address into your browser: ${escapeHtml(m.url)}</p>
</div></body></html>`;
    return { subject, text, html };
}
