export type MailPart = { name: string; type: string; bytes: Uint8Array };

export type Mail = {
    headers: string[];
    from: string;
    to: string;
    date: string;
    subject: string;
    messageId: string;
    contentType: string;
    text: string;
    attachments: MailPart[];
    size: number;
};

function binary(bytes: Uint8Array) {
    let text = '';
    for (let at = 0; at < bytes.length; at += 0x8000)
        text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    return text;
}

function decoderFor(charset: string) {
    try {
        return new TextDecoder(charset || 'utf-8');
    } catch {
        return new TextDecoder('utf-8');
    }
}

function base64(text: string) {
    const clean = text.replace(/[^A-Za-z0-9+/=]/g, '');
    const binary = atob(clean);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function quotedPrintable(text: string) {
    const joined = text.replace(/=\r?\n/g, '');
    const bytes: number[] = [];
    for (let index = 0; index < joined.length; index += 1) {
        const char = joined[index] ?? '';
        const hex = joined.slice(index + 1, index + 3);
        if (char === '=' && /^[0-9A-F]{2}$/i.test(hex)) {
            bytes.push(Number.parseInt(hex, 16));
            index += 2;
        } else bytes.push(char.charCodeAt(0) & 0xff);
    }
    return Uint8Array.from(bytes);
}

export function decodeWords(value: string) {
    return value.replace(
        /=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi,
        (_, charset: string, mode: string, data: string) =>
            decoderFor(charset).decode(
                mode.toUpperCase() === 'B'
                    ? base64(data)
                    : quotedPrintable(data.replace(/_/g, ' ')),
            ),
    );
}

console.assert(decodeWords('=?utf-8?B?SGVsbG8gw6k=?=') === 'Hello é', 'encoded words decode');

function split(raw: string) {
    const at = raw.search(/\r?\n\r?\n/);
    const head = at < 0 ? raw : raw.slice(0, at);
    const body = at < 0 ? '' : raw.slice(at).replace(/^\r?\n\r?\n/, '');
    const lines = head.split(/\r?\n/);
    const unfolded: string[] = [];
    for (const line of lines) {
        if (/^\s/.test(line) && unfolded.length) unfolded[unfolded.length - 1] += ` ${line.trim()}`;
        else if (line) unfolded.push(line);
    }
    const fields = new Map<string, string>();
    for (const line of unfolded) {
        const colon = line.indexOf(':');
        if (colon > 0) {
            const key = line.slice(0, colon).trim().toLowerCase();
            if (!fields.has(key)) fields.set(key, line.slice(colon + 1).trim());
        }
    }
    return { lines: head.split(/\r?\n/).filter(Boolean), fields, body };
}

function param(value: string, name: string) {
    const match = new RegExp(`${name}\\*?=(?:"([^"]*)"|([^;\\s]*))`, 'i').exec(value);
    const found = match?.[1] ?? match?.[2] ?? '';
    const extended = /^([^']*)'[^']*'(.*)$/.exec(found);
    return extended ? decodeURIComponent(extended[2] ?? '') : decodeWords(found);
}

function bodyBytes(body: string, encoding: string) {
    if (encoding === 'base64') return base64(body);
    if (encoding === 'quoted-printable') return quotedPrintable(body);
    return Uint8Array.from(body, (char) => char.charCodeAt(0) & 0xff);
}

function walk(raw: string, found: { text: string; html: string; attachments: MailPart[] }) {
    const { fields, body } = split(raw);
    const type = fields.get('content-type') ?? 'text/plain';
    const mime = type.split(';')[0]?.trim().toLowerCase() ?? 'text/plain';
    const encoding = (fields.get('content-transfer-encoding') ?? '').trim().toLowerCase();
    const disposition = fields.get('content-disposition') ?? '';
    if (mime.startsWith('multipart/')) {
        const boundary = param(type, 'boundary');
        if (!boundary) return;
        const parts = body.split(
            new RegExp(
                `\\r?\\n?--${boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:--)?[^\\n]*\\n`,
            ),
        );
        parts.slice(1).forEach((part) => part.trim() && walk(part, found));
        return;
    }
    const name = param(disposition, 'filename') || param(type, 'name');
    const bytes = bodyBytes(body, encoding);
    if (name || /^attachment/i.test(disposition)) {
        found.attachments.push({
            name: name || `attachment-${found.attachments.length + 1}`,
            type: mime,
            bytes,
        });
        return;
    }
    const text = decoderFor(param(type, 'charset')).decode(bytes);
    if (mime === 'text/plain' && !found.text) found.text = text;
    else if (mime === 'text/html' && !found.html) found.html = text;
}

export function htmlText(html: string) {
    return html
        .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export function parseEml(bytes: Uint8Array): Mail | null {
    const raw = binary(bytes);
    const { lines, fields } = split(raw);
    if (!fields.has('from') && !fields.has('subject') && !fields.has('content-type')) return null;
    const found = { text: '', html: '', attachments: [] as MailPart[] };
    walk(raw, found);
    const header = (key: string) => decodeWords(fields.get(key) ?? '');
    return {
        headers: lines,
        from: header('from'),
        to: header('to'),
        date: header('date'),
        subject: header('subject'),
        messageId: header('message-id'),
        contentType: (fields.get('content-type') ?? 'text/plain').split(';')[0] ?? 'text/plain',
        text: (found.text || htmlText(found.html)).replace(/\r\n/g, '\n').trim(),
        attachments: found.attachments,
        size: bytes.length,
    };
}

export function safeHtml(mail: Mail) {
    const escape = (value: string) =>
        value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = [
        ['From', mail.from],
        ['To', mail.to],
        ['Date', mail.date],
    ]
        .map(([label, value]) => `<p><b>${label}:</b> ${escape(value ?? '')}</p>`)
        .join('\n');
    const body = mail.text
        .split(/\n{2,}/)
        .map((paragraph) => `<p>${escape(paragraph).replace(/\n/g, '<br>')}</p>`)
        .join('\n');
    return `<!doctype html>\n<html><head><meta charset="utf-8"><title>${escape(mail.subject)}</title></head>\n<body>\n<h1>${escape(mail.subject)}</h1>\n${rows}\n<hr>\n${body}\n</body></html>\n`;
}

const SAMPLE_LINES = [
    'Return-Path: <ada@example.org>',
    'Received: from mail.example.org (mail.example.org [203.0.113.7])',
    '    by mx.example.com with ESMTPS; Tue, 15 Dec 2026 09:12:04 +0000',
    'Authentication-Results: mx.example.com; spf=pass; dkim=pass header.d=example.org',
    'From: Ada Rahman <ada@example.org>',
    'To: team@example.com',
    'Subject: Invoice 1042 and the Q1 plan',
    'Date: Tue, 15 Dec 2026 09:12:00 +0000',
    'Message-ID: <8f2a@example.org>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="b1_8f2a"',
    '',
    '--b1_8f2a',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Hi all,',
    '',
    'Attached is invoice 1042 for December, plus the draft plan for Q1. The plan has the three launches we talked about and a rough budget.',
    '',
    'Could you send comments by Friday? I’ll merge them over the weekend.',
    '',
    'Thanks, Ada',
    '--b1_8f2a',
    'Content-Type: text/csv; name="invoice-1042.csv"',
    'Content-Disposition: attachment; filename="invoice-1042.csv"',
    'Content-Transfer-Encoding: base64',
    '',
    btoa(
        'Item,Hours,Rate,Amount\nDesign review,12,85,1020.00\nHosting,1,240,240.00\nTotal,,,1260.00\n',
    ),
    '--b1_8f2a',
    'Content-Type: text/markdown; name="q1-plan.md"',
    'Content-Disposition: attachment; filename="q1-plan.md"',
    '',
    '# Q1 plan',
    '',
    '- January: launch the new reader',
    '- February: billing page',
    '- March: mobile app beta',
    '--b1_8f2a--',
    '',
];

export const SAMPLE_EML = new TextEncoder().encode(SAMPLE_LINES.join('\r\n'));

const sample = parseEml(SAMPLE_EML);
console.assert(
    sample?.subject === 'Invoice 1042 and the Q1 plan' &&
        sample.attachments.map((part) => part.name).join() === 'invoice-1042.csv,q1-plan.md' &&
        sample.text.startsWith('Hi all,') &&
        sample.text.includes('I’ll merge'),
    'the sample message parses with its body and attachments',
);
console.assert(
    parseEml(new TextEncoder().encode('just some text')) === null,
    'non-email text is rejected',
);
