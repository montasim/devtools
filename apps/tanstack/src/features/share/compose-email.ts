/**
 * "Send from your own email": a ready-made draft (subject + body) and the compose links that open it in
 * Gmail, Outlook on the web or the computer's default mail app. Nothing is sent by DevTools — the person
 * reviews the draft in their own mailbox and sends it themselves.
 */

export type MailProvider = 'gmail' | 'outlook' | 'mailto';

export interface LinkDraftInput {
    url: string;
    title: string | null;
    taskLabel: string;
    /** ISO date, or null when the link never expires. */
    expiresAt: string | null;
    protectedByPassword: boolean;
    note?: string;
}

export interface Draft {
    to: string;
    subject: string;
    body: string;
}

const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };

/** First-person wording: the person sends it from their own address. */
export function linkDraft(m: LinkDraftInput, to = ''): Draft {
    const name = m.title || `a JSON ${m.taskLabel.toLowerCase()} result`;
    const lines = [
        'Hi,',
        '',
        `I'm sharing ${m.title ? `"${m.title}"` : name} with you on DevTools:`,
        m.url,
        ...(m.note?.trim() ? ['', m.note.trim()] : []),
        '',
        m.expiresAt
            ? `The link works until ${new Date(m.expiresAt).toLocaleString(undefined, WHEN)}.`
            : "The link doesn't expire.",
        ...(m.protectedByPassword
            ? ["It's password-protected — I'll send you the password separately."]
            : []),
        'It opens as a read-only copy.',
    ];
    return {
        to: to.trim(),
        subject: m.title ? `${m.title} — shared with you` : 'Shared with you on DevTools',
        body: lines.join('\n'),
    };
}

const q = (params: Record<string, string>) =>
    Object.entries(params)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join('&');

/** The address that opens a filled-in draft for the chosen provider. */
export function composeUrl(provider: MailProvider, d: Draft): string {
    switch (provider) {
        case 'gmail':
            return `https://mail.google.com/mail/?view=cm&fs=1&${q({ to: d.to, su: d.subject, body: d.body })}`;
        case 'outlook':
            return `https://outlook.live.com/mail/0/deeplink/compose?${q({ to: d.to, subject: d.subject, body: d.body })}`;
        case 'mailto':
            return `mailto:${encodeURIComponent(d.to)}?${q({ subject: d.subject, body: d.body })}`;
    }
}

/** The content itself as a draft: an optional note, then the text. */
export function contentDraft(
    m: { source: string; title?: string; note?: string; text: string },
    to = '',
): Draft {
    return {
        to: to.trim(),
        subject: m.title?.trim() || `${m.source} result`,
        body: [...(m.note?.trim() ? [m.note.trim(), ''] : []), m.text].join('\n'),
    };
}

/**
 * Longest compose address each service reliably opens. A longer draft gets cut off or refused,
 * so the button says so instead.
 */
export const COMPOSE_LIMIT: Record<MailProvider, number> = {
    gmail: 8000,
    outlook: 8000,
    mailto: 2000,
};
