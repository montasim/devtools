import { brandEmail, escapeHtml } from './layout';

export interface ApiKeyEmail {
    /** The public site address (BASE_URL). */
    origin: string;
    /** The one-time link that makes the key and shows it. */
    url: string;
    /** What the key was named when it was asked for. */
    name: string;
    minutes: number;
}

/** The link that confirms the address and shows the new API key once (the key is never emailed). */
export function renderApiKeyEmail(m: ApiKeyEmail) {
    const subject = 'Confirm your DevTools API key';
    const text = [
        `Someone (hopefully you) asked for a DevTools API key named "${m.name}".`,
        '',
        `Open this link to confirm and see the key: ${m.url}`,
        '',
        `The link works once, for ${m.minutes} minutes. The key is shown once: copy it then.`,
        'Didn’t ask for this? Ignore this email and no key is made.',
    ].join('\n');
    const html = brandEmail({
        origin: m.origin,
        preheader: `Confirm your address to get the API key "${m.name}".`,
        eyebrow: 'DevTools API',
        title: 'Confirm your API key',
        body: `<p style="margin:0 0 16px">Someone (hopefully you) asked for a DevTools API key named <strong>${escapeHtml(m.name)}</strong>. Open the link to confirm your address and see the key.</p>`,
        cta: { label: 'Confirm and show the key', href: m.url },
        meta: escapeHtml(
            `The link works once, for ${m.minutes} minutes. The key is shown once: copy it then. Didn’t ask for this? Ignore this email and no key is made.`,
        ),
        after: `Button not working? Paste this into your browser:<br><a href="${escapeHtml(m.url)}" style="color:#64748b">${escapeHtml(m.url)}</a>`,
    });
    return { subject, text, html };
}
