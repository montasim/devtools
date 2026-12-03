/*
 * Reading an RDAP domain answer (RFC 9083) for people: registrar, the dates, status codes in words,
 * name servers and DNSSEC. Pure: used by the page and the REST API alike.
 */

export interface RdapInfo {
    domain: string;
    registrar: { name: string; ianaId: string; url: string; abuse: string } | null;
    created: string;
    updated: string;
    expires: string;
    status: { code: string; meaning: string }[];
    nameservers: string[];
    /** null when the registry doesn't say. */
    dnssec: boolean | null;
}

const MEANING: Record<string, string> = {
    active: 'Registered and in use: no special state.',
    ok: 'Registered and in use: no special state.',
    inactive: 'Registered, but no name servers are set, so it doesn’t resolve.',
    'client transfer prohibited': 'The registrar locked it against transfers to another registrar.',
    'server transfer prohibited': 'The registry locked it against transfers.',
    'client delete prohibited': 'The registrar locked it against deletion.',
    'server delete prohibited': 'The registry locked it against deletion.',
    'client update prohibited': 'The registrar locked its details against changes.',
    'server update prohibited': 'The registry locked its details against changes.',
    'client renew prohibited': 'The registrar won’t renew it.',
    'server renew prohibited': 'The registry won’t renew it.',
    'client hold': 'The registrar took it out of DNS: it doesn’t resolve.',
    'server hold': 'The registry took it out of DNS: it doesn’t resolve.',
    'pending create': 'Being registered.',
    'pending delete': 'About to be deleted and released.',
    'pending renew': 'A renewal is being processed.',
    'pending restore': 'Being restored after deletion.',
    'pending transfer': 'Moving to another registrar.',
    'pending update': 'A change is being processed.',
    'redemption period': 'Expired and deleted, but the owner can still restore it (for a fee).',
    'add period': 'Newly registered: can still be cancelled for a refund.',
    'auto renew period': 'Just renewed automatically.',
    'renew period': 'Just renewed.',
    'transfer period': 'Just transferred.',
    locked: 'Locked against changes.',
    associated: 'Linked to other registry objects.',
};

/** “clientTransferProhibited” and “client transfer prohibited” alike, in words. */
export function statusMeaning(code: string): string {
    const key = code
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .trim();
    return MEANING[key] ?? '';
}

type Obj = Record<string, unknown>;
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** A field of an entity's jCard (fn, email, url…). */
function vcard(entity: Obj, field: string): string {
    const card = entity.vcardArray;
    if (!Array.isArray(card) || !Array.isArray(card[1])) return '';
    const row = (card[1] as unknown[][]).find((r) => Array.isArray(r) && r[0] === field);
    return row ? str(row[3]) : '';
}

/** Read the parts of an RDAP domain object a person wants. */
export function readRdap(json: unknown): RdapInfo {
    const d = (json && typeof json === 'object' ? json : {}) as Obj;
    const events = arr(d.events);
    const when = (...actions: string[]) =>
        str(events.find((e) => actions.includes(str(e.eventAction)))?.eventDate);
    const reg = arr(d.entities).find((e) =>
        arr(e.roles).some((r) => (r as unknown) === 'registrar'),
    );
    const abuse =
        reg && arr(reg.entities).find((e) => arr(e.roles).some((r) => (r as unknown) === 'abuse'));
    const secure = d.secureDNS as Obj | undefined;
    return {
        domain: str(d.ldhName).toLowerCase() || str(d.unicodeName),
        registrar: reg
            ? {
                  name: vcard(reg, 'fn') || str(reg.handle),
                  ianaId: str(
                      arr(reg.publicIds).find((p) => /iana/i.test(str(p.type)))?.identifier,
                  ),
                  url:
                      vcard(reg, 'url') || str(arr(reg.links).find((l) => l.rel === 'about')?.href),
                  abuse: abuse ? vcard(abuse, 'email') : '',
              }
            : null,
        created: when('registration'),
        updated: when('last changed'),
        expires: when('expiration'),
        status: (Array.isArray(d.status) ? (d.status as unknown[]) : [])
            .map(str)
            .filter(Boolean)
            .map((code) => ({ code, meaning: statusMeaning(code) })),
        nameservers: arr(d.nameservers)
            .map((n) => str(n.ldhName).toLowerCase())
            .filter(Boolean),
        dnssec: typeof secure?.delegationSigned === 'boolean' ? secure.delegationSigned : null,
    };
}

/** “in 140 days”, “3 days ago”, “today”. */
export function fromNow(iso: string, now = Date.now()): string {
    const days = Math.round((Date.parse(iso) - now) / 86_400_000);
    if (!Number.isFinite(days)) return '';
    if (days === 0) return 'today';
    const n = Math.abs(days);
    const span = n >= 730 ? `${Math.round(n / 365)} years` : `${n} day${n === 1 ? '' : 's'}`;
    return days > 0 ? `in ${span}` : `${span} ago`;
}
