export const escapeHtml = (s: string) =>
    s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
    );

const BRAND = '#21804f';
const FONT = "Inter,'Segoe UI',system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif";

export interface BrandEmail {
    /**
     * The public site address (BASE_URL, no trailing slash). The header GIF loads from here, so it
     * only shows where that address serves it: set BASE_URL to the deployed domain.
     */
    origin: string;
    /** Shown by inboxes next to the subject. */
    preheader: string;
    /** Small line over the title ("JSON · Format"). */
    eyebrow: string;
    title: string;
    /** Inner HTML for the card's body (already escaped). */
    body: string;
    /** The main button, if any. */
    cta?: { label: string; href: string };
    /** Small print under the button (already escaped). */
    meta?: string;
    /** Under the card (already escaped). */
    after?: string;
    /** 520 for a link, wider for content. */
    width?: number;
}

/**
 * Every DevTools email: the logo, a card with the animated header (a GIF, the one moving image email
 * apps play; its first frame is the finished picture for apps that don't), the message, a green
 * button, and the footer. Tables and inline styles so it holds up in Gmail and Outlook alike.
 */
export function brandEmail(m: BrandEmail): string {
    const width = m.width ?? 520;
    const site = m.origin.replace(/\/+$/, '');
    const art = `${site}/email/share.gif`;
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(m.title)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(m.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9">
<tr><td align="center" style="padding:28px 12px 40px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${width}px">
    <tr><td style="padding:0 4px 16px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="width:30px;height:30px;background:${BRAND};border-radius:8px;text-align:center;vertical-align:middle;font:700 13px/30px ui-monospace,Menlo,Consolas,monospace;color:#ffffff">&gt;_</td>
        <td style="padding-left:10px;font:600 16px ${FONT};color:${BRAND}">DevTools</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
      <!-- Blocked or not yet deployed, the image's space shows as a quiet green band (no alt text, no broken icon) -->
      <img src="${escapeHtml(art)}" width="${width}" height="${Math.round((width * 150) / 480)}" alt="" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;border-radius:16px 16px 0 0;background:#eef7f1;color:#eef7f1;font-size:0">
      <div style="padding:24px 28px 28px;font:14px/1.6 ${FONT};color:#1e293b">
        <p style="margin:0 0 4px;font-size:12px;font-weight:600;letter-spacing:.02em;color:${BRAND}">${escapeHtml(m.eyebrow)}</p>
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;font-weight:700;color:#0f172a">${escapeHtml(m.title)}</h1>
        ${m.body}
        ${
            m.cta
                ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px"><tr><td style="background:${BRAND};border-radius:10px"><a href="${escapeHtml(m.cta.href)}" style="display:inline-block;padding:11px 18px;font:600 14px ${FONT};color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(m.cta.label)} &rarr;</a></td></tr></table>`
                : ''
        }
        ${m.meta ? `<p style="margin:16px 0 0;font-size:12px;color:#64748b">${m.meta}</p>` : ''}
      </div>
    </td></tr>
    ${m.after ? `<tr><td style="padding:14px 8px 0;font:11px/1.6 ${FONT};color:#94a3b8;text-align:center">${m.after}</td></tr>` : ''}
    <tr><td style="padding:22px 8px 0;font:12px/1.6 ${FONT};color:#64748b;text-align:center">
      Sent with <a href="${escapeHtml(site)}" style="color:${BRAND};font-weight:600;text-decoration:none">DevTools</a>, free developer tools that run in your browser.<br>
      <span style="color:#94a3b8">The tools run on your device: what you paste is never uploaded.</span>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

/** A quoted note from the sender, or nothing. */
export const noteBlock = (note?: string) =>
    note
        ? `<p style="margin:0 0 16px;padding:12px 14px;background:#f0f9f4;border-left:3px solid ${BRAND};border-radius:8px;white-space:pre-line;color:#334155">${escapeHtml(note)}</p>`
        : '';
