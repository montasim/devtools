import { z } from 'zod';

import { AsnError, hexText, parseAsn1, type AsnNode } from '@/lib/asn1';
import { crc, crcEnd, crcStart, crcUpdate, CRC_PRESETS, type CrcPreset } from '@/lib/crc';
import { MAX_READ_BYTES } from '@/lib/file-limits';
import { byteLabel } from '@/lib/text-counts';
import { countOf } from '@/lib/text-tools';
import { base64Bytes, nameText, pemBlocks, readCertificate, type CertDetails } from '@/lib/x509';
import { defineTool, ToolError, type RunContext } from '@/tools/define';

const PRESETS = Object.keys(CRC_PRESETS) as [string, ...string[]];

export function hexInput(text: string) {
    const clean = text
        .trim()
        .replace(/0x/gi, '')
        .replace(/[\s:,-]+/g, '');
    if (!clean) throw new ToolError('Nothing to read', 'Paste the hex bytes.');
    if (/[^0-9a-f]/i.test(clean))
        throw new ToolError(
            'Not hex',
            `“${clean.match(/[^0-9a-f]/i)?.[0] ?? ''}” isn’t a hex digit. Use 0–9 and A–F; spaces, colons and 0x are ignored.`,
        );
    if (clean.length % 2)
        throw new ToolError('Odd number of hex digits', 'Every byte is two hex digits.');
    return Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

const checksumOptions = z.object({
    preset: z
        .enum(PRESETS)
        .default('CRC-32/ISO-HDLC')
        .describe('The CRC: CRC-32/ISO-HDLC is the zip and PNG one'),
    encoding: z
        .enum(['text', 'hex'])
        .default('text')
        .describe('Read the input as UTF-8 text or as hex bytes'),
});

export type ChecksumResult = {
    algorithm: string;
    hex: string;
    decimal: number;
    bytes: number;
    file?: string;
};

const FILE_PART = 8 * 1024 * 1024;

async function fileCrc(file: Blob, preset: CrcPreset, context: RunContext) {
    if (file.size > MAX_READ_BYTES)
        throw new ToolError(
            'File too large',
            `${file instanceof File ? `“${file.name}”` : 'This file'} is ${byteLabel(file.size)}. The checksum reads files up to 10 GB.`,
        );
    const state = crcStart(preset);
    for (let at = 0; at < file.size; at += FILE_PART) {
        if (context.signal.aborted) throw new ToolError('Stopped', 'The checksum was stopped.');
        let part: ArrayBuffer;
        try {
            part = await file.slice(at, at + FILE_PART).arrayBuffer();
        } catch {
            throw new ToolError(
                'Can’t read the file',
                'It may have been moved, changed or deleted. Open it again.',
            );
        }
        crcUpdate(state, new Uint8Array(part));
        context.progress(Math.min(at + FILE_PART, file.size), file.size);
    }
    return crcEnd(state);
}

const crcResult = (name: string, preset: CrcPreset, value: number, bytes: number) => ({
    algorithm: name,
    hex: value
        .toString(16)
        .toUpperCase()
        .padStart(preset.width / 4, '0'),
    decimal: value,
    bytes,
});

export const checksumTool = defineTool<typeof checksumOptions, string | Blob, ChecksumResult>({
    id: 'checksum',
    description:
        'A CRC checksum (CRC-8, CRC-16, CRC-32 or CRC-32C) of text as UTF-8 bytes, or of hex bytes, in hex and decimal.',
    input: 'text',
    output: 'json',
    options: checksumOptions,
    run: (input, settings, context) => {
        const preset = CRC_PRESETS[settings.preset];
        if (!preset) throw new ToolError('Unknown CRC', `Pick one of ${PRESETS.join(', ')}.`);
        if (typeof input !== 'string')
            return fileCrc(input, preset, context).then((value) => ({
                ...crcResult(settings.preset, preset, value, input.size),
                ...(input instanceof File ? { file: input.name } : {}),
            }));
        const bytes =
            settings.encoding === 'hex' ? hexInput(input) : new TextEncoder().encode(input);
        return crcResult(settings.preset, preset, crc(bytes, preset), bytes.length);
    },
    summary: (result) => [result.algorithm, countOf(result.bytes, 'byte')],
    downloads: ['Text', 'JSON'],
    emailText: (result) => checksumLines(result),
    effects: 'none',
    runsIn: 'page',
    api: { group: 'checksum', slug: 'crc' },
    examples: [
        {
            input: '123456789',
            options: {},
            result: {
                algorithm: 'CRC-32/ISO-HDLC',
                hex: 'CBF43926',
                decimal: 3421780262,
                bytes: 9,
            },
        },
    ],
});

export const checksumLines = (result: ChecksumResult) =>
    [
        ...(result.file ? [`File       ${result.file}`] : []),
        `Algorithm  ${result.algorithm}`,
        `Hex        ${result.hex}`,
        `Decimal    ${result.decimal}`,
        `Bytes      ${result.bytes.toLocaleString('en')}`,
    ].join('\n');

export type AsnTree = {
    format: string;
    bytes: number;
    nodes: AsnTreeNode[];
};

export type AsnTreeNode = {
    offset: number;
    header: number;
    length: number;
    name: string;
    tagClass: string;
    tag: number;
    constructed: boolean;
    value: string;
    hex?: string;
    children: AsnTreeNode[];
};

const treeOf = (nodes: AsnNode[]): AsnTreeNode[] =>
    nodes.map((node) => ({
        offset: node.offset,
        header: node.header,
        length: node.length,
        name: node.name,
        tagClass: node.tagClass,
        tag: node.tag,
        constructed: node.constructed,
        value: node.value,
        ...(!node.constructed &&
        !node.children.length &&
        node.bytes.length &&
        (!node.value || node.tag === 3)
            ? { hex: hexText(node.bytes, 64) }
            : {}),
        children: treeOf(node.children),
    }));

const asnOptions = z.object({
    format: z
        .enum(['auto', 'hex', 'base64', 'pem'])
        .default('auto')
        .describe('How the bytes are written: auto, hex, Base64 or a PEM block'),
});

function asnBytes(text: string, format: string): { format: string; bytes: Uint8Array } {
    const trimmed = text.trim();
    const pem = format === 'pem' || (format === 'auto' && trimmed.startsWith('-----BEGIN'));
    if (pem) {
        const [block, ...more] = pemBlocks(trimmed);
        if (!block)
            throw new AsnError('No PEM block found: it should start with -----BEGIN …-----.');
        if (more.length) throw new AsnError('Paste one PEM block at a time.');
        return { format: `PEM (${block.label})`, bytes: block.der };
    }
    const hex = format === 'hex' || (format === 'auto' && /^(?:0x)?[0-9a-f\s:,-]+$/i.test(trimmed));
    if (hex) return { format: 'Hex', bytes: hexInput(trimmed) };
    return { format: 'Base64', bytes: base64Bytes(trimmed) };
}

const asError = (error: unknown): never => {
    if (error instanceof ToolError) throw error;
    if (error instanceof AsnError) throw new ToolError('Can’t read this', error.message);
    throw error;
};

export const asn1Inspector = defineTool<typeof asnOptions, string, AsnTree>({
    id: 'asn-1-inspector',
    description:
        'The ASN.1 structure of DER bytes written as hex, Base64 or a PEM block: each item’s offset, tag, length and value, with OIDs named and wrapped DER opened.',
    input: 'text',
    output: 'json',
    options: asnOptions,
    run: (text, settings) => {
        try {
            if (!text.trim())
                throw new ToolError('Nothing to read', 'Paste DER as hex, Base64 or PEM.');
            const { format, bytes } = asnBytes(text, settings.format);
            return { format, bytes: bytes.length, nodes: treeOf(parseAsn1(bytes)) };
        } catch (error) {
            return asError(error);
        }
    },
    summary: (tree) => {
        let count = 0;
        const walk = (nodes: AsnTreeNode[]) =>
            nodes.forEach((node) => {
                count++;
                walk(node.children);
            });
        walk(tree.nodes);
        return [`${tree.format} · ${countOf(tree.bytes, 'byte')}`, countOf(count, 'item')];
    },
    downloads: ['Text', 'JSON'],
    emailText: (tree) => asnLines(tree),
    effects: 'none',
    runsIn: 'page',
    api: { group: 'asn1', slug: 'inspect' },
    examples: [
        {
            input: '02012a',
            options: {},
            result: {
                format: 'Hex',
                bytes: 3,
                nodes: [
                    {
                        offset: 0,
                        header: 2,
                        length: 1,
                        name: 'INTEGER',
                        tagClass: 'Universal',
                        tag: 2,
                        constructed: false,
                        value: '42',
                        children: [],
                    },
                ],
            },
        },
    ],
});

export function asnLines(tree: AsnTree) {
    const out: string[] = [];
    const walk = (nodes: AsnTreeNode[], depth: number) =>
        nodes.forEach((node) => {
            const size =
                node.constructed || node.children.length ? ` (${node.children.length})` : '';
            const detail = node.value || node.hex || '';
            out.push(
                `${String(node.offset).padStart(5)}  ${'  '.repeat(depth)}${node.name}${size}${detail ? `  ${detail}` : ''}`,
            );
            walk(node.children, depth + 1);
        });
    walk(tree.nodes, 0);
    return out.join('\n');
}

const certOptions = z.object({
    at: z
        .string()
        .datetime({ offset: true })
        .optional()
        .describe('Check validity at this time (ISO 8601); leave it out for now'),
});

export type CertReport = { certificates: CertDetails[] };

const NOT_A_CERTIFICATE = new ToolError(
    'Not a certificate',
    'Paste the whole PEM block, from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----, or the certificate as Base64.',
);

function bareCertificate(text: string) {
    try {
        const der = base64Bytes(text);
        if (der[0] === 0x30 && der.length > 64) return der;
    } catch {
        throw NOT_A_CERTIFICATE;
    }
    throw NOT_A_CERTIFICATE;
}

async function certificatesIn(text: string, now: number) {
    const trimmed = text.trim();
    if (!trimmed)
        throw new ToolError(
            'Nothing to read',
            'Paste a certificate: the -----BEGIN CERTIFICATE----- block.',
        );
    const blocks = trimmed.startsWith('-----BEGIN')
        ? pemBlocks(trimmed)
        : [{ label: 'CERTIFICATE', der: bareCertificate(trimmed) }];
    if (!blocks.length)
        throw new ToolError(
            'No certificate found',
            'Paste the whole PEM block, BEGIN and END lines included.',
        );
    const wanted = blocks.filter((block) =>
        /^(?:X509 |TRUSTED )?CERTIFICATE$|CERTIFICATE REQUEST$/.test(block.label),
    );
    if (!wanted.length)
        throw new ToolError(
            'Not a certificate',
            `This is a ${blocks[0]?.label ?? 'different'} block. Paste a CERTIFICATE or CERTIFICATE REQUEST; private keys never belong here.`,
        );
    return Promise.all(wanted.map((block) => readCertificate(block.der, now)));
}

export const certificateDecoder = defineTool<typeof certOptions, string, CertReport>({
    id: 'certificate-decoder',
    description:
        'What a PEM certificate, chain or signing request says: subject, issuer, validity (and whether it is valid now), serial, signature, public key, names it covers, every extension and SHA-256 and SHA-1 fingerprints. Nothing is fetched or checked online.',
    input: 'text',
    output: 'json',
    options: certOptions,
    run: async (text, settings) => {
        try {
            return {
                certificates: await certificatesIn(
                    text,
                    settings.at ? Date.parse(settings.at) : Date.now(),
                ),
            };
        } catch (error) {
            return asError(error);
        }
    },
    summary: (report) => {
        const [first] = report.certificates;
        const count = report.certificates.length;
        if (!first) return [];
        return [
            count > 1
                ? countOf(count, 'certificate')
                : first.kind === 'request'
                  ? 'Signing request'
                  : 'Certificate',
            first.status
                ? first.daysLeft !== undefined
                    ? `${first.status} · ${countOf(first.daysLeft, 'day')} left`
                    : first.status
                : first.publicKey,
        ];
    },
    downloads: ['Text', 'JSON'],
    emailText: (report) => certLines(report),
    effects: 'none',
    runsIn: 'page',
    varies: true,
    api: { group: 'cert-decoder', slug: 'decode' },
    examples: [],
});

const SAN = 'X509v3 Subject Alternative Name';

function certRows(cert: CertDetails): [string, string][] {
    const san = cert.extensions.find((extension) => extension.name === SAN);
    return [
        ['Subject', nameText(cert.subject)],
        ...(cert.kind === 'certificate'
            ? ([
                  [
                      'Issuer',
                      cert.selfSigned
                          ? `${nameText(cert.issuer)} (self-signed)`
                          : nameText(cert.issuer),
                  ],
                  [
                      'Status',
                      cert.daysLeft !== undefined
                          ? `${cert.status} · ${countOf(cert.daysLeft, 'day')} left`
                          : cert.status,
                  ],
                  ['Valid from', cert.notBefore],
                  ['Valid until', cert.notAfter],
                  ['Serial number', cert.serialNumber],
              ] as [string, string][])
            : ([['Kind', 'Certificate signing request']] as [string, string][])),
        ['Version', String(cert.version)],
        ['Signature', cert.signatureAlgorithm],
        ['Public key', cert.publicKey],
        ...(cert.subjectAltNames.length
            ? ([
                  [
                      'Names',
                      `${cert.subjectAltNames.join(', ')}${san?.critical ? ' (critical)' : ''}`,
                  ],
              ] as [string, string][])
            : []),
        ...cert.extensions
            .filter((extension) => extension.name !== SAN || !cert.subjectAltNames.length)
            .map((extension): [string, string] => [
                extension.name.replace(/^X509v3 /, ''),
                `${extension.value.join(', ')}${extension.critical ? ' (critical)' : ''}`,
            ]),
        ['SHA-256', cert.sha256],
        ['SHA-1', cert.sha1],
    ];
}

export function certLines(report: CertReport) {
    const total = report.certificates.length;
    return report.certificates
        .map((cert, at) => {
            const rows = certRows(cert);
            const width = Math.max(...rows.map(([label]) => label.length)) + 2;
            return [
                ...(total > 1 ? [`Certificate ${at + 1} of ${total}`] : []),
                ...rows.map(([label, value]) => `${label.padEnd(width)}${value}`),
            ].join('\n');
        })
        .join('\n\n');
}
