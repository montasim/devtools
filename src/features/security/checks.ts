import type { DecodedCert } from '@legacy/cert-decoder/utils/cert-parser';
import { calculateEntropy, evaluateStrength } from '@legacy/password/utils/password-strength';
import type { PasswordAlgorithm } from '@legacy/password-hash/utils/password-hash-options';

/**
 * What the Security pages work out, shared by the pages and their REST API so both always agree.
 * Nothing big here: the word lists, common passwords and hash-wasm load where they're used.
 */

// ---------- Password strength ----------

/** Everything the strength checker shows, worked out from the password. */
export function analysePassword(password: string) {
    const common =
        /^(?:123+$|abc+$|qwerty|password|(?:letmein|welcome|monkey|dragon|master)$)/i.test(
            password,
        );
    const rated = evaluateStrength(password);
    // A common pattern is among the first guesses, however long or varied the rest is.
    const strength =
        common && rated.score > 1
            ? { ...rated, score: 1, label: 'Weak', color: 'bg-destructive/80' }
            : rated;
    const unique = new Set(password).size;
    const variety = password ? Math.round((unique / password.length) * 100) : 0;
    const checks = [
        ['At least 8 characters', password.length >= 8],
        ['At least 12 characters', password.length >= 12],
        ['Lowercase letters', /[a-z]/.test(password)],
        ['Uppercase letters', /[A-Z]/.test(password)],
        ['Numbers', /[0-9]/.test(password)],
        ['Special characters', /[^a-zA-Z0-9]/.test(password)],
        [`Character variety (${variety}% unique)`, variety >= 60],
        ['No long repeated sequences', !/(.)\1{2,}/u.test(password)],
        ['Avoids common patterns', !common],
    ] as const;
    const passed = checks.filter(([, ok]) => ok).length;
    return {
        strength,
        unique,
        checks,
        passed,
        entropy: calculateEntropy(password),
        weak: strength.score < 2,
    };
}

// ---------- Password hashing ----------

/** bcrypt reads at most 72 UTF-8 bytes: a longer password is refused, not cut. */
export function checkBcryptLength(password: string) {
    if (new TextEncoder().encode(password).length > 72)
        throw new Error(
            'bcrypt accepts up to 72 UTF-8 bytes. Choose Argon2 for a longer password.',
        );
}

/** Which algorithm an encoded hash is, from its prefix. */
export function detectHashType(hash: string): PasswordAlgorithm | null {
    if (/^\$2[aby]\$/.test(hash)) return 'bcrypt';
    if (hash.startsWith('$argon2id$')) return 'argon2id';
    if (hash.startsWith('$argon2i$')) return 'argon2i';
    if (hash.startsWith('$argon2d$')) return 'argon2d';
    return null;
}

/** The hash's kind, or an error for what can't (or shouldn't, too costly) be verified. */
export function verifiableHash(hash: string) {
    const kind = detectHashType(hash);
    if (!kind) throw new Error('Enter an encoded bcrypt or Argon2 hash.');
    const bcryptCost = Number(/^\$2[aby]\$(\d{2})\$/.exec(hash)?.[1]);
    const argonParams = /\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(hash);
    if (
        bcryptCost > 16 ||
        (argonParams && (+argonParams[1] > 262144 || +argonParams[2] > 100 || +argonParams[3] > 16))
    )
        throw new Error('The hash parameters exceed the verification limit.');
    return kind;
}

// ---------- Generators ----------

/** How many passwords or passphrases the generators make at once. */
export const GENERATED = 5;
export const SEPARATORS = [
    { value: '-', label: 'Hyphen (-)' },
    { value: '.', label: 'Dot (.)' },
    { value: '_', label: 'Underscore (_)' },
    { value: ' ', label: 'Space' },
] as const;
export const CASES = [
    { value: 'lower', label: 'lowercase' },
    { value: 'upper', label: 'UPPERCASE' },
    { value: 'capitalize', label: 'Capitalize' },
] as const;

// ---------- Common passwords and the word list ----------

export const WORD_LENGTHS = [
    [3, 'Short (1–3)'],
    [5, 'Medium (4–5)'],
    [7, 'Standard (6–7)'],
    [9, 'Long (8–9)'],
    [12, 'Extended (10–12)'],
    [Infinity, 'Maximum (13+)'],
] as const;
export const PASSWORD_LENGTHS = [
    [5, '≤ 5 characters'],
    [8, '6–8 characters'],
    [Infinity, '9+ characters'],
] as const;

export function passwordCategory(value: string) {
    if (/[^A-Za-z0-9]/.test(value)) return 'Has special characters';
    if (/\d/.test(value)) return /[A-Za-z]/.test(value) ? 'Alphanumeric' : 'Numeric only';
    if (/[a-z]/.test(value)) return /[A-Z]/.test(value) ? 'Mixed case alpha' : 'Lowercase alpha';
    return 'Other';
}

/**
 * The entries a search and filters keep, as indexes (a common password's index is its rank), and
 * how many matches each length group has.
 */
export function sampleMatches(
    data: string[],
    words: boolean,
    { query, length, letter }: { query: string; length: string; letter: string },
) {
    const lengths = words ? WORD_LENGTHS : PASSWORD_LENGTHS;
    const counts: Record<string, number> = {};
    const indexes: number[] = [];
    data.forEach((value, index) => {
        if (
            (query && !value.toLowerCase().includes(query)) ||
            (words && letter !== 'all' && !value.startsWith(letter))
        )
            return;
        const category = lengths.find(([max]) => value.length <= max)![1];
        counts[category] = (counts[category] ?? 0) + 1;
        if (length === 'all' || length === category) indexes.push(index);
    });
    return { counts, indexes };
}

// ---------- Certificates ----------

export const certificateStatus = (cert: DecodedCert) =>
    cert.isExpired
        ? 'Expired'
        : Date.parse(cert.notBefore) > Date.now()
          ? 'Not yet valid'
          : 'Valid';
