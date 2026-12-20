import { parseAsn1 } from '@/lib/asn1';
import { base64Bytes, pemBlocks } from '@/lib/x509';

const KEY_WORDS = /PRIVATE KEY|b3BlbnNzaC1rZXktdjE|"d"\s*:\s*"[A-Za-z0-9_-]{16,}/;

const MOST_CHECKED = 64 * 1024;

function bytesOf(text: string): Uint8Array[] {
    const blocks = pemBlocks(text);
    if (blocks.length) return blocks.map((block) => block.der);
    const clean = text.replace(/0x/gi, '').replace(/[\s:,-]+/g, '');
    if (/^[0-9a-f]+$/i.test(clean) && clean.length % 2 === 0)
        return [Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16))];
    try {
        return [base64Bytes(text)];
    } catch {
        return [];
    }
}

function isKeyStructure(der: Uint8Array) {
    try {
        const [top] = parseAsn1(der);
        const first = top?.children[0];
        if (!top || top.name !== 'SEQUENCE' || top.children.length < 2 || !first) return false;
        return first.name === 'INTEGER' && first.bytes.length === 1 && (first.bytes[0] ?? 9) <= 3;
    } catch {
        return false;
    }
}

export function isPrivateKey(text: string) {
    if (KEY_WORDS.test(text)) return true;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > MOST_CHECKED) return false;
    try {
        return bytesOf(trimmed).some(isKeyStructure);
    } catch {
        return false;
    }
}

const PKCS8_ED25519 = 'MC4CAQAwBQYDK2VwBCIEIGMh6CZYgQr6hD0B+1J4Lx2yk5yJ0wF2r3cEJbzN1Xmq';
const CERT_START =
    'MIIBkzCCATigAwIBAgIUPGEEShuYHcVxJ+h3U+5Khvs5N5cwCgYIKoZIzj0EAwIwEzERMA8GA1UEAwwIZWMgUC0yNTYwHhcNMjYxMjIwMDczNTAwWhcNMjcwMTE5MDcz';

console.assert(
    isPrivateKey(PKCS8_ED25519) &&
        isPrivateKey(`-----BEGIN PRIVATE KEY-----\n${PKCS8_ED25519}\n-----END PRIVATE KEY-----`) &&
        isPrivateKey('-----BEGIN PGP PRIVATE KEY BLOCK-----') &&
        isPrivateKey(
            Array.from(base64Bytes(PKCS8_ED25519), (byte) =>
                byte.toString(16).padStart(2, '0'),
            ).join(' '),
        ) &&
        !isPrivateKey(CERT_START) &&
        !isPrivateKey('hello world') &&
        !isPrivateKey('3082'),
    'private keys are found by their structure, not only their header',
);
