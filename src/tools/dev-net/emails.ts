import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError, type RunContext } from '@/tools/define';
import { queryDns } from '@/tools/dev-net/dns';
import {
    eachLimited,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    type NetReport,
} from '@/tools/dev-net/report';

const DISPOSABLE = new Set(
    `mailinator.com mailinator.net guerrillamail.com guerrillamail.net guerrillamail.org
    guerrillamail.biz guerrillamail.de guerrillamailblock.com sharklasers.com grr.la spam4.me
    10minutemail.com 10minutemail.net 10minutemail.org 20minutemail.com yopmail.com yopmail.net
    yopmail.fr cool.fr.nf jetable.org jetable.net temp-mail.org temp-mail.io tempmail.com
    tempmail.net tempmailo.com tempmail.plus tempr.email tempinbox.com temp-inbox.com
    throwawaymail.com trashmail.com trashmail.net trashmail.de trashmail.me trash-mail.com
    wegwerfmail.de wegwerfmail.net wegwerfmail.org getnada.com nada.email dispostable.com
    maildrop.cc mailnesia.com mailcatch.com mailnull.com mailexpire.com mailmoat.com
    mintemail.com mytemp.email mytrashmail.com mohmal.com moakt.com emailondeck.com
    fakeinbox.com fakemail.net discard.email discardmail.com discardmail.de spamgourmet.com
    spambox.us spamex.com spamfree24.org incognitomail.org inboxkitten.com burnermail.io
    tmpmail.org tmpmail.net minuteinbox.com luxusmail.org mail-temp.com anonbox.net deadaddress.com
    1secmail.com 1secmail.org 1secmail.net`.split(/\s+/),
);

const FREE = new Map(
    Object.entries({
        Gmail: 'gmail.com googlemail.com',
        Outlook:
            'outlook.com hotmail.com live.com msn.com hotmail.co.uk hotmail.fr hotmail.de hotmail.it hotmail.es outlook.fr outlook.de outlook.es live.co.uk live.fr live.nl',
        Yahoo: 'yahoo.com ymail.com rocketmail.com yahoo.co.uk yahoo.fr yahoo.de yahoo.it yahoo.es yahoo.co.in yahoo.in yahoo.com.br yahoo.co.jp yahoo.ca yahoo.com.au',
        iCloud: 'icloud.com me.com mac.com',
        AOL: 'aol.com aim.com',
        Proton: 'proton.me protonmail.com protonmail.ch pm.me',
        GMX: 'gmx.com gmx.net gmx.de gmx.at gmx.ch gmx.us',
        'WEB.DE': 'web.de',
        'mail.com': 'mail.com',
        'Mail.ru': 'mail.ru inbox.ru list.ru bk.ru',
        Yandex: 'yandex.ru yandex.com ya.ru',
        Rambler: 'rambler.ru',
        Zoho: 'zohomail.com zohomail.eu zoho.com',
        Tuta: 'tuta.com tuta.io tutanota.com tutanota.de tutamail.com keemail.me',
        Fastmail: 'fastmail.com fastmail.fm',
        Hushmail: 'hushmail.com',
        QQ: 'qq.com foxmail.com',
        NetEase: '163.com 126.com yeah.net',
        Naver: 'naver.com',
        Daum: 'daum.net hanmail.net',
        Rediffmail: 'rediffmail.com',
        'T-Online': 't-online.de',
        Freenet: 'freenet.de',
        Orange: 'orange.fr wanadoo.fr',
        'La Poste': 'laposte.net',
        Free: 'free.fr',
        SFR: 'sfr.fr',
        Libero: 'libero.it',
        Virgilio: 'virgilio.it',
        Seznam: 'seznam.cz',
        WP: 'wp.pl',
        Onet: 'onet.pl op.pl',
        Interia: 'interia.pl',
        UOL: 'uol.com.br bol.com.br',
        Comcast: 'comcast.net',
        'AT&T': 'att.net sbcglobal.net',
        Verizon: 'verizon.net',
    }).flatMap(([provider, domains]) =>
        domains.split(' ').map((domain) => [domain, provider] as const),
    ),
);

const parents = (domain: string) => {
    const labels = domain.split('.');
    return labels.slice(0, -1).map((_, at) => labels.slice(at).join('.'));
};

const disposableIn = (domain: string) => parents(domain).find((name) => DISPOSABLE.has(name));

const MAX_ADDRESSES = 1000;
const MAX_LOOKUPS = 50;

const emailOptions = (what: string) =>
    z.object({
        emails: z
            .string()
            .default('')
            .describe(`Email addresses or domains to check for ${what}, one per line`),
    });

type Checked = {
    input: string;
    domain: string;
    valid: boolean;
    match: string;
    mail: 'yes' | 'no' | 'unknown';
};

function domainOf(address: string) {
    const domain = address.slice(address.lastIndexOf('@') + 1);
    try {
        const host = new URL(`http://${domain}`).hostname;
        return (address.includes('@') ? /^[^@\s]+@[^@\s/:]+$/ : /^[^@\s/:]+$/).test(address) &&
            /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(host)
            ? host
            : undefined;
    } catch {
        return undefined;
    }
}

const listFrom = (text: string, sentence: boolean) =>
    sentence
        ? (text.match(/[^\s,;<>()"']+@[^\s,;<>()"']+[^\s,;<>()"'.?!]/g) ??
          text.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/gi) ??
          [])
        : text
              .split(/[\s,;]+/)
              .map((part) => part.replace(/^[<"'(]+|[>"')]+$/g, ''))
              .filter(Boolean);

async function mailOf(domain: string, signal: AbortSignal) {
    try {
        const reply = await queryDns(domain, 'MX', signal);
        const hosts = reply.records
            .filter((record) => record.type === 'MX')
            .map((record) => record.value.replace(/^\d+\s+/, ''));
        const real = hosts.filter((host) => host && host !== '.');
        if (real.length) return { mail: 'yes' as const, hosts: real };
        if (hosts.length || reply.status === 3) return { mail: 'no' as const, hosts: [] };
        if (reply.status) return { mail: 'unknown' as const, hosts: [] };
        const plain = await queryDns(domain, 'A', signal);
        return {
            mail: plain.records.length ? ('yes' as const) : ('no' as const),
            hosts: [],
        };
    } catch (error) {
        if (signal.aborted) throw error;
        return { mail: 'unknown' as const, hosts: [] };
    }
}

async function checkEmails(
    given: string,
    input: unknown,
    matchOf: (domain: string, mailHosts: string[]) => string,
    { signal, stage }: RunContext,
) {
    const typed = given.trim();
    const listed = typed ? listFrom(typed, false) : listFrom(String(input ?? ''), true);
    if (!listed.length)
        throw new ToolError('No addresses', 'Add email addresses or domains, one per line.');
    if (listed.length > MAX_ADDRESSES)
        throw new ToolError(
            'Too many addresses',
            `Check up to ${MAX_ADDRESSES.toLocaleString('en-US')} at a time; this has ${listed.length.toLocaleString('en-US')}.`,
        );
    const domains = [...new Set(listed.map(domainOf).filter((domain) => domain !== undefined))];
    const looked = domains.slice(0, MAX_LOOKUPS);
    stage?.(`Asking who takes mail for ${countOf(looked.length, 'domain')}`);
    const found = await eachLimited(looked, 6, (domain) => mailOf(domain, signal));
    const mail = new Map(looked.map((domain, at) => [domain, found[at]]));
    const results = listed.map((address): Checked => {
        const domain = domainOf(address);
        if (!domain)
            return { input: address, domain: '', valid: false, match: '', mail: 'unknown' };
        const known = mail.get(domain);
        return {
            input: address,
            domain,
            valid: true,
            match: matchOf(domain, known?.hosts ?? []),
            mail: known?.mail ?? 'unknown',
        };
    });
    return { results, skipped: domains.length - looked.length };
}

const MAIL_WORDS = { yes: 'Yes', no: 'No mail server', unknown: 'Not checked' };

function emailFacts(results: Checked[], skipped: number, known: number): [string, string][] {
    const broken = results.filter((one) => !one.valid).length;
    const dead = results.filter((one) => one.mail === 'no').length;
    return [
        ...(broken ? ([['Not addresses', String(broken)]] as [string, string][]) : []),
        ...(dead ? ([['Can’t get mail', String(dead)]] as [string, string][]) : []),
        ...(skipped
            ? ([['Mail not checked', `${skipped} over the ${MAX_LOOKUPS} limit`]] as [
                  string,
                  string,
              ][])
            : []),
        ['List', `${known} common domains, not every one`],
    ];
}

const tempOptions = emailOptions('disposable inboxes');

export const tempEmailTool = defineTool<
    typeof tempOptions,
    unknown,
    NetReport<{ results: Checked[] }>
>({
    id: 'temp-email-checker',
    description:
        'Whether email addresses use a known disposable (temporary) inbox, by domain and mail server, and whether the domain takes mail at all.',
    input: 'none',
    output: 'json',
    options: tempOptions,
    run: async (input, options, context) => {
        const { results, skipped } = await checkEmails(
            options.emails,
            input,
            (domain, hosts) => disposableIn(domain) ?? hosts.map(disposableIn).find(Boolean) ?? '',
            context,
        );
        const flagged = results.filter((one) => one.match).length;
        return {
            tone: flagged ? 'warning' : 'success',
            verdict: `${flagged} of ${results.length} disposable`,
            note: `Against ${DISPOSABLE.size} well-known services; a new one can be missing`,
            columns: ['Address', 'Domain', 'Result', 'Takes mail'],
            rows: results.map((one) => [
                one.input,
                one.domain || 'Not readable',
                !one.valid
                    ? 'Not an address'
                    : !one.match
                      ? 'Not on the list'
                      : disposableIn(one.domain)
                        ? 'Disposable'
                        : `Disposable: mail goes to ${one.match}`,
                one.valid ? MAIL_WORDS[one.mail] : 'Not checked',
            ]),
            factsTitle: 'Summary',
            facts: [
                ['Checked', String(results.length)],
                ['Disposable', String(flagged)],
                ...emailFacts(results, skipped, DISPOSABLE.size),
            ],
            data: { results },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'temp-email', slug: 'check' },
    examples: [],
});

const freeOptions = emailOptions('free webmail');

export const freeEmailTool = defineTool<
    typeof freeOptions,
    unknown,
    NetReport<{ results: Checked[] }>
>({
    id: 'free-email-checker',
    description:
        'Whether email addresses use a free webmail provider such as Gmail or Outlook, or a domain of their own.',
    input: 'none',
    output: 'json',
    options: freeOptions,
    run: async (input, options, context) => {
        const { results, skipped } = await checkEmails(
            options.emails,
            input,
            (domain) => FREE.get(domain) ?? '',
            context,
        );
        const free = results.filter((one) => one.match).length;
        const broken = results.filter((one) => !one.valid).length;
        return {
            tone: 'neutral',
            verdict: `${free} of ${results.length} on free providers`,
            note: `Against ${FREE.size} well-known webmail domains; a small one can be missing`,
            columns: ['Address', 'Provider', 'Result', 'Takes mail'],
            rows: results.map((one) => [
                one.input,
                one.match || one.domain || 'Not readable',
                !one.valid ? 'Not an address' : one.match ? 'Free' : 'Work or own domain',
                one.valid ? MAIL_WORDS[one.mail] : 'Not checked',
            ]),
            factsTitle: 'Summary',
            facts: [
                ['Checked', String(results.length)],
                ['Free providers', String(free)],
                ['Own domains', String(results.length - free - broken)],
                ...emailFacts(results, skipped, FREE.size),
            ],
            data: { results },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'free-email', slug: 'check' },
    examples: [],
});

console.assert(disposableIn('a.mailinator.com') === 'mailinator.com', 'subdomains count');
console.assert(!disposableIn('notmailinator.com'), 'only whole labels match');
console.assert(
    listFrom('is ada@example.org, or x@yopmail.com disposable?', true).join() ===
        'ada@example.org,x@yopmail.com',
    'addresses are read from a sentence',
);
