/** QR code choices and messages, shared by the QR code page and its REST API. */

export const LEVELS = [
    { value: 'L', label: 'Low · 7%' },
    { value: 'M', label: 'Medium · 15%' },
    { value: 'Q', label: 'Quartile · 25%' },
    { value: 'H', label: 'High · 30%' },
] as const;
export type Level = (typeof LEVELS)[number]['value'];

export const QR_CONTENT_TYPES = [
    { value: 'text', label: 'Link or text' },
    { value: 'wifi', label: 'Wi-Fi' },
    { value: 'contact', label: 'Contact' },
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'SMS' },
] as const;
export type QrContentType = (typeof QR_CONTENT_TYPES)[number]['value'];
export const QR_WIFI_SECURITY = [
    { value: 'WPA', label: 'WPA / WPA2' },
    { value: 'WEP', label: 'WEP' },
    { value: 'nopass', label: 'Open network' },
] as const;
type WifiSecurity = (typeof QR_WIFI_SECURITY)[number]['value'];

export function qrContent(
    type: QrContentType,
    fields: {
        address: string;
        detail: string;
        message: string;
        security: WifiSecurity;
        hidden: boolean;
    },
) {
    const address = fields.address.trim();
    if (!address) return '';
    if (type === 'wifi') {
        const escape = (value: string) => value.replace(/[\\;,:"]/g, '\\$&');
        const open = fields.security === 'nopass';
        if (!open && !fields.detail) return '';
        return (
            'WIFI:T:' +
            fields.security +
            ';S:' +
            escape(fields.address) +
            ';' +
            (open ? '' : 'P:' + escape(fields.detail) + ';') +
            (fields.hidden ? 'H:true;' : '') +
            ';'
        );
    }
    if (type === 'contact') {
        const escape = (value: string) =>
            value.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
        return [
            'BEGIN:VCARD',
            'VERSION:3.0',
            'FN:' + escape(address),
            'N:' + escape(address) + ';;;;',
            ...(fields.detail.trim() ? ['TEL:' + escape(fields.detail.trim())] : []),
            ...(fields.message.trim() ? ['EMAIL:' + escape(fields.message.trim())] : []),
            'END:VCARD',
        ].join('\r\n');
    }
    if (type === 'email') {
        const query = new URLSearchParams();
        if (fields.detail) query.set('subject', fields.detail);
        if (fields.message) query.set('body', fields.message);
        const recipient = encodeURIComponent(address).replaceAll('%40', '@');
        return (
            'mailto:' +
            recipient +
            (query.size ? '?' + query.toString().replaceAll('+', '%20') : '')
        );
    }
    if (type === 'sms') return 'SMSTO:' + address.replace(/[^\d+]/g, '') + ':' + fields.message;
    return fields.address;
}

/** The library's errors in words a person can act on. */
export const qrErrorMessage = (e: Error) =>
    /too big|amount of data/i.test(e.message)
        ? 'That is too much for one QR code. Shorten it, or lower the error correction.'
        : e.message;
