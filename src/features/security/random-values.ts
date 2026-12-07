import type { RandomTask } from './parity-specs';

export const RANDOM_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const RANDOM_ENCODINGS = ['hex', 'base64', 'base64url'] as const;
export type RandomEncoding = (typeof RANDOM_ENCODINGS)[number];
export const randomSize = (task: RandomTask) =>
    task === 'random-key' ? 32 : task === 'random-pin' ? 6 : 16;
export const hexBytes = (bytes: Uint8Array) =>
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export function randomValue(
    task: RandomTask,
    size: number,
    charset: string,
    encoding: RandomEncoding,
) {
    if (!Number.isInteger(size) || size < 1 || size > 1024)
        throw new Error('Choose a whole number from 1 to 1,024.');
    if (task === 'random-hex' || task === 'random-key') {
        const bytes = crypto.getRandomValues(new Uint8Array(size));
        if (task === 'random-hex' || encoding === 'hex') return hexBytes(bytes);
        const base64 = btoa(String.fromCharCode(...bytes));
        return encoding === 'base64'
            ? base64
            : base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    }
    const alphabet = [...new Set(task === 'random-pin' ? '0123456789' : charset)];
    if (alphabet.length < 2 || alphabet.length > 4096)
        throw new Error('Enter a character set with 2 to 4,096 distinct characters.');
    const cutoff = 65_536 - (65_536 % alphabet.length);
    const out: string[] = [];
    while (out.length < size) {
        for (const index of crypto.getRandomValues(new Uint16Array(size - out.length))) {
            if (index < cutoff) out.push(alphabet[index % alphabet.length]);
        }
    }
    return out.join('');
}
