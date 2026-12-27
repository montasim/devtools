import { z } from 'zod';

import { calcResult } from '@/lib/calc-results';
import { defineTool, ToolError } from '@/tools/define';

type CalcSetup = {
    id: string;
    description: string;
    options: z.ZodRawShape;
    api: [string, string];
    example: [Record<string, unknown>, string];
};

function calculator(setup: CalcSetup) {
    const read = (options: Record<string, unknown>) => {
        const result = calcResult(setup.id, options as Record<string, string | number | boolean>);
        if (!result || result.value === '—')
            throw new ToolError('Check the values', result?.detail ?? 'One of them can’t be read.');
        return result;
    };
    return defineTool<z.ZodObject, unknown, string>({
        id: setup.id,
        description: setup.description,
        input: 'none',
        output: 'text',
        options: z.object(setup.options),
        run: (_input, options) => {
            const { value, detail, rows } = read(options);
            const list = (rows ?? []) as [string, string][];
            const width = Math.max(0, ...list.map(([name]) => name.length));
            return [
                value,
                ...(detail ? [detail] : []),
                ...(list.length ? [''] : []),
                ...list.map(([name, text]) => `${name.padEnd(width)}  ${text}`),
            ].join('\n');
        },
        summary: (_result, options) => {
            const { value, detail } = read(options);
            return [value, ...(detail ? [detail] : [])];
        },
        downloads: ['Text'],
        emailText: (result) => result,
        effects: 'none',
        runsIn: 'page',
        api: { group: setup.api[0], slug: setup.api[1] },
        examples: [{ input: null, options: setup.example[0], result: setup.example[1] }],
    });
}

const KINDS = [
    'major',
    'minor',
    'patch',
    'premajor',
    'preminor',
    'prepatch',
    'prerelease',
] as const;

export const calculators = [
    calculator({
        id: 'timestamp-converter',
        description:
            'Convert a Unix timestamp in seconds, milliseconds, microseconds or nanoseconds to a date, or a date to a timestamp.',
        options: {
            value: z.string().default('').describe('A Unix timestamp or a date'),
            unit: z
                .enum(['Auto', 'Seconds', 'Milliseconds', 'Microseconds', 'Nanoseconds'])
                .default('Auto')
                .describe('The unit of the timestamp; Auto goes by its size'),
            zone: z.string().default('UTC').describe('Time zone, such as Asia/Dhaka'),
            output: z
                .enum(['ISO 8601', 'RFC 2822', 'Unix seconds', 'Unix milliseconds'])
                .default('ISO 8601')
                .describe('The format of the main result'),
        },
        api: ['timestamp', 'convert'],
        example: [
            { value: '0' },
            '1970-01-01T00:00:00Z\nThursday, 1 January 1970 at 00:00:00 UTC\n\nRFC 2822           Thu, 01 Jan 1970 00:00:00 +0000\nUnix seconds       0\nUnix milliseconds  0\nRead as            seconds',
        ],
    }),
    calculator({
        id: 'semver-calculator',
        description:
            'Work out the next semantic version, check a version against a range, and compare two versions.',
        options: {
            version: z.string().default('').describe('The version, such as 1.4.2'),
            compare: z.string().default('').describe('Another version to compare it with'),
            range: z.string().default('').describe('A range such as ^1.2.0 to check it against'),
            kind: z.enum(KINDS).default('patch').describe('Which part to raise'),
            preid: z.string().default('').describe('Pre-release label, such as beta'),
        },
        api: ['semver', 'bump'],
        example: [
            { version: '1.2.3', range: '', kind: 'minor', compare: '1.2.3-beta.1' },
            '1.3.0\nNext minor after 1.2.3 · newer than 1.2.3-beta.1\n\nmajor       2.0.0\npatch       1.2.4\npremajor    2.0.0-0\npreminor    1.3.0-0\nprepatch    1.2.4-0\nprerelease  1.2.4-0',
        ],
    }),
    calculator({
        id: 'subnet-calculator',
        description:
            'The network, broadcast, mask and host range of an IPv4 address with a prefix.',
        options: {
            cidr: z.string().default('').describe('An address with a prefix, such as 10.0.0.5/24'),
        },
        api: ['ip', 'cidr'],
        example: [
            { cidr: '192.168.10.77/26' },
            '192.168.10.64/26\n62 usable hosts · Private (RFC 1918)\n\nNetwork     192.168.10.64\nBroadcast   192.168.10.127\nNetmask     255.255.255.192\nWildcard    0.0.0.63\nFirst host  192.168.10.65\nLast host   192.168.10.126\nAddresses   64',
        ],
    }),
    calculator({
        id: 'subnet-splitter',
        description: 'Split an IPv4 network into smaller equal subnets, with the hosts of each.',
        options: {
            network: z.string().default('').describe('The network to split'),
            prefix: z
                .number()
                .int()
                .min(0)
                .max(32)
                .default(26)
                .describe('The prefix length of each part'),
        },
        api: ['ip', 'split-subnet'],
        example: [
            { network: '10.0.0.0/24', prefix: 25 },
            '2 × /25\n126 usable hosts each, from 10.0.0.0/24\n\n10.0.0.0/25    10.0.0.1 – 10.0.0.126\n10.0.0.128/25  10.0.0.129 – 10.0.0.254',
        ],
    }),
    calculator({
        id: 'ip-range-to-cidr',
        description: 'The fewest CIDR blocks that cover an IPv4 range exactly.',
        options: {
            range: z
                .string()
                .default('')
                .describe('The first and last address, with a dash between'),
        },
        api: ['ip', 'range-to-cidr'],
        example: [
            { range: '10.0.0.0 - 10.0.0.2' },
            '2 blocks\n3 addresses, 10.0.0.0 – 10.0.0.2\n\n10.0.0.0/31  2 from 10.0.0.0\n10.0.0.2/32  1 from 10.0.0.2',
        ],
    }),
    calculator({
        id: 'ip-address-converter',
        description:
            'Write an IPv4 address as dotted decimal, integer, hex, binary and mapped IPv6.',
        options: {
            address: z.string().default('').describe('An IPv4 address, integer or 0x hex'),
        },
        api: ['ip', 'convert'],
        example: [
            { address: '3232235786' },
            '192.168.1.10\nPrivate (RFC 1918)\n\nDotted decimal  192.168.1.10\nInteger         3232235786\nHex             0xC0A8010A\nBinary          11000000.10101000.00000001.00001010\nIPv6 mapped     ::ffff:c0a8:010a',
        ],
    }),
    calculator({
        id: 'ipv6-calculator',
        description:
            'Compress, expand and analyze an IPv6 address, with its network, range, type and reverse DNS name.',
        options: {
            address: z.string().default('').describe('An IPv6 address, with or without a prefix'),
        },
        api: ['ip', 'ipv6'],
        example: [
            { address: 'FE80:0:0:0:0:0:0:1' },
            'fe80::1\nLink-local\n\nExpanded     fe80:0000:0000:0000:0000:0000:0000:0001\nInteger      338288524927261089654018896841347694593\nReverse DNS  1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.e.f.ip6.arpa',
        ],
    }),
    calculator({
        id: 'chmod-calculator',
        description:
            'Turn file permissions between octal and symbolic, say who can do what, and write the chmod command.',
        options: {
            file: z.string().default('file').describe('The file or folder name'),
            octal: z.string().default('').describe('Octal mode, such as 755'),
            symbolic: z
                .string()
                .default('')
                .describe('Symbolic mode, such as rwxr-xr-x or u=rwx,g=rx,o=rx'),
            'common-modes': z.string().default('').describe('A usual mode, such as 644'),
            special: z.string().default('').describe('setuid, setgid or sticky'),
        },
        api: ['chmod', 'convert'],
        example: [
            { octal: '755' },
            'chmod 755 file\nrwxr-xr-x · from octal\n\nOwner          Can read, write and run\nGroup          Can read and run\nEveryone else  Can read and run',
        ],
    }),
    calculator({
        id: 'number-base-converter',
        description:
            'Convert whole numbers between binary, octal, decimal, hex and any base up to 36.',
        options: {
            value: z.string().default('').describe('The number to convert'),
            readAs: z
                .enum(['binary', 'octal', 'decimal', 'hex'])
                .default('decimal')
                .describe('The base the number is written in'),
            bits: z.number().int().min(1).max(128).default(32).describe('Bits to keep'),
            signed: z.boolean().default(false).describe('Read the top bit as a minus sign'),
            alsoBase: z.number().int().min(2).max(36).default(36).describe('Another base to show'),
        },
        api: ['number-base', 'convert'],
        example: [
            { value: 'ff', readAs: 'hex', bits: 8, signed: true, alsoBase: 3 },
            '-1\n8-bit signed · overflows, wrapped\n\nBinary  1111 1111\nOctal   377\nHex     0xFF\nBase 3  100110',
        ],
    }),
];
