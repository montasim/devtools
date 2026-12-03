// The hashing choices and defaults, apart from hash-wasm so pages and the API list can use them cheaply.
export type PasswordAlgorithm = 'bcrypt' | 'argon2id' | 'argon2i' | 'argon2d';

export interface AlgorithmOption {
    value: PasswordAlgorithm;
    label: string;
    description: string;
}

export const ALGORITHM_OPTIONS: AlgorithmOption[] = [
    { value: 'bcrypt', label: 'bcrypt', description: 'Cost factor 4-12, industry standard' },
    { value: 'argon2id', label: 'Argon2id', description: 'Recommended for passwords' },
    { value: 'argon2i', label: 'Argon2i', description: 'Side-channel resistant' },
    { value: 'argon2d', label: 'Argon2d', description: 'GPU-resistant' },
];

export interface BcryptOptions {
    rounds: number;
}

export interface Argon2Options {
    iterations: number;
    memorySize: number;
    parallelism: number;
    hashLength: number;
}

export const DEFAULT_BCRYPT_OPTIONS: BcryptOptions = { rounds: 10 };
export const DEFAULT_ARGON2_OPTIONS: Argon2Options = {
    iterations: 3,
    memorySize: 65536,
    parallelism: 4,
    hashLength: 32,
};

export const BCRYPT_ROUNDS = [4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
