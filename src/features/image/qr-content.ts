/**
 * What a QR code's text is: a link, Wi-Fi details, a contact card, a 2FA setup (otpauth://), an
 * email address, a phone number, or plain text. Pure, so it can be checked outside the browser.
 */

export type QrKind = 'link' | 'wifi' | 'contact' | 'otp' | 'email' | 'phone' | 'text';

export interface QrRow {
    label: string;
    value: string;
    /** A password or 2FA secret: hidden behind the eye, never saved or shared. */
    secret?: boolean;
}

export interface QrContent {
    kind: QrKind;
    title: string;
    rows: QrRow[];
    /** The 2FA secret of an otpauth:// code (for the Authenticator tool). */
    otpSecret?: string;
    /** Its settings, as otpauth:// writes them (defaults filled in). */
    otpOptions?: { digits: string; period: string; algorithm: string };
}

/** Split `KEY:value;KEY:value` (Wi-Fi and MECARD), where \; \, \: and \\ are escapes. */
function fields(body: string): [string, string][] {
    const out: [string, string][] = [];
    let cur = '';
    for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === '\\' && i + 1 < body.length) cur += body[++i];
        else if (ch === ';') {
            if (cur) out.push(splitKey(cur));
            cur = '';
        } else cur += ch;
    }
    if (cur) out.push(splitKey(cur));
    return out;
}
const splitKey = (s: string): [string, string] => {
    const i = s.indexOf(':');
    return i < 0 ? [s.toUpperCase(), ''] : [s.slice(0, i).toUpperCase(), s.slice(i + 1)];
};

const WIFI_SECURITY: Record<string, string> = {
    WPA: 'WPA/WPA2',
    WPA2: 'WPA2',
    WPA3: 'WPA3',
    SAE: 'WPA3',
    WEP: 'WEP',
    NOPASS: 'None (open)',
    '': 'None (open)',
};

function vcard(text: string): QrRow[] {
    const rows: QrRow[] = [];
    const labels: Record<string, string> = {
        FN: 'Name',
        ORG: 'Organisation',
        TITLE: 'Job title',
        TEL: 'Phone',
        EMAIL: 'Email',
        URL: 'Website',
        ADR: 'Address',
        NOTE: 'Note',
    };
    for (const line of text.split(/\r?\n/)) {
        const i = line.indexOf(':');
        if (i < 0) continue;
        const key = line.slice(0, i).split(';')[0].toUpperCase();
        const value = line
            .slice(i + 1)
            .replace(/\\([,;\\])/g, '$1')
            .replace(/\\n/gi, ', ')
            .replace(/^;+|;+$/g, '')
            .replace(/;+/g, ', ');
        if (labels[key] && value) rows.push({ label: labels[key], value });
    }
    return rows;
}

export function describeQr(text: string): QrContent {
    const t = text.trim();
    if (/^WIFI:/i.test(t)) {
        const f = Object.fromEntries(fields(t.slice(5)));
        const rows: QrRow[] = [
            { label: 'Network', value: f.S ?? '' },
            { label: 'Security', value: WIFI_SECURITY[(f.T ?? '').toUpperCase()] ?? f.T },
        ];
        if (f.P) rows.push({ label: 'Password', value: f.P, secret: true });
        if (/^true$/i.test(f.H ?? '')) rows.push({ label: 'Hidden network', value: 'Yes' });
        return { kind: 'wifi', title: 'Wi-Fi network', rows };
    }
    if (/^otpauth:\/\//i.test(t)) {
        try {
            const u = new URL(t);
            const label = decodeURIComponent(u.pathname.replace(/^\//, ''));
            const q = u.searchParams;
            const secret = (q.get('secret') ?? '').replace(/\s+/g, '').toUpperCase();
            const rows: QrRow[] = [
                { label: 'Type', value: u.hostname.toUpperCase() },
                { label: 'Account', value: label.includes(':') ? label.split(':')[1] : label },
                {
                    label: 'Issuer',
                    value: q.get('issuer') ?? (label.includes(':') ? label.split(':')[0] : ''),
                },
                { label: 'Secret', value: secret, secret: true },
                { label: 'Digits', value: q.get('digits') ?? '6' },
                { label: 'Period', value: `${q.get('period') ?? '30'} s` },
                { label: 'Algorithm', value: q.get('algorithm') ?? 'SHA1' },
            ];
            return {
                kind: 'otp',
                title: '2FA setup',
                rows: rows.filter((r) => r.value),
                otpSecret: secret || undefined,
                otpOptions: {
                    digits: q.get('digits') ?? '6',
                    period: q.get('period') ?? '30',
                    algorithm: (q.get('algorithm') ?? 'SHA1').toUpperCase(),
                },
            };
        } catch {
            // Not a URL after all: plain text below
        }
    }
    if (/^BEGIN:VCARD/i.test(t)) return { kind: 'contact', title: 'Contact card', rows: vcard(t) };
    if (/^MECARD:/i.test(t)) {
        const labels: Record<string, string> = {
            N: 'Name',
            ORG: 'Organisation',
            TEL: 'Phone',
            EMAIL: 'Email',
            URL: 'Website',
            ADR: 'Address',
            NOTE: 'Note',
        };
        const rows = fields(t.slice(7))
            .filter(([k, v]) => labels[k] && v)
            .map(([k, v]) => ({ label: labels[k], value: k === 'N' ? v.replace(',', ' ') : v }));
        return { kind: 'contact', title: 'Contact card', rows };
    }
    if (/^mailto:/i.test(t)) {
        const [addr, query = ''] = t.slice(7).split('?');
        const q = new URLSearchParams(query);
        const rows: QrRow[] = [{ label: 'To', value: decodeURIComponent(addr) }];
        if (q.get('subject')) rows.push({ label: 'Subject', value: q.get('subject')! });
        if (q.get('body')) rows.push({ label: 'Message', value: q.get('body')! });
        return { kind: 'email', title: 'Email', rows };
    }
    if (/^(tel|sms):/i.test(t))
        return {
            kind: 'phone',
            title: /^sms/i.test(t) ? 'Text message' : 'Phone number',
            rows: [{ label: 'Number', value: t.replace(/^(tel|sms):/i, '').split(/[?:]/)[0] }],
        };
    if (/^https?:\/\/\S+$/i.test(t)) {
        const u = new URL(t);
        return {
            kind: 'link',
            title: 'Link',
            rows: [
                { label: 'Site', value: u.host },
                { label: 'Address', value: t },
            ],
        };
    }
    return { kind: 'text', title: 'Text', rows: [] };
}

/** The decoded text as it is safe to keep: secrets replaced. */
export function withoutSecrets(text: string, content: QrContent): string {
    if (content.kind === 'wifi')
        return text.replace(/(^\s*WIFI:|;)(P:)(?:\\.|[^;\\])*/gi, '$1$2••••••');
    if (content.kind === 'otp') return text.replace(/([?&]secret=)[^&#]*/gi, '$1••••••');
    return text;
}
