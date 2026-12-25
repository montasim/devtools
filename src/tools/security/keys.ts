import { z } from 'zod';

import { base64Of } from '@/lib/secure-random';
import { SECRET_MASK } from '@/lib/secret-mask';
import {
    keyName,
    makeKey,
    pemOf,
    spkiFingerprint,
    sshPrivateKey,
    sshPublicLine,
    type KeyMaterial,
    type KeyType,
} from '@/lib/ssh-keys';
import { defineTool, ToolError } from '@/tools/define';

const made = (type: KeyType) =>
    makeKey(type).catch((error: unknown) => {
        throw new ToolError(
            'Can’t make the key',
            error instanceof Error ? error.message : 'This browser refused to make the key.',
        );
    });

export type KeyPairResult = {
    algorithm: string;
    fingerprint: string;
    publicPem: string;
    privatePem: string;
    publicJwk: JsonWebKey;
    privateJwk: JsonWebKey;
    publicSsh: string;
    privateSsh: string;
};

const keyPairOptions = z.object({
    algorithm: z
        .enum(['ed25519', 'ecdsa-p256', 'rsa-3072', 'rsa-4096'])
        .default('ed25519')
        .describe('Ed25519 (small and fast), ECDSA P-256, or RSA 3072 or 4096 bits'),
});

export const keyPairGenerator = defineTool<typeof keyPairOptions, unknown, KeyPairResult>({
    id: 'key-pair-generator',
    description:
        'A new signing key pair as PEM (SPKI public, PKCS #8 private), JWK and OpenSSH, with its SSH fingerprint. Made on this device; the private key is never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'json',
    options: keyPairOptions,
    run: async (_, settings) => {
        const key = await made(settings.algorithm);
        return {
            algorithm: keyName(key.type),
            fingerprint: key.fingerprint,
            publicPem: pemOf('PUBLIC KEY', key.spki),
            privatePem: pemOf('PRIVATE KEY', key.pkcs8),
            publicJwk: key.publicJwk,
            privateJwk: key.privateJwk,
            publicSsh: sshPublicLine(key, ''),
            privateSsh: sshPrivateKey(key, ''),
        };
    },
    summary: (result) => [result.algorithm, result.fingerprint],
    downloads: [
        'Private key (PEM)',
        'Public key (PEM)',
        'Private key (OpenSSH)',
        'Public key (OpenSSH)',
        'JWK',
    ],
    emailText: (result) => result.publicPem,
    shareText: (result, withSecrets) =>
        `${result.publicPem.trim()}\n\n${withSecrets ? result.privatePem.trim() : `Private key: ${SECRET_MASK}`}`,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'rsa-key', slug: 'key-pair' },
    examples: [
        {
            input: null,
            options: { algorithm: 'ecdsa-p256' },
            result: {
                algorithm: 'ECDSA P-256',
                fingerprint: '',
                publicPem: '',
                privatePem: '',
                publicJwk: {},
                privateJwk: {},
                publicSsh: '',
                privateSsh: '',
            },
        },
    ],
});

export type SshKeyResult = {
    type: string;
    publicKey: string;
    privateKey: string;
    fingerprint: string;
};

const sshOptions = z.object({
    type: z
        .enum(['ed25519', 'ecdsa-p256', 'rsa-3072', 'rsa-4096'])
        .default('ed25519')
        .describe('Ed25519 is recommended; RSA for old servers'),
    comment: z
        .string()
        .max(200)
        .regex(/^[^\r\n]*$/, 'One line only')
        .default('')
        .describe('A label at the end of the public key, often you@computer'),
    format: z
        .enum(['openssh', 'pkcs8'])
        .default('openssh')
        .describe('The private key file: OpenSSH (ssh-keygen’s own) or PKCS #8 PEM'),
});

const sshFrom = (key: KeyMaterial, settings: z.infer<typeof sshOptions>): SshKeyResult => ({
    type: keyName(key.type),
    publicKey: sshPublicLine(key, settings.comment),
    privateKey:
        settings.format === 'openssh'
            ? sshPrivateKey(key, settings.comment)
            : pemOf('PRIVATE KEY', key.pkcs8),
    fingerprint: key.fingerprint,
});

export const sshKeyGenerator = defineTool<typeof sshOptions, unknown, SshKeyResult>({
    id: 'ssh-key-generator',
    description:
        'A new SSH key pair: the public key line for authorized_keys, the private key (OpenSSH or PKCS #8, no passphrase) and the SHA256 fingerprint ssh-keygen -l shows. Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'json',
    options: sshOptions,
    run: async (_, settings) => sshFrom(await made(settings.type), settings),
    summary: (result) => [result.type, result.fingerprint],
    downloads: ['Private key', 'Public key (.pub)'],
    emailText: (result) => result.publicKey,
    shareText: (result, withSecrets) =>
        `${result.publicKey.trim()}\n\n${withSecrets ? result.privateKey.trim() : `Private key: ${SECRET_MASK}`}`,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'rsa-key', slug: 'ssh' },
    examples: [
        {
            input: null,
            options: { type: 'ed25519', comment: 'you@laptop' },
            result: { type: 'Ed25519', publicKey: '', privateKey: '', fingerprint: '' },
        },
    ],
});

export type RsaKeyResult = {
    size: number;
    publicKey: string;
    privateKey: string;
    fingerprint: string;
};

const rsaOptions = z.object({
    size: z
        .enum(['2048', '3072', '4096'])
        .default('2048')
        .describe('Key size in bits: 3072 or more for keys meant to last past 2030'),
    format: z
        .enum(['pem', 'der-base64'])
        .default('pem')
        .describe('PEM files, or the raw DER bytes as one Base64 line'),
});

export const rsaKeyGenerator = defineTool<typeof rsaOptions, unknown, RsaKeyResult>({
    id: 'rsa-key-generator',
    description:
        'A new RSA key pair (public SPKI, private PKCS #8) with the SHA-256 fingerprint of the public key. Made on this device; the private key is never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'json',
    options: rsaOptions,
    run: async (_, settings) => {
        const key = await made(`rsa-${settings.size}`);
        const pem = settings.format === 'pem';
        return {
            size: Number(settings.size),
            publicKey: pem ? pemOf('PUBLIC KEY', key.spki) : base64Of(key.spki),
            privateKey: pem ? pemOf('PRIVATE KEY', key.pkcs8) : base64Of(key.pkcs8),
            fingerprint: await spkiFingerprint(key),
        };
    },
    summary: (result, settings) => [
        `RSA ${result.size} bits`,
        settings.format === 'pem' ? 'PEM' : 'DER as Base64',
    ],
    downloads: ['Private key', 'Public key'],
    emailText: (result) => result.publicKey,
    shareText: (result, withSecrets) =>
        `${result.publicKey.trim()}\n\n${withSecrets ? result.privateKey.trim() : `Private key: ${SECRET_MASK}`}`,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'rsa-key', slug: 'generate' },
    examples: [
        {
            input: null,
            options: { size: '2048' },
            result: { size: 2048, publicKey: '', privateKey: '', fingerprint: '' },
        },
    ],
});
