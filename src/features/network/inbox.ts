/** A webhook inbox's id: 16 lower-case letters and digits, random (it is the inbox's only key). */
export const INBOX_ID = /^[a-z0-9]{16}$/;

export const newInboxId = () =>
    Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36],
    ).join('');
