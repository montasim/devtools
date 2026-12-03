import {
    argon2id as argon2idHash,
    argon2i as argon2iHash,
    argon2d as argon2dHash,
    argon2Verify,
    bcrypt as bcryptHash,
    bcryptVerify,
} from 'hash-wasm';

import {
    DEFAULT_ARGON2_OPTIONS,
    DEFAULT_BCRYPT_OPTIONS,
    type Argon2Options,
    type BcryptOptions,
    type PasswordAlgorithm,
} from './password-hash-options';

export * from './password-hash-options';

export interface HashResult {
    algorithm: PasswordAlgorithm;
    hash: string;
    timeMs: number;
}

function randomBytes(length: number): Uint8Array {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
}

export async function hashPassword(
    password: string,
    algorithm: PasswordAlgorithm,
    bcryptOpts: BcryptOptions = DEFAULT_BCRYPT_OPTIONS,
    argon2Opts: Argon2Options = DEFAULT_ARGON2_OPTIONS,
): Promise<HashResult> {
    const start = performance.now();
    let hash: string;

    if (algorithm === 'bcrypt') {
        hash = await bcryptHash({
            password,
            salt: randomBytes(16),
            costFactor: bcryptOpts.rounds,
            outputType: 'encoded',
        });
    } else {
        const opts = {
            password,
            salt: randomBytes(16),
            iterations: argon2Opts.iterations,
            parallelism: argon2Opts.parallelism,
            memorySize: argon2Opts.memorySize,
            hashLength: argon2Opts.hashLength,
            outputType: 'encoded' as const,
        };

        switch (algorithm) {
            case 'argon2id':
                hash = await argon2idHash(opts);
                break;
            case 'argon2i':
                hash = await argon2iHash(opts);
                break;
            case 'argon2d':
                hash = await argon2dHash(opts);
                break;
        }
    }

    const timeMs = Math.round(performance.now() - start);
    return { algorithm, hash, timeMs };
}

export async function verifyPassword(
    password: string,
    hash: string,
): Promise<{ match: boolean; timeMs: number }> {
    const start = performance.now();
    let match: boolean;

    if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
        match = await bcryptVerify({ password, hash });
    } else if (hash.startsWith('$argon2')) {
        match = await argon2Verify({ password, hash });
    } else {
        throw new Error(
            'Unsupported hash format. Expected bcrypt ($2a$/$2b$/$2y$) or Argon2 ($argon2...)',
        );
    }

    const timeMs = Math.round(performance.now() - start);
    return { match, timeMs };
}
