import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

const TRACKING =
    /^(utm_.*|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|ttclid|twclid|li_fat_id|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi|hsctatracking|mkt_tok|oly_anon_id|oly_enc_id|vero_id|vero_conv|wickedid|_openstat|srsltid|epik|s_kwcid|rb_clickid|ref_src|ref_url)$/i;

const decode = (text: string) => {
    try {
        return decodeURIComponent(text.replace(/\+/g, ' '));
    } catch {
        return text;
    }
};

export function readUrl(source: string) {
    const text = source.trim();
    const candidate = /^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i.test(text)
        ? text
        : `https://${text}`;
    try {
        const url = new URL(candidate);
        if (!text || /\s/.test(text)) throw new Error('spaces');
        return url;
    } catch {
        throw new ToolError(
            'Not a URL',
            `“${text.slice(0, 60)}” can’t be read as a web address. Check for spaces or missing parts.`,
        );
    }
}

function splitUrl(source: string) {
    const text = source.trim();
    readUrl(text);
    const hashAt = text.indexOf('#');
    const fragment = hashAt < 0 ? '' : text.slice(hashAt);
    const rest = hashAt < 0 ? text : text.slice(0, hashAt);
    const queryAt = rest.indexOf('?');
    return {
        start: queryAt < 0 ? rest : rest.slice(0, queryAt),
        pairs:
            queryAt < 0
                ? []
                : rest
                      .slice(queryAt + 1)
                      .split('&')
                      .filter(Boolean),
        fragment,
    };
}

function cleaned(source: string, remove: (name: string) => boolean, dropFragment: boolean) {
    const { start, pairs, fragment } = splitUrl(source);
    const kept = pairs.filter((pair) => !remove(decode(pair.split('=')[0] ?? '')));
    return {
        url: `${start}${kept.length ? `?${kept.join('&')}` : ''}${dropFragment ? '' : fragment}`,
        removed: pairs.length - kept.length,
    };
}

const eachLine = (text: string, change: (line: string) => string) =>
    text
        .split(/\r?\n/)
        .map((line) => (line.trim() ? change(line) : line))
        .join('\n');

const removedCount = (result: string, input: string) => {
    const parameters = (text: string) => (text.match(/[?&](?=[^&#\s])/g) ?? []).length;
    return Math.max(0, parameters(input) - parameters(result));
};

export const urlEncoder = textTool({
    id: 'url-encoder',
    description:
        'Percent-encode text for a URL: one component (every reserved character), or a full URL that keeps its : / ? & =, or form data with + for spaces.',
    options: {
        mode: z
            .enum(['Component', 'Full URL', 'Form (+)'])
            .default('Component')
            .describe(
                'Encode one value, a whole URL without breaking it, or one form value with + for spaces',
            ),
    },
    run: (text, { mode }) => {
        const safe = text.replace(/\p{Cs}/gu, '\ufffd');
        if (mode === 'Form (+)') return new URLSearchParams({ x: safe }).toString().slice(2);
        return mode === 'Full URL'
            ? encodeURI(safe).replace(/%25([0-9a-f]{2})/gi, '%$1')
            : encodeURIComponent(safe).replace(
                  /[!'()*]/g,
                  (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
              );
    },
    summary: (result, options) => [
        countOf((result.match(/%[0-9A-F]{2}/gi) ?? []).length, 'escape'),
        `${options.mode} mode`,
    ],
    api: ['url-encoder', 'encode'],
    examples: [
        ['name=Ada Lovelace&city=London', {}, 'name%3DAda%20Lovelace%26city%3DLondon'],
        ['https://a.io/red shoes?q=é', { mode: 'Full URL' }, 'https://a.io/red%20shoes?q=%C3%A9'],
        ['red shoes & é', { mode: 'Form (+)' }, 'red+shoes+%26+%C3%A9'],
    ],
});

export const urlDecoder = textTool({
    id: 'url-decoder',
    description: 'Percent-encoded text back into plain text. A broken escape is named.',
    options: {
        plusAsSpace: z
            .boolean()
            .default(false)
            .describe('Read + as a space, as form data writes it'),
    },
    run: (text, { plusAsSpace }) => {
        const source = plusAsSpace ? text.replace(/\+/g, ' ') : text;
        const bad = source.search(/%(?![0-9a-f]{2})/i);
        if (bad >= 0)
            throw new ToolError(
                'Broken escape',
                `Position ${bad + 1}: “${source.slice(bad, bad + 3)}” isn’t % and two hex digits.`,
            );
        try {
            return decodeURIComponent(source);
        } catch {
            throw new ToolError(
                'Not UTF-8',
                'The escapes are valid, but the bytes they give aren’t UTF-8 text.',
            );
        }
    },
    summary: (_result, _options, input) => [
        `${countOf((input.match(/%[0-9a-f]{2}/gi) ?? []).length, 'escape')} decoded`,
    ],
    api: ['url-encoder', 'decode'],
    examples: [
        ['name%3DAda%20Lovelace', {}, 'name=Ada Lovelace'],
        ['red+shoes', { plusAsSpace: true }, 'red shoes'],
    ],
});

const table = (rows: [string, string][]) => {
    const width = Math.max(...rows.map(([name]) => [...name].length));
    return rows.map(([name, value]) => `${name.padEnd(width)}  ${value}`).join('\n');
};

export const urlParser = textTool({
    id: 'url-parser',
    description: 'Break a URL into protocol, host, port, path, query parameters and fragment.',
    run: (text) => {
        const url = readUrl(text);
        const parts: [string, string][] = [
            ['Protocol', url.protocol.replace(':', '')],
            ['Username', decode(url.username)],
            ['Password', url.password ? '••••' : ''],
            ['Host', url.hostname],
            ['Port', url.port],
            ['Path', url.pathname],
            ['Query', url.search.slice(1)],
            ['Fragment', url.hash.slice(1)],
            ['Origin', url.origin === 'null' ? '' : url.origin],
        ];
        const shown = parts.filter(([, value]) => value);
        const { pairs } = splitUrl(text);
        return [
            table(shown),
            ...(pairs.length
                ? [
                      '',
                      'Parameters',
                      table(
                          pairs.map((pair) => {
                              const [name = '', ...rest] = pair.split('=');
                              return [decode(name), decode(rest.join('='))];
                          }),
                      ),
                  ]
                : []),
        ].join('\n');
    },
    summary: (_result, _options, input) => [
        readUrl(input).hostname || 'No host',
        countOf(splitUrl(input).pairs.length, 'parameter'),
    ],
    api: ['url-encoder', 'parse'],
    examples: [
        [
            'https://example.com:8080/a?q=red%20shoes#top',
            {},
            'Protocol  https\nHost      example.com\nPort      8080\nPath      /a\nQuery     q=red%20shoes\nFragment  top\nOrigin    https://example.com:8080\n\nParameters\nq  red shoes',
        ],
    ],
});

export const urlCleaner = textTool({
    id: 'url-cleaner',
    description:
        'Strip tracking parameters (utm_, fbclid, gclid and others) from links, one link per line.',
    options: {
        allParams: z.boolean().default(false).describe('Remove every parameter, not only tracking'),
        removeFragment: z.boolean().default(false).describe('Also remove the # part'),
    },
    run: (text, options) =>
        eachLine(
            text,
            (line) =>
                cleaned(
                    line,
                    (name) => options.allParams || TRACKING.test(name),
                    options.removeFragment,
                ).url,
        ),
    summary: (result, _options, input) => [
        `${countOf(removedCount(result, input), 'parameter')} removed`,
    ],
    api: ['url-encoder', 'clean'],
    examples: [
        ['https://a.io/x?utm_source=n&id=1&fbclid=z#top', {}, 'https://a.io/x?id=1#top'],
        ['https://a.io/x?id=1#top', { allParams: true, removeFragment: true }, 'https://a.io/x'],
    ],
});

export const utmCleaner = textTool({
    id: 'utm-cleaner',
    description: 'Remove only the utm_ campaign parameters from links; everything else stays.',
    run: (text) =>
        eachLine(text, (line) => cleaned(line, (name) => /^utm_/i.test(name), false).url),
    summary: (result, _options, input) => [
        `${countOf(removedCount(result, input), 'UTM parameter')} removed`,
    ],
    api: ['url-encoder', 'clean-utm'],
    examples: [['https://a.io/?utm_source=n&utm_id=2&gclid=k', {}, 'https://a.io/?gclid=k']],
});

const queryOf = (text: string) => {
    const clean = text.trim();
    const at = clean.indexOf('?');
    const query = at >= 0 ? clean.slice(at + 1) : /^[a-z]+:\/\//i.test(clean) ? '' : clean;
    return query.split('#')[0] ?? '';
};

export const queryStringParser = textTool({
    id: 'query-string-parser',
    description:
        'Every parameter of a URL or query string, decoded and in order; repeated names are kept.',
    options: {
        format: z
            .enum(['Table', 'JSON'])
            .default('Table')
            .describe('A readable table, or a JSON list of name and value'),
    },
    run: (text, { format }) => {
        const pairs = queryOf(text)
            .split('&')
            .filter(Boolean)
            .map((pair): [string, string] => {
                const [name = '', ...rest] = pair.split('=');
                return [decode(name), decode(rest.join('='))];
            });
        if (!pairs.length)
            throw new ToolError('No parameters', 'There is nothing after a “?” in this address.');
        return format === 'JSON'
            ? JSON.stringify(
                  pairs.map(([name, value]) => ({ name, value })),
                  null,
                  2,
              )
            : table(pairs);
    },
    summary: (_result, _options, input) => [
        countOf(queryOf(input).split('&').filter(Boolean).length, 'parameter'),
    ],
    downloads: ['Text', 'JSON'],
    api: ['url-encoder', 'query-parse'],
    examples: [
        ['?q=red+shoes&tag=a&tag=b', {}, 'q    red shoes\ntag  a\ntag  b'],
        ['q=1', { format: 'JSON' }, '[\n  {\n    "name": "q",\n    "value": "1"\n  }\n]'],
    ],
});

const RESERVED_OWNERS =
    /^(features|topics|trending|settings|marketplace|explore|sponsors|login|join|about|orgs|search|notifications)$/i;

export const githubUrlParser = textTool({
    id: 'github-url-parser',
    description:
        'Read a GitHub link into owner, repository, branch, path and lines, and give its raw, clone and ZIP links.',
    options: {
        ref: z
            .string()
            .default('')
            .describe('A branch or tag to use instead, needed when a branch name has slashes'),
    },
    run: (text, options) => {
        const source = text.trim();
        const ssh = source.match(/^(?:ssh:\/\/)?git@github\.com[:/](.+)$/i)?.[1];
        const url = readUrl(ssh ? `https://github.com/${ssh}` : source);
        const host = url.hostname.toLowerCase().replace(/^www\./, '');
        const parts = url.pathname.split('/').filter(Boolean).map(decode);
        if (host === 'raw.githubusercontent.com') parts.splice(2, 0, 'blob');
        else if (host !== 'github.com')
            throw new ToolError('Not a GitHub link', `“${url.hostname}” isn’t github.com.`);
        const [owner = '', name = '', kind = '', ...rest] = parts;
        const repo = name.replace(/\.git$/, '');
        if (!owner || RESERVED_OWNERS.test(owner))
            throw new ToolError(
                'Not a repository link',
                'Paste a link like github.com/owner/repo.',
            );
        if (!repo)
            return table([
                ['Owner', owner],
                ['Profile', `https://github.com/${owner}`],
            ]);
        const home = `https://github.com/${owner}/${repo}`;
        const tree = ['blob', 'tree', 'raw', 'blame', 'edit', 'commits'].includes(kind);
        const wanted = options.ref.trim();
        const joined = rest.join('/');
        const ref = tree
            ? wanted && (joined === wanted || joined.startsWith(`${wanted}/`))
                ? wanted
                : (rest[0] ?? '')
            : '';
        const path = tree ? joined.slice(ref.length + 1) : '';
        const shownRef = wanted || ref;
        const encoded = (value: string) => value.split('/').map(encodeURIComponent).join('/');
        const lines = url.hash.match(/^#L(\d+)(?:C\d+)?(?:-L?(\d+))?/);
        const names: Record<string, string> = {
            blob: 'File',
            raw: 'File',
            blame: 'File',
            edit: 'File',
            tree: path ? 'Folder' : 'Branch',
            commits: 'History',
            issues: rest[0] ? 'Issue' : 'Issues',
            pull: 'Pull request',
            commit: 'Commit',
            releases: 'Release',
            discussions: 'Discussion',
            actions: 'Actions',
        };
        const file = names[kind] === 'File' && path;
        const rows: [string, string][] = [
            ['Owner', owner],
            ['Repository', repo],
            ['Kind', names[kind] ?? (kind ? kind : 'Repository')],
            ['Branch or tag', shownRef],
            ['Path', path],
            ['Lines', lines ? [lines[1], lines[2]].filter(Boolean).join('–') : ''],
            ['Number', ['issues', 'pull', 'discussions'].includes(kind) ? (rest[0] ?? '') : ''],
            ['Commit', kind === 'commit' ? (rest[0] ?? '') : ''],
            [
                'Raw',
                file
                    ? `https://raw.githubusercontent.com/${owner}/${repo}/${encoded(shownRef)}/${encoded(path)}`
                    : '',
            ],
            ['Clone (HTTPS)', `${home}.git`],
            ['Clone (SSH)', `git@github.com:${owner}/${repo}.git`],
            ['ZIP', `${home}/archive/${encoded(shownRef || 'HEAD')}.zip`],
        ];
        return table(rows.filter(([, value]) => value));
    },
    summary: (result) => [
        result.match(/^Kind\s+(.+)$/m)?.[1] ?? 'Profile',
        result.match(/^Owner\s+(.+)$/m)?.[1] ?? '',
    ],
    api: ['url-encoder', 'github'],
    examples: [
        [
            'https://github.com/vercel/next.js/blob/canary/README.md#L3-L5',
            {},
            'Owner          vercel\nRepository     next.js\nKind           File\nBranch or tag  canary\nPath           README.md\nLines          3–5\nRaw            https://raw.githubusercontent.com/vercel/next.js/canary/README.md\nClone (HTTPS)  https://github.com/vercel/next.js.git\nClone (SSH)    git@github.com:vercel/next.js.git\nZIP            https://github.com/vercel/next.js/archive/canary.zip',
        ],
    ],
});
