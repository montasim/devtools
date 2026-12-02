import { brandEmail, escapeHtml, noteBlock } from './layout';

export interface ShareLinkEmail {
    /** The public site address (BASE_URL): the header GIF and footer link come from there. */
    origin: string;
    url: string;
    title: string | null;
    taskLabel: string;
    expiresAt: Date | null;
    protectedByPassword: boolean;
    note?: string;
}

/** The shared link, in the DevTools email layout (HTML) and as plain text. */
export function renderShareLinkEmail(m: ShareLinkEmail) {
    const name = m.title || `A ${m.taskLabel.toLowerCase()} result`;
    const expiry = m.expiresAt
        ? `The link expires on ${m.expiresAt.toUTCString().replace(' GMT', ' UTC')}.`
        : 'The link does not expire.';
    const pw = m.protectedByPassword
        ? 'It is password-protected: ask the sender for the password.'
        : '';
    const subject = `${name} · shared with you on DevTools`;
    const text = [
        `Someone shared "${name}" with you on DevTools.`,
        m.note ? `\nNote: ${m.note}\n` : '',
        `Open it: ${m.url}`,
        '',
        expiry,
        pw,
        '',
        'It opens as a read-only copy; nothing you do there changes the original.',
    ].join('\n');
    const html = brandEmail({
        origin: m.origin,
        preheader: `Someone shared "${name}" with you. It opens as a read-only copy.`,
        eyebrow: `Shared with you · ${m.taskLabel}`,
        title: name,
        body: `<p style="margin:0 0 16px">Someone shared this with you on DevTools. It opens as a read-only copy, so nothing you do there changes the original.</p>${noteBlock(m.note)}`,
        cta: { label: 'Open the shared link', href: m.url },
        meta: `${escapeHtml(expiry)}${pw ? ` ${escapeHtml(pw)}` : ''}`,
        after: `Button not working? Paste this into your browser:<br><a href="${escapeHtml(m.url)}" style="color:#64748b">${escapeHtml(m.url)}</a>`,
    });
    return { subject, text, html };
}
