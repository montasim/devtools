import type { Address } from 'postal-mime';
import { cleanFileName } from '@/lib/download';
import { readEmailHeaders } from './email-headers';

export const MAX_EMAIL_BYTES = 20 * 1024 * 1024;
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

export interface MailAttachment {
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
}
export interface MailMessage {
    format: 'EML' | 'MSG';
    subject: string;
    from: string;
    to: string;
    cc: string;
    date: string;
    text: string;
    html: string;
    headers: string;
    attachments: MailAttachment[];
    missingAttachments: number;
}

const formatAddress = (name = '', address = '') =>
    name && address ? name + ' <' + address + '>' : address || name;

function addressList(addresses: Address[] = []): string {
    return addresses
        .map((item) =>
            'group' in item && item.group
                ? [item.name, addressList(item.group)].filter(Boolean).join(': ')
                : formatAddress(item.name, 'address' in item ? item.address : ''),
        )
        .join(', ');
}

const attachmentName = (name: string | null | undefined, index: number) =>
    cleanFileName(name?.split(/[\\/]/).at(-1) ?? '') || 'attachment-' + (index + 1);

async function readEml(bytes: ArrayBuffer): Promise<MailMessage> {
    const { default: PostalMime } = await import('postal-mime');
    const mail = await PostalMime.parse(bytes, {
        maxNestingDepth: 25,
        maxHeadersSize: 500_000,
        maxPartCount: 1000,
        forceRfc822Attachments: true,
    });
    if (!mail.headers.length) throw new Error('The file has no email headers.');
    return {
        format: 'EML',
        subject: mail.subject ?? '',
        from: mail.from ? addressList([mail.from]) : '',
        to: addressList(mail.to),
        cc: addressList(mail.cc),
        date: mail.date ?? '',
        text: mail.text ?? '',
        html: mail.html ?? '',
        headers: mail.headerLines.map(({ line }) => line).join('\n'),
        attachments: mail.attachments.flatMap(({ filename, content }, index) =>
            typeof content === 'string'
                ? []
                : [{ name: attachmentName(filename, index), bytes: new Uint8Array(content) }],
        ),
        missingAttachments: 0,
    };
}

async function readMsg(bytes: ArrayBuffer): Promise<MailMessage> {
    const { default: candidate } = await import('@kenjiuno/msgreader');
    // CJS interop varies between the worker and a server-side module check.
    const MsgReader =
        typeof candidate === 'function'
            ? candidate
            : (candidate as { default: typeof candidate }).default;
    const reader = new MsgReader(bytes);
    const mail = reader.getFileData();
    if (mail.dataType !== 'msg' || mail.error)
        throw new Error('This file is not a readable Outlook message.');
    const recipients = (type: 'to' | 'cc') =>
        (mail.recipients ?? [])
            .filter((item) => (item.recipType ?? 'to') === type)
            .map((item) => formatAddress(item.name, item.smtpAddress || item.email))
            .filter(Boolean)
            .join(', ');
    const attachments: MailAttachment[] = [];
    let missingAttachments = 0;
    for (const [index, attachment] of (mail.attachments ?? []).entries()) {
        try {
            const { fileName, content } = reader.getAttachment(attachment);
            attachments.push({
                name: attachmentName(attachment.fileNameShort || fileName, index),
                bytes: Uint8Array.from(content),
            });
        } catch {
            missingAttachments++;
        }
    }
    const headers = mail.headers ?? '';
    const date = readEmailHeaders(headers).find(({ name }) => name.toLowerCase() === 'date')?.value;
    return {
        format: 'MSG',
        subject: mail.subject ?? '',
        from: formatAddress(mail.senderName, mail.senderSmtpAddress || mail.senderEmail),
        to: recipients('to'),
        cc: recipients('cc'),
        date: date || mail.clientSubmitTime || '',
        text: mail.body ?? '',
        html: mail.bodyHtml || (mail.html ? new TextDecoder().decode(mail.html) : ''),
        headers,
        attachments,
        missingAttachments,
    };
}

export async function readMessage(bytes: ArrayBuffer, name = '') {
    if (!bytes.byteLength) throw new Error('The message file is empty.');
    if (bytes.byteLength > MAX_EMAIL_BYTES)
        throw new Error('Choose a message no larger than 20 MB.');
    const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, OLE.length));
    const msg = OLE.every((value, index) => header[index] === value);
    if (!msg && /\.msg$/i.test(name))
        throw new Error('The file is missing the Outlook MSG header.');
    return msg ? readMsg(bytes) : readEml(bytes);
}
