import { MATCH_LIMIT } from '@/features/utilities/regex';
import { inClause, insertSql, mockJson } from './data';
import {
    buildQuery,
    convertIp,
    parseQuery,
    rangeToCidr,
    requestSnippet,
    splitSubnet,
    stripUtm,
    urlParts,
} from './network';
import { commitMessage, githubUrl, references, type ReferenceEntry } from './reference';
import { fieldsFor, isReference, isRequestSnippet, type DeveloperSlug } from './specs';
import { base32, convertBytes, morse, rot13, unicodeEscapes, unicodePoints } from './text-bytes';

export type DeveloperOptions = Record<string, string | number>;
export interface DeveloperResult {
    output: string;
    format: 'txt' | 'json' | 'sql' | 'js' | 'sh';
    rows?: ReferenceEntry[];
}
const json = (value: unknown): DeveloperResult => ({
    output: JSON.stringify(value, null, 2),
    format: 'json',
});
const report = (output: string, format: DeveloperResult['format'] = 'txt'): DeveloperResult => ({
    output,
    format,
});
export const needsWorker = (slug: DeveloperSlug) =>
    slug === 'split' || slug === 'extract' || slug === 'mock-json';

function regexResult(
    slug: 'split' | 'extract',
    input: string,
    pattern: string,
    flags: string,
    group: string,
) {
    if (!pattern) throw new Error('Enter a regular expression.');
    if (pattern.length > 500 || input.length > 100000)
        throw new Error('Use up to 500 pattern characters and 100,000 text characters.');
    const re = new RegExp(
        pattern,
        slug === 'extract' && !flags.includes('g') ? flags + 'g' : flags,
    );
    if (slug === 'split') {
        const parts = input.split(re, MATCH_LIMIT + 1);
        if (parts.length > MATCH_LIMIT)
            throw new Error('The pattern produced more than 10,000 parts.');
        return parts.map((value) => value ?? null);
    }
    const matches = [];
    for (const match of input.matchAll(re)) {
        const value = /^\d+$/.test(group) ? match[Number(group)] : match.groups?.[group];
        if (value !== undefined) matches.push(value);
        if (matches.length > MATCH_LIMIT)
            throw new Error('The pattern produced more than 10,000 matches.');
    }
    return matches;
}

export function runDeveloper(
    slug: DeveloperSlug,
    input: string,
    options: DeveloperOptions,
): DeveloperResult {
    for (const field of fieldsFor(slug)) {
        if (field.kind !== 'number') continue;
        const value = options[field.key];
        if (
            typeof value !== 'number' ||
            !Number.isInteger(value) ||
            value < field.min ||
            value > field.max
        )
            throw new Error(
                field.label +
                    ' must be a whole number from ' +
                    field.min +
                    ' to ' +
                    field.max +
                    '.',
            );
    }
    const option = (name: string) => String(options[name] ?? '');
    const decode = options.direction === 'Decode';
    if (isReference(slug)) {
        const rows = references(slug, input);
        return { ...json(rows), rows };
    }
    if (isRequestSnippet(slug))
        return report(
            requestSnippet(input, option('method'), option('headers'), option('body'), slug),
            slug === 'fetch' || slug === 'axios' ? 'js' : 'sh',
        );
    switch (slug) {
        case 'hex-encode':
            return report(convertBytes(input, 16, false));
        case 'hex-decode':
            return report(convertBytes(input, 16, true));
        case 'binary':
            return report(convertBytes(input, 2, decode));
        case 'ascii':
            return report(convertBytes(input, 10, decode));
        case 'octal':
            return report(convertBytes(input, 8, decode));
        case 'unicode-escape':
            return report(unicodeEscapes(input, decode));
        case 'code-points':
            return report(unicodePoints(input, decode));
        case 'base32':
            return report(base32(input, decode));
        case 'rot13':
            return report(rot13(input));
        case 'morse':
            return report(morse(input, decode));
        case 'split':
        case 'extract':
            return json(
                regexResult(
                    slug,
                    input,
                    option('pattern'),
                    option('flags'),
                    option('group') || '0',
                ),
            );
        case 'parse':
            return json(urlParts(input));
        case 'clean-utm':
            return report(stripUtm(input));
        case 'query-build':
            return report(buildQuery(input));
        case 'query-parse':
            return json(parseQuery(input));
        case 'github-url':
            return json(githubUrl(input, option('ref')));
        case 'conventional-commit':
            return report(
                commitMessage(
                    input,
                    option('type'),
                    option('scope'),
                    option('body'),
                    option('breaking'),
                    option('footer'),
                ),
            );
        case 'insert':
            return report(
                insertSql(
                    input,
                    option('source'),
                    option('dialect'),
                    option('table'),
                    option('create') === 'Yes',
                    Number(options.batch),
                ),
                'sql',
            );
        case 'in-clause':
            return report(
                inClause(
                    input,
                    option('source'),
                    option('dialect'),
                    option('type'),
                    option('unique') === 'Yes',
                ),
                'sql',
            );
        case 'mock-json':
            return json(mockJson(input, Number(options.count), Number(options.seed)));
        case 'split-subnet':
            return report(splitSubnet(input, Number(options.prefix)));
        case 'range-to-cidr':
            return report(rangeToCidr(input));
        case 'convert':
            return json(convertIp(input));
        default:
            throw new Error('This tool needs the current browser.');
    }
}
