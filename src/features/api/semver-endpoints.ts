import { z } from 'zod';

import { bump, BUMPS, type Bump, check, sortVersions } from '@/features/utilities/semver';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

/** The REST API of Semver: npm's own `semver` package, the same code the page runs. */
export const SEMVER_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'semver-check',
        summary: 'Check a version',
        description:
            'A version taken apart (major, minor, patch, pre-release, build), its next versions, and, with a range, whether npm would accept it and what the range means.',
        input: 'none',
        options: z.object({
            version: z
                .string()
                .min(1)
                .max(256)
                .describe('The version, like 1.4.2 or v2.0.0-beta.1'),
            range: z
                .string()
                .max(1000)
                .default('')
                .describe('A range to test, like ^1.2.0, ~1.4 or >=2 <3 (optional)'),
        }),
        run: (o) => {
            const c = check(o.version as string, o.range as string);
            return carrying(
                c.satisfies === null ? c.version : String(c.satisfies),
                'semver.txt',
                c,
            );
        },
        shape: asData,
        example: {
            body: { options: { version: '1.4.2', range: '^1.2.0' } },
            result: {
                version: '1.4.2',
                major: 1,
                minor: 4,
                patch: 2,
                prerelease: '',
                build: '',
                range: '^1.2.0',
                rangeMeans: '>=1.2.0 <2.0.0-0',
                satisfies: true,
                next: {
                    major: '2.0.0',
                    minor: '1.5.0',
                    patch: '1.4.3',
                    prerelease: '1.4.3-0',
                },
            },
        },
    },
    {
        slug: 'sort',
        task: 'semver-sort',
        summary: 'Sort versions',
        description:
            'Versions in semver order (1.10.0 after 1.9.0, pre-releases before their release). With a range: the versions in it, and the highest one, which is what npm would install.',
        input: 'text',
        inputAbout: 'Versions, one per line or separated by commas',
        options: z.object({
            order: z
                .enum(['desc', 'asc'])
                .default('desc')
                .describe('desc: newest first; asc: oldest first'),
            range: z
                .string()
                .max(1000)
                .default('')
                .describe('A range to match, like ^1.2.0 (optional)'),
        }),
        run: (o, input) => {
            const s = sortVersions(input, {
                order: o.order as 'asc' | 'desc',
                range: o.range as string,
            });
            if (!s.sorted.length) throw new Error('No versions in the input');
            return carrying(s.sorted.join('\n'), 'versions.txt', s);
        },
        shape: asData,
        example: {
            body: { input: '1.10.0\n1.2.0\n2.0.0-beta.1\n1.9.3', options: { range: '^1.2' } },
            result: {
                sorted: ['2.0.0-beta.1', '1.10.0', '1.9.3', '1.2.0'],
                invalid: [],
                matching: ['1.10.0', '1.9.3', '1.2.0'],
                highest: '1.10.0',
            },
        },
    },
    {
        slug: 'bump',
        task: 'semver-check',
        summary: 'Bump a version',
        description:
            'The next version: major, minor, patch, or a pre-release of one of them (premajor, preminor, prepatch, prerelease), with an optional pre-release name.',
        input: 'none',
        options: z.object({
            version: z.string().min(1).max(256).describe('The version to bump'),
            kind: z
                .enum(BUMPS)
                .default('patch')
                .describe(`One of: ${BUMPS.join(', ')}`),
            preid: z
                .string()
                .max(50)
                .regex(/^[0-9A-Za-z-]*$/, 'Letters, digits and dashes only')
                .default('')
                .describe('A pre-release name, like beta (optional)'),
        }),
        run: (o) => {
            const next = bump(o.version as string, o.kind as Bump, o.preid as string);
            return carrying(next, 'version.txt', { version: next });
        },
        shape: asData,
        example: {
            body: { options: { version: '1.2.3', kind: 'preminor', preid: 'beta' } },
            result: { version: '1.3.0-beta.0' },
        },
    },
];
