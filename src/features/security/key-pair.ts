import { generateSshKey, openSshPrivate, pkcs8Pem, publicLine, spkiPem, type SshType } from './ssh';

export async function generateKeyPair(type: SshType) {
    const key = await generateSshKey(type);
    return {
        fingerprint: key.fingerprint,
        publicPem: spkiPem(key),
        privatePem: pkcs8Pem(key),
        publicJwk: JSON.stringify(key.publicJwk, null, 2),
        privateJwk: JSON.stringify(key.privateJwk, null, 2),
        publicSsh: publicLine(key, ''),
        privateSsh: openSshPrivate(key, ''),
    };
}
export type KeyPair = Awaited<ReturnType<typeof generateKeyPair>>;
