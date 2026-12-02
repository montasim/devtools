import WORD_LIST from '../../passphrase/utils/wordlist.json';

export interface CharsetOption {
    id: string;
    label: string;
    chars: string;
    defaultEnabled: boolean;
}

const AMBIGUOUS_CHARS = 'Il1O0o';

function removeAmbiguous(chars: string): string {
    return chars
        .split('')
        .filter((c) => !AMBIGUOUS_CHARS.includes(c))
        .join('');
}

export const CHARSETS: CharsetOption[] = [
    {
        id: 'uppercase',
        label: 'Uppercase (A-Z)',
        chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        defaultEnabled: true,
    },
    {
        id: 'lowercase',
        label: 'Lowercase (a-z)',
        chars: 'abcdefghijklmnopqrstuvwxyz',
        defaultEnabled: true,
    },
    { id: 'numbers', label: 'Numbers (0-9)', chars: '0123456789', defaultEnabled: true },
    {
        id: 'symbols',
        label: 'Symbols (!@#$...)',
        chars: '!@#$%^&*()_+-=[]{}|;:,.<>?/~`',
        defaultEnabled: false,
    },
];

export interface PasswordConfig {
    length: number;
    charsets: Record<string, boolean>;
    excludeAmbiguous: boolean;
    mode: 'password' | 'passphrase';
    wordCount: number;
    separator: string;
}

export const DEFAULT_CONFIG: PasswordConfig = {
    length: 16,
    charsets: Object.fromEntries(CHARSETS.map((c) => [c.id, c.defaultEnabled])),
    excludeAmbiguous: false,
    mode: 'password',
    wordCount: 4,
    separator: '-',
};

export function generatePassword(config: PasswordConfig): string {
    if (config.mode === 'passphrase') {
        return generatePassphrase(config);
    }

    let activeCharsets = CHARSETS.filter((c) => config.charsets[c.id]);
    if (activeCharsets.length === 0) return '';

    if (config.excludeAmbiguous) {
        activeCharsets = activeCharsets.map((c) => ({
            ...c,
            chars: removeAmbiguous(c.chars),
        }));
    }

    const pool = activeCharsets.map((c) => c.chars);
    const allChars = pool.join('');

    const array = new Uint32Array(config.length);
    crypto.getRandomValues(array);

    const chars: string[] = [];
    for (let i = 0; i < config.length; i++) {
        if (i < pool.length) {
            chars.push(pool[i][array[i] % pool[i].length]);
        } else {
            chars.push(allChars[array[i] % allChars.length]);
        }
    }

    for (let i = chars.length - 1; i > 0; i--) {
        const j = array[i % array.length] % (i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
}

function generatePassphrase(config: PasswordConfig): string {
    const count = config.wordCount || 4;
    const sep = config.separator || '-';
    const array = new Uint32Array(count);
    crypto.getRandomValues(array);

    const words: string[] = [];
    for (let i = 0; i < count; i++) {
        words.push(WORD_LIST[array[i] % WORD_LIST.length]);
    }
    return words.join(sep);
}

export function generatePasswords(config: PasswordConfig, count: number): string[] {
    return Array.from({ length: count }, () => generatePassword(config));
}

export { calculateEntropy, evaluateStrength, type StrengthResult } from './password-strength';
