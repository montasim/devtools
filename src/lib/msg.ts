import { htmlText, type Mail, type MailPart } from '@/lib/eml';

const address = (name?: string, email?: string) =>
    name && email && name !== email ? `${name} <${email}>` : name || email || '';

export async function parseMsg(bytes: Uint8Array): Promise<Mail | null> {
    const { default: candidate } = await import('@kenjiuno/msgreader');
    const MsgReader =
        typeof candidate === 'function'
            ? candidate
            : (candidate as { default: typeof candidate }).default;
    const reader = new MsgReader(bytes.slice().buffer);
    const mail = reader.getFileData();
    if (mail.dataType !== 'msg' || mail.error) return null;
    const attachments: MailPart[] = [];
    for (const [index, part] of (mail.attachments ?? []).entries()) {
        try {
            const { fileName, content } = reader.getAttachment(part);
            attachments.push({
                name: fileName || part.fileNameShort || `attachment-${index + 1}`,
                type: part.attachMimeTag || 'application/octet-stream',
                bytes: Uint8Array.from(content),
            });
        } catch {
            continue;
        }
    }
    const headers = (mail.headers ?? '').split(/\r?\n/).filter(Boolean);
    const header = (name: string) =>
        headers
            .find((line) => line.toLowerCase().startsWith(`${name}:`))
            ?.slice(name.length + 1)
            .trim() ?? '';
    const html = mail.bodyHtml || (mail.html ? new TextDecoder().decode(mail.html) : '');
    return {
        headers,
        from: address(mail.senderName, mail.senderSmtpAddress || mail.senderEmail),
        to: (mail.recipients ?? [])
            .filter((item) => (item.recipType ?? 'to') === 'to')
            .map((item) => address(item.name, item.smtpAddress || item.email))
            .filter(Boolean)
            .join(', '),
        date: header('date') || mail.clientSubmitTime || '',
        subject: mail.subject ?? '',
        messageId: header('message-id'),
        contentType: 'Outlook message (.msg)',
        text: (mail.body || htmlText(html)).replace(/\r\n/g, '\n').trim(),
        attachments,
        size: bytes.length,
    };
}
