import {
    DEFAULT_CONFIG,
    calculateEntropy,
    evaluateStrength,
    generatePasswords,
} from '@legacy/password/utils/password-operations';
import {
    DEFAULT_PASSPHRASE_CONFIG,
    evaluatePassphraseStrength,
    generatePassphrases,
} from '@legacy/passphrase/utils/passphrase-operations';

export type PasswordConfig = typeof DEFAULT_CONFIG;
export type PhraseConfig = typeof DEFAULT_PASSPHRASE_CONFIG;

/**
 * A new set of passwords or passphrases, each with its strength and entropy: the generators' page
 * and their API both make them here. (The word list is big: import this module where it's used.)
 */
export function generateSet(
    phraseMode: boolean,
    password: PasswordConfig,
    phrase: PhraseConfig,
    count: number,
) {
    const output = phraseMode
        ? generatePassphrases(phrase, count)
        : generatePasswords(password, count);
    return output.map((text) => {
        const phraseStrength = phraseMode ? evaluatePassphraseStrength(text) : null;
        return {
            text,
            strength: phraseStrength?.label ?? evaluateStrength(text).label,
            entropy: phraseStrength?.entropy ?? calculateEntropy(text),
        };
    });
}
