/*
 * Disposable and free-provider email domains: each list loads on first use (the disposable one is
 * ~1 MB), then a check is a set lookup. A subdomain counts as its parent (a.mailinator.com).
 */

export type EmailList = 'temp' | 'free';

const cache: Partial<Record<EmailList, Promise<Set<string>>>> = {};
export function loadList(list: EmailList): Promise<Set<string>> {
    cache[list] ??= (
        list === 'temp'
            ? import('@legacy/temp-email/data/domains.json')
            : import('@legacy/free-email/data/domains.json')
    ).then((m) => new Set((m.default as string[]).map((d) => d.toLowerCase())));
    return cache[list];
}

/** How many domains each list has (shown on the page). */
export const LIST_SIZE: Record<EmailList, number> = { temp: 53_369, free: 4_730 };

const EMAIL = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/;
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export interface EmailCheck {
    /** As typed. */
    input: string;
    domain: string;
    status: 'listed' | 'clear' | 'invalid';
    /** The list's entry it matched (the parent, for a subdomain). */
    match?: string;
}

/** Addresses or domains, one per line (commas, semicolons and spaces also separate). */
export function readEntries(text: string): string[] {
    return [
        ...new Set(
            text
                .split(/[\s,;]+/)
                .map((s) =>
                    s
                        .trim()
                        .replace(/^mailto:/i, '')
                        .replace(/^<|>$/g, ''),
                )
                .filter(Boolean),
        ),
    ];
}

export function checkEntry(input: string, domains: Set<string>): EmailCheck {
    const email = EMAIL.exec(input);
    const domain = (email ? email[1] : input.replace(/^@/, '')).toLowerCase().replace(/\.$/, '');
    if (!DOMAIN.test(domain)) return { input, domain, status: 'invalid' };
    const parts = domain.split('.');
    for (let i = 0; i < parts.length - 1; i++) {
        const candidate = parts.slice(i).join('.');
        if (domains.has(candidate)) return { input, domain, status: 'listed', match: candidate };
    }
    return { input, domain, status: 'clear' };
}
