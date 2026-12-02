export interface StrengthResult {
    score: number;
    label: string;
    color: string;
}

const STRENGTH_LEVELS: { min: number; label: string; color: string }[] = [
    { min: 0, label: 'Very Weak', color: 'bg-destructive' },
    { min: 1, label: 'Weak', color: 'bg-destructive/80' },
    { min: 2, label: 'Fair', color: 'bg-warning' },
    { min: 3, label: 'Strong', color: 'bg-primary/80' },
    { min: 4, label: 'Very Strong', color: 'bg-primary' },
];

export function evaluateStrength(password: string): StrengthResult {
    if (!password) return { score: 0, label: 'None', color: 'bg-muted' };

    let score = 0;
    const len = password.length;

    if (len >= 8) score++;
    if (len >= 12) score++;
    if (len >= 16) score++;
    if (len >= 24) score++;

    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    const uniqueChars = new Set(password).size;
    if (uniqueChars >= len * 0.7) score++;

    const normalized = Math.min(4, Math.floor((score / 9) * 5));
    const level = STRENGTH_LEVELS[normalized];

    return { score: normalized, label: level.label, color: level.color };
}

export function calculateEntropy(password: string): number {
    if (!password) return 0;
    let poolSize = 0;
    if (/[a-z]/.test(password)) poolSize += 26;
    if (/[A-Z]/.test(password)) poolSize += 26;
    if (/[0-9]/.test(password)) poolSize += 10;
    if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;
    if (poolSize === 0) return 0;
    return Math.round(password.length * Math.log2(poolSize));
}
