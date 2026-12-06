import { z } from 'zod';

import { inspectXml } from '@/features/json/engine/xml-inspect';
import { decodeAsnInput, parseAsn1 } from '@/features/security/asn1-inspector';
import {
    certificateSummaryJson,
    decodeCertificates,
} from '@/features/security/certificate-details';

import { noOptions, type Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';
import { CERT_ENDPOINTS } from './security-endpoints';

export const XML_INSPECT_ENDPOINT: Endpoint = {
    slug: 'inspect',
    task: 'xml-inspect',
    summary: 'XPath inspection',
    description: 'Query XML with XPath, with optional prefix=URI namespace mappings.',
    input: 'text',
    output: 'text',
    maxInput: 1_000_000,
    options: z.object({
        expression: z.string().max(1000).default(''),
        namespaces: z.string().max(5000).default(''),
    }),
    run: (options, input) => {
        const result = inspectXml(input, String(options.expression), String(options.namespaces));
        return carrying(result.output, 'xpath-result.txt', result);
    },
    shape: asData,
    example: {
        body: {
            input: '<items><item>One</item></items>',
            options: { expression: 'count(//item)' },
        },
        result: { output: '1', matches: 1, kind: 'number' },
    },
};

export const CERT_DETAILS_ENDPOINT: Endpoint = {
    slug: 'inspect',
    task: 'cert-details',
    summary: 'Inspect certificates and CSRs',
    description:
        'Decode certificates, bundles and CSRs. Verify the signatures of issuer links within a supplied bundle.',
    input: 'text',
    output: 'json',
    maxInput: 1_000_000,
    options: noOptions,
    run: async (_options, input) => {
        const result = await decodeCertificates(input);
        const text = certificateSummaryJson(result);
        return carrying(text, 'certificate-details.json', JSON.parse(text), 'application/json');
    },
    shape: asData,
    get example() {
        return {
            body: CERT_ENDPOINTS[0].example.body,
            result: {
                certificates: [
                    {
                        kind: 'certificate',
                        inputIndex: 1,
                        subject: ['CN=example.com', 'O=Example'],
                        issuer: ['CN=example.com', 'O=Example'],
                        subjectText: '',
                        issuerText: '',
                        serialNumber: '',
                        notBefore: '',
                        notAfter: '',
                        subjectAltNames: [
                            { type: 'DNS', value: 'example.com' },
                            { type: 'DNS', value: 'www.example.com' },
                        ],
                        publicKey: '',
                        signatureAlgorithm: '',
                        keyUsage: [],
                        extendedKeyUsage: [],
                        basicConstraints: { ca: true, critical: true },
                        sha1: '',
                        sha256: '',
                        subjectKeyId: '',
                        authorityKeyId: '',
                        crlDistributionPoints: [],
                        ocspUrls: [],
                        caIssuerUrls: [],
                        selfSigned: true,
                        validity: '',
                    },
                ],
            },
            varies: true,
        };
    },
};

const sampleNode = {
    offset: 0,
    header: 2,
    length: 1,
    tag: 2,
    tagClass: 'Universal',
    constructed: false,
    name: 'INTEGER',
    value: '42',
    hex: '2a',
    children: [],
};
export const ASN_ENDPOINTS: Endpoint[] = [
    {
        slug: 'inspect',
        task: 'asn-inspect',
        summary: 'Inspect ASN.1',
        description:
            'Inspect definite-length ASN.1 DER/BER structures as an offset and value tree.',
        input: 'text',
        output: 'json',
        maxInput: 3_000_000,
        secretReply: true,
        options: z.object({ format: z.enum(['hex', 'pem', 'base64']).default('hex') }),
        run: (options, input) => {
            const nodes = parseAsn1(
                decodeAsnInput(input, options.format as 'hex' | 'pem' | 'base64'),
            );
            return carrying(
                JSON.stringify(nodes, null, 2),
                'asn1-structure.json',
                { nodes },
                'application/json',
            );
        },
        shape: asData,
        example: { body: { input: '02012a' }, result: { nodes: [sampleNode] } },
    },
];
