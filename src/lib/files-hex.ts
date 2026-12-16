export type HexVerdict = { tone: 'success' | 'warning' | 'neutral'; text: string };

export function passwordStrength(password: string) {
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((kind) =>
        kind.test(password),
    ).length;
    const score = password.length >= 14 ? kinds + 1 : password.length >= 10 ? kinds : kinds - 1;
    return score >= 4 ? 'strong' : score >= 2 ? 'fair' : 'weak';
}

export function cipherVerdict(id: string, password: string, ready: HexVerdict): HexVerdict {
    if (id !== 'aes-file-encrypt' && id !== 'aes-file-decrypt') return ready;
    if (!password)
        return {
            tone: 'neutral',
            text:
                id === 'aes-file-encrypt'
                    ? 'Enter a password to encrypt'
                    : 'Enter the password to decrypt',
        };
    if (id === 'aes-file-decrypt') return ready;
    const strength = passwordStrength(password);
    return strength === 'weak'
        ? { tone: 'warning', text: 'Encrypted · the password is weak' }
        : { tone: 'success', text: `${ready.text} · ${strength} password` };
}

const DONE: HexVerdict = { tone: 'success', text: 'Encrypted on this device' };
console.assert(passwordStrength('abc') === 'weak', 'short password is weak');
console.assert(passwordStrength('Correct-Horse-9-Battery') === 'strong', 'long mixed is strong');
console.assert(cipherVerdict('aes-file-encrypt', '', DONE).tone === 'neutral', 'asks first');
console.assert(cipherVerdict('file-type', '', DONE) === DONE, 'other tools keep their verdict');
