import { isPrivateKey } from '@/lib/private-key';
import { SECRET_MASK } from '@/lib/secret-mask';
import { isSecretName } from '@/lib/secret-headers';
import { settingsFor } from '@/lib/tool-settings';
import { otherHeaders, withoutOtherHeaders } from '@/lib/webhook-headers';
import type { AnyTool } from '@/tools/index';

export const SHARED_SECRETS = '$secrets';

export type SharedSecrets = {
    shown: boolean;
    items: { label: string; value: string }[];
    result?: string;
};

type Options = Record<string, unknown>;

const SECRET_NAME = /pass(word|phrase|code)|secret|private[\s_-]?key|api[\s_-]?key|authtoken/i;
const REPEATED = 'confirm';
const NOTHING = 'null';
const SHORTEST_ECHO = 4;

const fieldOf = (toolId: string, key: string) =>
    settingsFor(toolId, '')?.f.find((field) => field.key === key);

const isSecretOption = (toolId: string, key: string) => {
    const field = fieldOf(toolId, key);
    return field ? field.k === 'password' : key === REPEATED || SECRET_NAME.test(key);
};

export const secretOptions = (toolId: string, options: Options) =>
    Object.entries(options).flatMap(([key, value]) =>
        typeof value === 'string' && value.trim() && isSecretOption(toolId, key)
            ? [{ key, label: fieldOf(toolId, key)?.l ?? key, value }]
            : [],
    );

const publicOptions = (toolId: string, options: Options, secret = false) =>
    withoutOtherHeaders(
        toolId,
        Object.fromEntries(
            Object.entries(options).filter(
                ([key, value]) =>
                    typeof value !== 'string' ||
                    !(isSecretOption(toolId, key) || (secret && fieldOf(toolId, key)?.own)),
            ),
        ),
    );

const headerItems = (toolId: string, options: Options) => {
    const lines = otherHeaders(toolId, options).map(([name, value]) => `${name}: ${value}`);
    return lines.length ? [{ label: 'Other request headers', value: lines.join('\n') }] : [];
};

const pairsOf = (value: unknown): [string, string][] =>
    Array.isArray(value)
        ? value.filter(
              (pair): pair is [string, string] =>
                  Array.isArray(pair) &&
                  pair.length === 2 &&
                  pair.every((part) => typeof part === 'string'),
          )
        : [];

const inAddress = (url: unknown): [string, string][] =>
    typeof url === 'string' ? [...new URLSearchParams(url.split('?')[1]?.split('#')[0] ?? '')] : [];

const sentSecrets = (options: Options) =>
    [...inAddress(options.url), ...pairsOf(options.params), ...pairsOf(options.headers)]
        .filter(([name, value]) => isSecretName(name) && value)
        .map(([label, value]) => ({ label, value }));

const maskLines = (text: string) =>
    text
        .split('\n')
        .map((line) => (line.trim() ? SECRET_MASK : line))
        .join('\n');

const withoutValues = (text: string, values: string[]) =>
    values
        .filter((value) => value.length >= SHORTEST_ECHO)
        .reduce((left, value) => left.replaceAll(value, SECRET_MASK), text);

const hidesContent = (tool: AnyTool, content: string) =>
    content !== NOTHING &&
    tool.input !== 'files' &&
    tool.input !== 'none' &&
    ((tool.effects === 'secret' && !tool.openInput) || isPrivateKey(content));

export const sharedText = (tool: AnyTool, result: unknown, shown: boolean, secret: boolean) =>
    tool.shareText
        ? tool.shareText(result, shown)
        : secret && !shown
          ? maskLines(tool.emailText(result))
          : tool.emailText(result);

export function shareCopy(
    tool: AnyTool,
    run: { content: string; options: Options; result: unknown },
    include: boolean,
    alsoHidden?: string,
) {
    const found = secretOptions(tool.id, run.options);
    const secret = tool.effects === 'secret' || isPrivateKey(run.content);
    const others = headerItems(tool.id, run.options);
    const has = secret || found.length + others.length > 0 || alsoHidden !== undefined;
    const values = found.map((item) => item.value);
    const whole = sharedText(tool, run.result, include, secret);
    const text = include ? whole : withoutValues(whole, values);
    const content = tool.input === 'files' ? text : run.content;
    if (!has) return { has, text, content, options: run.options, names: [] };
    const items = [...found.filter((item) => item.key !== REPEATED), ...others].map(
        ({ label, value }) => ({ label, value: include ? value : SECRET_MASK }),
    );
    if (alsoHidden)
        items.push(
            ...(include ? sentSecrets(run.options) : [{ label: alsoHidden, value: SECRET_MASK }]),
        );
    const live = tool.id === 'totp-generator' && include;
    const keepResult = !include || tool.varies === true || tool.effects === 'network';
    const { time, ...untimed } = run.options;
    const options = include
        ? tool.id === 'totp-generator' || time === undefined
            ? untimed
            : run.options
        : publicOptions(tool.id, run.options, secret);
    return {
        has,
        text,
        content: include
            ? content
            : hidesContent(tool, content)
              ? SECRET_MASK
              : withoutValues(content, values),
        options,
        names: items.map((item) => item.label),
        secrets: {
            shown: include,
            items,
            ...(keepResult && !live ? { result: text } : {}),
        } satisfies SharedSecrets,
    };
}

export function guardShare(
    tool: AnyTool,
    given: { content: string; options: Options; secrets?: SharedSecrets },
) {
    if (given.secrets?.shown) return given;
    const found = secretOptions(tool.id, given.options);
    const others = headerItems(tool.id, given.options);
    const hidden = hidesContent(tool, given.content) && !given.content.includes(SECRET_MASK);
    if (!found.length && !others.length && !hidden && !given.secrets) return given;
    const items =
        given.secrets?.items ??
        [...found.filter((item) => item.key !== REPEATED), ...others].map(({ label }) => ({
            label,
            value: '',
        }));
    return {
        content: hidden ? SECRET_MASK : given.content,
        options: publicOptions(tool.id, given.options, hidesContent(tool, given.content)),
        secrets: {
            ...given.secrets,
            shown: false,
            items: items.map(({ label }) => ({ label, value: SECRET_MASK })),
        },
    };
}

const OLD_LINK =
    'This link was made before secrets could be hidden, so its result isn’t shown. Ask the sender for a new one.';

export function safeOldLink(
    tool: AnyTool,
    link: { content: string; options: Options; secrets?: SharedSecrets },
) {
    if (link.secrets) return link;
    const safe = guardShare(tool, link);
    return safe.secrets ? { ...safe, secrets: { ...safe.secrets, result: OLD_LINK } } : link;
}

const SECRET_LINE =
    /^(\s*(?:export\s+)?[\w.-]*(?:pass(?:word|wd)?|secret|token|api[_-]?key)[\w.-]*\s*[=:]\s*)(\S.*)$/i;
const PRIVATE_BLOCK =
    /(-----BEGIN [A-Z0-9 ]*PRIVATE KEY[A-Z ]*-----)[\s\S]*?(?:(-----END [A-Z0-9 ]*PRIVATE KEY[A-Z ]*-----)|$)/g;

export const secretLine = (line: string) => SECRET_LINE.exec(line);

export const maskSecretText = (text: string) =>
    text
        .replace(
            PRIVATE_BLOCK,
            (_, start: string, end?: string) => `${start}\n${SECRET_MASK}${end ? `\n${end}` : ''}`,
        )
        .split('\n')
        .map((line) => {
            const match = secretLine(line);
            return match ? `${match[1]}${SECRET_MASK}` : line;
        })
        .join('\n');

let handed: { toolId: string; values: Record<string, string> } | undefined;

export const handSecrets = (toolId: string, values: Record<string, string>) => {
    handed = Object.keys(values).length ? { toolId, values } : undefined;
};

export const handedSecrets = (toolId: string) => (handed?.toolId === toolId ? handed.values : {});

console.assert(
    maskSecretText(
        'A=1\nDB_PASSWORD=hunter2\n-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----',
    ) ===
        `A=1\nDB_PASSWORD=${SECRET_MASK}\n-----BEGIN PRIVATE KEY-----\n${SECRET_MASK}\n-----END PRIVATE KEY-----`,
    'secret lines and private keys in a text are masked',
);
console.assert(
    secretOptions('hash-generator', { secret: 'k', format: 'Hex' })[0]?.label === 'HMAC secret' &&
        secretOptions('jwt-decoder', { key: 'k' }).length === 1 &&
        secretOptions('remove-solid-background', { key: '#ffffff' }).length === 0 &&
        secretOptions('hash-generator', { secret: '' }).length === 0,
    'only filled secret settings count as secrets',
);
