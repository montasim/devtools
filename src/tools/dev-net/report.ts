import { ToolError } from '@/tools/define';

export type NetTone = 'success' | 'warning' | 'danger' | 'neutral';

export type NetReport<Data = unknown> = {
    tone: NetTone;
    verdict: string;
    note: string;
    columns: string[];
    rows: string[][];
    factsTitle: string;
    facts: [string, string][];
    data: Data;
};

export const reportText = (report: NetReport) =>
    [
        report.verdict,
        report.note,
        ...(report.rows.length
            ? ['', ...report.rows.map((row) => row.map((cell) => cell || 'missing').join(' · '))]
            : []),
        ...(report.facts.length
            ? ['', report.factsTitle, ...report.facts.map(([label, value]) => `${label}: ${value}`)]
            : []),
    ].join('\n');

export const reportSummary = (report: NetReport) => [report.verdict, report.note];

export const NET_DOWNLOADS = ['Text', 'CSV', 'JSON'];

const ADDRESS =
    /(?:https?:\/\/)?(?:[\p{L}\p{N}_](?:[\p{L}\p{N}_-]*[\p{L}\p{N}])?\.)+(?:xn--[a-z0-9-]+|\p{L}{2,})(?::\d+)?(?:[/?#][^\s"'<>]*)?/iu;

export function addressFrom(given: string, input: unknown, what: string) {
    const text =
        given.trim() || (typeof input === 'string' ? (ADDRESS.exec(input)?.[0] ?? '') : '');
    if (!text) throw new ToolError(`No ${what}`, `Type the ${what} to use, such as example.com.`);
    return text;
}

export function urlFrom(text: string) {
    const full = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`;
    let url: URL | undefined;
    try {
        url = new URL(full);
    } catch {
        url = undefined;
    }
    if (!url || /\s/.test(text) || !['http:', 'https:'].includes(url.protocol))
        throw new ToolError(
            'Not a web address',
            `“${text.slice(0, 200)}” can’t be opened. Use an address such as https://example.com/page.`,
        );
    return url;
}

export function hostFrom(text: string) {
    const bare = /^\[[^\]]+\]$|^[^:]*:[^:]*:/.test(text) ? '' : text;
    let host = '';
    try {
        host = bare ? urlFrom(bare).hostname.replace(/\.$/, '') : '';
    } catch {
        host = '';
    }
    const labels = host.split('.');
    if (
        labels.length < 2 ||
        host.length > 253 ||
        labels.some((label) => !/^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/.test(label))
    )
        throw new ToolError(
            'Not a domain name',
            `“${text.slice(0, 200)}” isn’t a full name such as example.com.`,
        );
    return host;
}

export const dayText = (value: string | number | undefined) => {
    const time = typeof value === 'number' ? value : Date.parse(value ?? '');
    return Number.isNaN(time)
        ? 'Not given'
        : new Date(time).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
          });
};

export const msText = (ms: number) =>
    ms < 1 ? '< 1 ms' : ms < 10_000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

export async function eachLimited<Item, Out>(
    items: Item[],
    limit: number,
    work: (item: Item) => Promise<Out>,
) {
    const out: Out[] = [];
    let next = 0;
    const lane = async () => {
        while (next < items.length) {
            const at = next;
            next += 1;
            out[at] = await work(items[at] as Item);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
    return out;
}

console.assert(
    addressFrom('', 'check the dns of shop.example.co.uk please', 'domain') ===
        'shop.example.co.uk' && addressFrom(' a.dev ', 'b.dev', 'domain') === 'a.dev',
    'an address is read from a sentence, and a typed one wins',
);
console.assert(
    hostFrom('https://Bücher.example/a?b') === 'xn--bcher-kva.example' &&
        hostFrom('_dmarc.example.com.') === '_dmarc.example.com',
    'names are taken out of URLs and written as DNS has them',
);
