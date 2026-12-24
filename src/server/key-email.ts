import { escapeHtml } from '@/lib/markdown';

const BRAND = '#21804f';
const FONT = "Inter,'Segoe UI',system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif";

export function keyEmail({ url, name, minutes }: { url: string; name: string; minutes: number }) {
    const asked = 'Someone (hopefully you) asked for a DevTools API key named';
    const once = `The link works once, for ${minutes} minutes. The key is shown once: copy it then.`;
    const ignore = 'Didn’t ask for this? Ignore this email and no key is made.';
    const href = escapeHtml(url);
    return {
        subject: 'Confirm your DevTools API key',
        text: `${asked} "${name}".\n\nOpen this link to confirm and see the key: ${url}\n\n${once}\n${ignore}`,
        html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm your API key</title></head><body style="margin:0;background:#f1f5f9"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px"><tr><td style="padding:0 4px 16px;font:600 16px ${FONT};color:${BRAND}">DevTools</td></tr><tr><td style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px 28px 28px;font:14px/1.6 ${FONT};color:#1e293b"><h1 style="margin:0 0 12px;font-size:20px;color:#0f172a">Confirm your API key</h1><p style="margin:0 0 20px">${asked} <strong>${escapeHtml(name)}</strong>. Open the link to confirm your address and see the key.</p><a href="${href}" style="display:inline-block;padding:11px 18px;background:${BRAND};border-radius:10px;color:#fff;font-weight:600;text-decoration:none">Confirm and show the key</a><p style="margin:16px 0 0;font-size:12px;color:#64748b">${once} ${ignore}</p><p style="margin:12px 0 0;font-size:11px;color:#64748b;word-break:break-all">Button not working? Paste this into your browser:<br>${href}</p></td></tr></table></td></tr></table></body></html>`,
    };
}

console.assert(
    !keyEmail({ url: 'https://x.test/#a', name: '<b>', minutes: 30 }).html.includes('<b>'),
    'a key’s name can’t add HTML to the email',
);
