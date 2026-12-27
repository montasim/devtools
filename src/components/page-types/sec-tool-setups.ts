import type { KeyPairResult, RsaKeyResult, SshKeyResult } from '@/tools/security/keys';

export type KeyPart = { label: string; text: string; secret?: boolean };
export type KeyFile = { name: string; text: string; type?: string };

export type SecToolSetup = {
    kind: 'value' | 'keys' | 'totp';
    work: string;
    guide: { steps: string[]; tip?: string };
    parts?: (result: unknown) => KeyPart[];
    files?: Record<string, (result: unknown) => KeyFile>;
    needs?: (values: Record<string, unknown>) => { title: string; hint: string } | undefined;
    isCheck?: (values: Record<string, unknown>) => boolean;
    lengthOf?: (values: Record<string, unknown>) => number;
};

const HASH_LENGTHS: Record<string, number> = { Argon2id: 97, scrypt: 88 };

const checksHash = (values: Record<string, unknown>) => values.task === 'Check a hash';

const sshFile = (type: string) =>
    type.startsWith('RSA') ? 'id_rsa' : type.startsWith('ECDSA') ? 'id_ecdsa' : 'id_ed25519';

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const VALUE_TIP =
    'made on this device with a secure random source. It is never saved or kept in history, and shared or emailed only if you turn on Include secrets.';

export const SEC_TOOL_PAGES: Record<string, SecToolSetup> = {
    'password-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length and turn the kinds of characters on or off: every kind you turn on appears at least once',
                'Turn on Avoid look-alikes to leave out I, l, 1, O, 0 and o',
                'Set Count to make several at once',
                'Press New for a fresh set, then Copy one into your password manager',
            ],
            tip: `the meter shows the exact strength in bits. ${VALUE_TIP}`,
        },
    },
    'passphrase-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Words, the Separator and the Case',
                'Turn on Include number to add one digit to a random word',
                'Set Count for how many passphrases to make',
                'Press New for a fresh set, then Copy the one you like',
            ],
            tip: `words come from the EFF large word list (7,772 common words, CC BY 3.0), so each word adds about 12.9 bits: 6 words give about 78. ${VALUE_TIP}`,
        },
    },
    'nano-id-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length to the characters in each ID: 21 is as safe from repeats as a UUID',
                'Pick the Alphabet: no look-alikes leaves out characters that are easy to mix up, custom takes the ones you type',
                'Set Count for how many IDs to make',
                'Press New for a fresh set, then Copy',
            ],
            tip: 'shorter IDs repeat sooner: the status shows how many bits of randomness each has. Made on this device with a secure random source.',
        },
    },
    'random-string-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length to the number of characters',
                'Type the Characters to pick from; repeats count once, and emoji work',
                'Set Count to make several at once',
                'Press New for another string',
            ],
            tip: VALUE_TIP,
        },
    },
    'secret-key-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length in bytes: 32 bytes is right for HMAC-SHA256 and AES-256',
                'Pick the Encoding your code expects: hex, Base64 or URL-safe Base64',
                'Set Count to make several at once',
                'Press New for another key, then Copy it into your secret store',
            ],
            tip: VALUE_TIP,
        },
    },
    'random-hex-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length to the number of random bytes; each byte is two hex digits',
                'Set Count to make several at once',
                'Press New for another value',
            ],
            tip: VALUE_TIP,
        },
    },
    'random-base64-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length to the number of random bytes: 32 bytes make a 256-bit key',
                'Turn on URL-safe for links, cookies and file names',
                'Turn off Padding when your code doesn’t want the = at the end',
                'Set Count to make several at once',
                'Press New for another value',
            ],
            tip: VALUE_TIP,
        },
    },
    'pin-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Set Length to the number of digits',
                'Set Count to make several at once',
                'Press New for another PIN',
            ],
            tip: `every digit is equally likely, leading zeros included. Short PINs are only safe where wrong guesses are limited. ${VALUE_TIP}`,
        },
    },
    'password-hash-generator': {
        kind: 'value',
        work: 'Working on the password',
        guide: {
            steps: [
                'Pick what to make in Task: a bcrypt, Argon2id or scrypt hash, or an htpasswd line for Apache and nginx',
                'Type the Password. The hash appears with a fresh random salt; press New for another salt',
                'Raise Cost, Memory or Passes until one hash takes your server about a quarter of a second',
                'To test a login, pick Check a hash and paste the stored hash in Hash to check',
            ],
            tip: 'the same password gives a different hash each time, because the salt is new. The password is never saved, and shared or emailed only if you turn on Include secrets.',
        },
        isCheck: checksHash,
        lengthOf: ({ task, user }) =>
            task === 'htpasswd line'
                ? String(user ?? '').trim().length + 61
                : (HASH_LENGTHS[String(task)] ?? 60),
        needs: (values) => {
            const title = checksHash(values)
                ? 'The answer will appear here'
                : 'The hash will appear here';
            const isEmpty = (key: string) => !String(values[key] ?? '').trim();
            if (!values.password) return { title, hint: 'Type a password in Password' };
            if (checksHash(values) && isEmpty('hash'))
                return { title, hint: 'Paste the stored hash in Hash to check' };
            if (values.task === 'htpasswd line' && isEmpty('user'))
                return { title, hint: 'Type a user name in User name' };
            return undefined;
        },
    },
    'uuid-generator': {
        kind: 'value',
        work: 'Generating',
        guide: {
            steps: [
                'Pick the Version: v1–v8 cover time, random, name-based and custom UUID layouts; Nil and Max are boundary values',
                'For v3 or v5, enter a namespace UUID and name for deterministic IDs',
                'Set Count for how many to make, up to 1,000',
                'Press New for a fresh set, then Copy or download them',
            ],
            tip: 'v6 and v7 IDs are time-ordered. v3 and v5 stay repeatable for the same namespace and name.',
        },
    },
    'totp-generator': {
        kind: 'totp',
        work: 'Working out the code',
        guide: {
            steps: [
                'Paste the Base32 secret, or the whole otpauth:// address from the QR code, in Secret',
                'Set Digits, Period and Algorithm to match the service; an otpauth:// address sets them for you',
                'The code changes when the period ends; the bar shows the seconds left',
            ],
            tip: 'the secret stays in this tab only: it is never saved or kept in history, and shared or emailed only if you turn on Include secrets.',
        },
    },
    'key-pair-generator': {
        kind: 'keys',
        work: 'Making the key pair',
        guide: {
            steps: [
                'Pick the Algorithm: Ed25519 is small and fast; RSA 4096 takes a few seconds',
                'Copy the public key, or download the private key from Download in the task bar',
                'Press Show to see the private key on screen',
            ],
            tip: 'the same key is given as PEM (SPKI and PKCS #8), JWK and OpenSSH. The private key is never saved, and shared or emailed only if you turn on Include secrets.',
        },
        parts: (value) => {
            const result = value as KeyPairResult;
            return [
                { label: 'Public key (PEM)', text: result.publicPem },
                { label: 'Public key (OpenSSH)', text: result.publicSsh },
                { label: 'Private key (PEM)', text: result.privatePem, secret: true },
            ];
        },
        files: {
            'Private key (PEM)': (value) => ({
                name: 'private-key.pem',
                text: (value as KeyPairResult).privatePem,
            }),
            'Public key (PEM)': (value) => ({
                name: 'public-key.pem',
                text: (value as KeyPairResult).publicPem,
            }),
            'Private key (OpenSSH)': (value) => ({
                name: sshFile((value as KeyPairResult).algorithm),
                text: (value as KeyPairResult).privateSsh,
            }),
            'Public key (OpenSSH)': (value) => ({
                name: `${sshFile((value as KeyPairResult).algorithm)}.pub`,
                text: `${(value as KeyPairResult).publicSsh}\n`,
            }),
            JWK: (value) => ({
                name: 'key.jwk.json',
                text: json({
                    publicKey: (value as KeyPairResult).publicJwk,
                    privateKey: (value as KeyPairResult).privateJwk,
                }),
                type: 'application/json',
            }),
        },
    },
    'ssh-key-generator': {
        kind: 'keys',
        work: 'Making the SSH key',
        guide: {
            steps: [
                'Pick the Type: Ed25519 suits almost every server today',
                'Type a Comment such as you@laptop to tell your keys apart',
                'Add the public key line to the server’s authorized_keys',
                'Download the private key to ~/.ssh and protect it: ssh-keygen -p adds a passphrase',
            ],
            tip: 'the fingerprint is the SHA256 one ssh-keygen -l shows. The private key is never saved, and shared or emailed only if you turn on Include secrets.',
        },
        parts: (value) => {
            const result = value as SshKeyResult;
            return [
                { label: 'Public key', text: result.publicKey },
                { label: 'Private key', text: result.privateKey, secret: true },
            ];
        },
        files: {
            'Private key': (value) => ({
                name: sshFile((value as SshKeyResult).type),
                text: (value as SshKeyResult).privateKey,
            }),
            'Public key (.pub)': (value) => ({
                name: `${sshFile((value as SshKeyResult).type)}.pub`,
                text: `${(value as SshKeyResult).publicKey}\n`,
            }),
        },
    },
    'rsa-key-generator': {
        kind: 'keys',
        work: 'Making the RSA key',
        guide: {
            steps: [
                'Pick the Key size: 3072 bits or more for keys that must last',
                'Pick the Format: PEM files, or the DER bytes as one Base64 line',
                'Copy the public key, or download either key from Download in the task bar',
            ],
            tip: 'larger keys take longer: 4096 bits can take several seconds. The private key is never saved, and shared or emailed only if you turn on Include secrets.',
        },
        parts: (value) => {
            const result = value as RsaKeyResult;
            return [
                { label: 'Public key', text: result.publicKey },
                { label: 'Private key', text: result.privateKey, secret: true },
            ];
        },
        files: {
            'Private key': (value) => ({
                name: (value as RsaKeyResult).privateKey.startsWith('-----')
                    ? 'private-key.pem'
                    : 'private-key.der.b64',
                text: (value as RsaKeyResult).privateKey,
            }),
            'Public key': (value) => ({
                name: (value as RsaKeyResult).publicKey.startsWith('-----')
                    ? 'public-key.pem'
                    : 'public-key.der.b64',
                text: (value as RsaKeyResult).publicKey,
            }),
        },
    },
};
