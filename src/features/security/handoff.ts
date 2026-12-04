/**
 * A 2FA secret passed from one page to the next (QR reader → Authenticator) in memory only: never
 * in the address, storage or history. Taken once.
 */
let pending = '';

export const handOffSecret = (secret: string) => {
    pending = secret;
};

export function takeSecret(): string {
    const s = pending;
    pending = '';
    return s;
}
