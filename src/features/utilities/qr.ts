/** QR code choices and messages, shared by the QR code page and its REST API. */

export const LEVELS = [
    { value: 'L', label: 'Low · 7%' },
    { value: 'M', label: 'Medium · 15%' },
    { value: 'Q', label: 'Quartile · 25%' },
    { value: 'H', label: 'High · 30%' },
] as const;
export type Level = (typeof LEVELS)[number]['value'];

/** The library's errors in words a person can act on. */
export const qrErrorMessage = (e: Error) =>
    /too big|amount of data/i.test(e.message)
        ? 'That is too much for one QR code. Shorten it, or lower the error correction.'
        : e.message;
