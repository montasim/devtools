import {
    AsnError,
    hexText,
    integerText,
    oidName,
    oidText,
    parseAsn1,
    timeOf,
    type AsnNode,
} from '@/lib/asn1';

export type NamePart = { label: string; value: string };

export type CertExtension = { name: string; oid: string; critical: boolean; value: string[] };

export type CertDetails = {
    kind: 'certificate' | 'request';
    version: number;
    serialNumber: string;
    signatureAlgorithm: string;
    subject: NamePart[];
    issuer: NamePart[];
    selfSigned: boolean;
    notBefore: string;
    notAfter: string;
    status: 'Valid' | 'Expired' | 'Not yet valid' | '';
    daysLeft?: number;
    publicKey: string;
    subjectAltNames: string[];
    extensions: CertExtension[];
    sha256: string;
    sha1: string;
};

const SHORT: Record<string, string> = {
    commonName: 'CN',
    organizationName: 'O',
    organizationalUnitName: 'OU',
    countryName: 'C',
    stateOrProvinceName: 'ST',
    localityName: 'L',
    domainComponent: 'DC',
    emailAddress: 'emailAddress',
    serialNumber: 'serialNumber',
    streetAddress: 'street',
    postalCode: 'postalCode',
    givenName: 'GN',
    surname: 'SN',
    title: 'title',
    userId: 'UID',
    businessCategory: 'businessCategory',
    jurisdictionCountryName: 'jurisdictionC',
};

const SIGNATURES: Record<string, string> = {
    sha1WithRSAEncryption: 'RSA with SHA-1',
    sha256WithRSAEncryption: 'RSA with SHA-256',
    sha384WithRSAEncryption: 'RSA with SHA-384',
    sha512WithRSAEncryption: 'RSA with SHA-512',
    rsassaPss: 'RSA-PSS',
    'ecdsa-with-SHA256': 'ECDSA with SHA-256',
    'ecdsa-with-SHA384': 'ECDSA with SHA-384',
    'ecdsa-with-SHA512': 'ECDSA with SHA-512',
    ED25519: 'Ed25519',
    ED448: 'Ed448',
};

const CURVES: Record<string, string> = {
    prime256v1: 'P-256',
    secp384r1: 'P-384',
    secp521r1: 'P-521',
};

const KEY_USAGE = [
    'Digital Signature',
    'Non Repudiation',
    'Key Encipherment',
    'Data Encipherment',
    'Key Agreement',
    'Certificate Sign',
    'CRL Sign',
    'Encipher Only',
    'Decipher Only',
];

const kids = (node: AsnNode | undefined) => node?.children ?? [];
const isContext = (node: AsnNode | undefined, tag: number) =>
    node?.tagClass === 'Context-specific' && node.tag === tag;

const named = (oid: string) => oidName(oid) ?? oid;

const policyName = (oid: string) => {
    const name = oidName(oid);
    return name ? `${name} (${oid})` : oid;
};

const textOf = (node: AsnNode | undefined) =>
    node?.value ? node.value : node ? new TextDecoder().decode(node.bytes) : '';

export function nameOf(node: AsnNode | undefined): NamePart[] {
    return kids(node).flatMap((set) =>
        kids(set).map((pair) => {
            const [type, value] = kids(pair);
            const oid = oidText(type);
            const long = oidName(oid);
            return { label: (long && SHORT[long]) ?? long ?? oid, value: textOf(value) };
        }),
    );
}

export const nameText = (parts: NamePart[]) =>
    parts.map((part) => `${part.label}=${part.value}`).join(', ');

const algorithmOf = (node: AsnNode | undefined) => {
    const name = named(oidText(kids(node)[0]));
    return SIGNATURES[name] ?? name;
};

const timeText = (node: AsnNode | undefined) => {
    if (!node) return '';
    const date = timeOf(node.tag, new TextDecoder().decode(node.bytes));
    if (!date) throw new AsnError('A validity date isn’t in UTCTime or GeneralizedTime form.');
    return date.toISOString().replace('.000', '');
};

function publicKeyOf(node: AsnNode | undefined) {
    const [algorithm, key] = kids(node);
    const [type, parameter] = kids(algorithm);
    const name = named(oidText(type));
    if (name === 'rsaEncryption') {
        const modulus = kids(key?.children[0])[0];
        const bytes = modulus?.bytes ?? new Uint8Array();
        const start = bytes[0] === 0 ? 1 : 0;
        const bits = (bytes.length - start) * 8 - Math.clz32(bytes[start] ?? 0) + 24;
        return `RSA ${bits} bits`;
    }
    if (name === 'id-ecPublicKey') {
        const curve = named(oidText(parameter));
        return `ECDSA ${CURVES[curve] ?? curve}`;
    }
    if (name === 'ED25519') return 'Ed25519';
    if (name === 'ED448') return 'Ed448';
    return name;
}

function generalNames(node: AsnNode | undefined) {
    return kids(node).map((entry) => {
        const text = new TextDecoder().decode(entry.bytes);
        if (entry.tagClass !== 'Context-specific') return hexText(entry.bytes);
        if (entry.tag === 2) return `DNS:${text}`;
        if (entry.tag === 1) return `email:${text}`;
        if (entry.tag === 6) return `URI:${text}`;
        if (entry.tag === 7) {
            const bytes = [...entry.bytes];
            if (bytes.length === 4) return `IP Address:${bytes.join('.')}`;
            if (bytes.length === 16)
                return `IP Address:${Array.from({ length: 8 }, (_, at) =>
                    (((bytes[at * 2] ?? 0) << 8) | (bytes[at * 2 + 1] ?? 0))
                        .toString(16)
                        .toUpperCase(),
                ).join(':')}`;
            return `IP Address:${hexText(entry.bytes)}`;
        }
        if (entry.tag === 8)
            return `Registered ID:${named(oidText({ ...entry, tagClass: 'Universal', tag: 6 }))}`;
        if (entry.tag === 4) return `DirName:${nameText(nameOf(entry.children[0]))}`;
        return `othername:${hexText(entry.bytes, 32)}`;
    });
}

const keyId = (bytes: Uint8Array) => hexText(bytes).replace(/ /g, ':');

function extensionValue(oid: string, inner: AsnNode | undefined): string[] {
    const name = oidName(oid);
    if (!inner) return [];
    if (name === 'X509v3 Subject Alternative Name' || name === 'X509v3 Issuer Alternative Name')
        return generalNames(inner);
    if (name === 'X509v3 Basic Constraints') {
        const parts = kids(inner);
        const ca = parts.find((part) => part.tag === 1)?.value === 'true';
        const length = parts.find((part) => part.tag === 2);
        return [`CA:${ca ? 'TRUE' : 'FALSE'}${length ? `, pathlen:${integerText(length)}` : ''}`];
    }
    if (name === 'X509v3 Key Usage') {
        const unused = inner.bytes[0] ?? 0;
        const bits = [...inner.bytes.subarray(1)];
        const total = bits.length * 8 - unused;
        return KEY_USAGE.filter(
            (_, at) => at < total && ((bits[at >> 3] ?? 0) >> (7 - (at & 7))) & 1,
        );
    }
    if (name === 'X509v3 Extended Key Usage')
        return kids(inner).map((part) => named(oidText(part)));
    if (name === 'X509v3 Subject Key Identifier') return [keyId(inner.bytes)];
    if (name === 'X509v3 Authority Key Identifier')
        return kids(inner)
            .filter((part) => isContext(part, 0))
            .map((part) => keyId(part.bytes));
    if (name === 'X509v3 CRL Distribution Points')
        return kids(inner).flatMap((point) =>
            kids(kids(point)[0]).flatMap((full) => generalNames(full)),
        );
    if (name === 'Authority Information Access')
        return kids(inner).map((access) => {
            const [method, location] = kids(access);
            return `${named(oidText(method))} - ${generalNames({ ...access, children: location ? [location] : [] })[0] ?? ''}`;
        });
    if (name === 'X509v3 Certificate Policies')
        return kids(inner).map((policy) => `Policy: ${policyName(oidText(kids(policy)[0]))}`);
    return [hexText(inner.tagClass === 'Universal' ? inner.bytes : inner.bytes, 48)];
}

function extensionsOf(list: AsnNode[]): CertExtension[] {
    return list.map((extension) => {
        const parts = kids(extension);
        const oid = oidText(parts[0]);
        const critical = parts[1]?.tag === 1 && parts[1].value === 'true';
        const holder = parts[parts.length - 1];
        let value: string[];
        try {
            const inner = holder?.encapsulated
                ? holder.children[0]
                : parseAsn1(holder?.bytes ?? new Uint8Array())[0];
            value = inner
                ? extensionValue(oid, inner)
                : [hexText(holder?.bytes ?? new Uint8Array(), 48)];
        } catch {
            value = [hexText(holder?.bytes ?? new Uint8Array(), 48)];
        }
        return { name: oidName(oid) ?? oid, oid, critical, value };
    });
}

const digestOf = async (name: 'SHA-256' | 'SHA-1', bytes: Uint8Array) =>
    hexText(
        new Uint8Array(await crypto.subtle.digest(name, bytes as Uint8Array<ArrayBuffer>)),
    ).replace(/ /g, ':');

const DAY = 86_400_000;

export async function readCertificate(der: Uint8Array, now: number): Promise<CertDetails> {
    const [root, ...extra] = parseAsn1(der);
    if (!root || extra.length || root.tag !== 16 || root.tagClass !== 'Universal')
        throw new AsnError('This isn’t one certificate: it should be a single SEQUENCE.');
    const [info, signature] = kids(root);
    const fields = kids(info);
    const request =
        fields[0]?.tag === 2 &&
        fields[0].tagClass === 'Universal' &&
        fields.length <= 4 &&
        !isContext(fields[0], 0) &&
        kids(fields[1]).every((set) => set.tag === 17);
    if (request && fields.length >= 3 && fields[2]?.tag === 16 && kids(fields[2])[0]?.tag === 16) {
        const [version, subject, key, attributes] = fields;
        const requested = kids(attributes).find(
            (attribute) => oidName(oidText(kids(attribute)[0])) === 'Extension Request',
        );
        const extensions = extensionsOf(kids(kids(kids(requested)[1])[0]));
        return {
            kind: 'request',
            version: Number(integerText(version)) + 1,
            serialNumber: '',
            signatureAlgorithm: algorithmOf(signature),
            subject: nameOf(subject),
            issuer: [],
            selfSigned: false,
            notBefore: '',
            notAfter: '',
            status: '',
            publicKey: publicKeyOf(key),
            subjectAltNames:
                extensions.find((extension) => extension.name === 'X509v3 Subject Alternative Name')
                    ?.value ?? [],
            extensions,
            sha256: await digestOf('SHA-256', der),
            sha1: await digestOf('SHA-1', der),
        };
    }
    const versioned = isContext(fields[0], 0);
    const [serial, , issuer, validity, subject, key, ...rest] = versioned
        ? fields.slice(1)
        : fields;
    if (!serial || !issuer || !validity || !subject || !key)
        throw new AsnError('This isn’t an X.509 certificate: parts of it are missing.');
    const version = versioned ? Number(integerText(kids(fields[0])[0])) + 1 : 1;
    const [from, to] = kids(validity);
    const notBefore = timeText(from);
    const notAfter = timeText(to);
    const start = Date.parse(notBefore);
    const end = Date.parse(notAfter);
    const extensions = extensionsOf(kids(kids(rest.find((part) => isContext(part, 3)))[0]));
    const subjectParts = nameOf(subject);
    const issuerParts = nameOf(issuer);
    return {
        kind: 'certificate',
        version,
        serialNumber: hexText(serial.bytes).replace(/ /g, ''),
        signatureAlgorithm: algorithmOf(signature),
        subject: subjectParts,
        issuer: issuerParts,
        selfSigned: nameText(subjectParts) === nameText(issuerParts),
        notBefore,
        notAfter,
        status: now < start ? 'Not yet valid' : now > end ? 'Expired' : 'Valid',
        ...(now >= start && now <= end ? { daysLeft: Math.floor((end - now) / DAY) } : {}),
        publicKey: publicKeyOf(key),
        subjectAltNames:
            extensions.find((extension) => extension.name === 'X509v3 Subject Alternative Name')
                ?.value ?? [],
        extensions,
        sha256: await digestOf('SHA-256', der),
        sha1: await digestOf('SHA-1', der),
    };
}

export type PemBlock = { label: string; der: Uint8Array };

export function base64Bytes(text: string) {
    const clean = text.replace(/\s+/g, '');
    if (!clean || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1)
        throw new AsnError('The text isn’t valid Base64.');
    return Uint8Array.from(atob(clean.padEnd(Math.ceil(clean.length / 4) * 4, '=')), (c) =>
        c.charCodeAt(0),
    );
}

export function pemBlocks(text: string): PemBlock[] {
    const blocks: PemBlock[] = [];
    const pattern = /-----BEGIN ([A-Z0-9 #]+)-----([\s\S]*?)-----END ([A-Z0-9 #]+)-----/g;
    for (const match of text.matchAll(pattern)) {
        const [, label = '', body = '', closing = ''] = match;
        if (label !== closing)
            throw new AsnError(`A PEM block begins with ${label} but ends with ${closing}.`);
        const lines = body.split(/\r?\n/).filter((line) => !/^[\w-]+:/.test(line));
        blocks.push({ label, der: base64Bytes(lines.join('')) });
    }
    return blocks;
}

console.assert(
    pemBlocks(
        '-----BEGIN X-----\r\nAAEC\r\n-----END X-----\n-----BEGIN Y-----\nAw==\n-----END Y-----',
    )
        .map((block) => `${block.label}:${[...block.der].join(',')}`)
        .join(' ') === 'X:0,1,2 Y:3',
    'PEM blocks read with CRLF and several in a row',
);
