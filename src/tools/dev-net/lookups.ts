import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { callNet, fetchPage, headerOf, type TlsReport } from '@/tools/dev-net/caller';
import {
    addressFrom,
    dayText,
    hostFrom,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    type NetReport,
} from '@/tools/dev-net/report';

const DAY = 86_400_000;

const sslOptions = z.object({
    host: z.string().default('').describe('The host to connect to, such as example.com'),
    port: z.number().int().min(1).max(65535).default(443).describe('The TLS port'),
});

const TRUST: Record<string, string> = {
    CERT_HAS_EXPIRED: 'Expired',
    CERT_NOT_YET_VALID: 'Not valid yet',
    ERR_TLS_CERT_ALTNAME_INVALID: 'For another name',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'Self-signed',
    SELF_SIGNED_CERT_IN_CHAIN: 'Unknown authority',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'Incomplete chain',
    UNABLE_TO_GET_ISSUER_CERT: 'Incomplete chain',
    UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'Unknown authority or incomplete chain',
    CERT_REVOKED: 'Revoked',
};

const commonName = (name: string) => /CN=([^,]+)/.exec(name)?.[1] ?? name;

type SslData = TlsReport & { host: string; port: number; daysLeft: number; hsts: string };

export const sslTool = defineTool<typeof sslOptions, unknown, NetReport<SslData>>({
    id: 'ssl-tls-checker',
    description:
        'A host’s certificate chain, days to expiry, trust, name match, cipher and which TLS versions (1.0 to 1.3) it accepts.',
    input: 'none',
    output: 'json',
    options: sslOptions,
    run: async (input, options, { signal, stage }) => {
        const typed = addressFrom(options.host, input, 'host');
        const host = hostFrom(typed);
        const typedPort = /:(\d+)(?:\/|$)/.exec(typed.replace(/^[a-z]+:\/\//i, ''))?.[1];
        const port = typedPort && options.port === 443 ? Number(typedPort) : options.port;
        if (port < 1 || port > 65535)
            throw new ToolError('Not a port', 'Ports run from 1 to 65,535.');
        stage?.(`Connecting to ${host}:${port}`);
        const [tls, page] = await Promise.all([
            callNet<'tls'>({ kind: 'tls', host, port }, signal),
            port === 443
                ? fetchPage(`https://${host}/`, signal, { method: 'HEAD', follow: false }).catch(
                      () => undefined,
                  )
                : undefined,
        ]);
        const [leaf] = tls.chain;
        if (!leaf) throw new ToolError('No certificate', `${host}:${port} didn’t send one.`);
        const daysLeft = Math.floor((Date.parse(leaf.to) - Date.now()) / DAY);
        const problem = tls.problem ? (TRUST[tls.problem] ?? tls.problem) : '';
        const old = tls.versions.filter(({ name, accepted }) => accepted && /1\.[01]$/.test(name));
        const accepted = tls.versions.filter((version) => version.accepted);
        const hsts = page ? headerOf(page.headers, 'strict-transport-security') : '';
        const names = leaf.names.map((name) => name.replace(/^DNS:/, ''));
        const days = `${countOf(Math.abs(daysLeft), 'day')} ${daysLeft < 0 ? 'ago' : 'left'}`;
        return {
            tone: problem ? 'danger' : daysLeft < 21 || old.length ? 'warning' : 'success',
            verdict: problem ? `Not trusted · ${problem}` : `Valid · ${days}`,
            note: `${host}:${port} · ${tls.protocol.replace(/^TLSv1$/, 'TLSv1.0').replace('TLSv', 'TLS ')}`,
            columns: ['Check', 'Result'],
            rows: [
                ['Certificate', `${commonName(leaf.subject)}, issued by ${leaf.issuer}`],
                ['Valid', `${dayText(leaf.from)} to ${dayText(leaf.to)} (${days})`],
                ['Names', names.join(', ') || 'None listed'],
                [
                    'Chain',
                    `${tls.chain.map(({ subject }) => commonName(subject)).join(' → ')}${problem ? '' : ' · trusted'}`,
                ],
                [
                    'Accepts',
                    `${accepted.map(({ name }) => name).join(', ')}${old.length ? ' · 1.0 and 1.1 are outdated' : ''}`,
                ],
                [
                    'HSTS',
                    port !== 443
                        ? 'Only checked on port 443'
                        : page
                          ? hsts || 'Not sent'
                          : 'Couldn’t check: the page didn’t load',
                ],
                ['OCSP stapling', tls.stapled ? 'Yes' : 'No'],
            ],
            factsTitle: 'Key',
            facts: [
                ['Type', leaf.key],
                ['Signature', leaf.signature],
                ['Cipher', tls.cipher],
                ['Address', tls.address],
                ['Serial', leaf.serial],
                ['SHA-256', leaf.sha256],
            ],
            data: { ...tls, host, port, daysLeft, hsts },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'ssl', slug: 'check' },
    examples: [],
});

type RdapEntity = {
    roles?: string[];
    vcardArray?: [string, [string, unknown, string, unknown][]];
    publicIds?: { type: string; identifier: string }[];
    entities?: RdapEntity[];
};

type RdapDomain = {
    ldhName?: string;
    status?: string[];
    events?: { eventAction: string; eventDate: string }[];
    nameservers?: { ldhName?: string }[];
    secureDNS?: { delegationSigned?: boolean };
    entities?: RdapEntity[];
};

const REGISTRIES = 'https://data.iana.org/rdap/dns.json';

const held: { services?: Promise<[string[], string[]][]> } = {};

async function registryFor(domain: string, signal: AbortSignal) {
    held.services ??= fetchPage(REGISTRIES, signal)
        .then((page) => (JSON.parse(page.body) as { services: [string[], string[]][] }).services)
        .catch((error: unknown) => {
            held.services = undefined;
            throw error;
        });
    const services = await held.services;
    const labels = domain.split('.');
    for (let at = 1; at < labels.length; at += 1) {
        const zone = labels.slice(at).join('.');
        const servers = services.find(([zones]) => zones.includes(zone))?.[1];
        const server = servers?.find((url) => url.startsWith('https:')) ?? servers?.[0];
        if (server) return server.endsWith('/') ? server : `${server}/`;
    }
    throw new ToolError(
        `.${labels.at(-1)} has no public lookup`,
        'This registry doesn’t offer RDAP, the modern WHOIS. Look the domain up on the registry’s own site.',
    );
}

const entityWith = (entities: RdapEntity[] | undefined, role: string): RdapEntity | undefined =>
    entities?.find((entity) => entity.roles?.includes(role)) ??
    entities?.map((entity) => entityWith(entity.entities, role)).find(Boolean);

const cardValue = (entity: RdapEntity | undefined, field: string) => {
    const value = entity?.vcardArray?.[1].find(([name]) => name === field)?.[3];
    return typeof value === 'string' ? value : '';
};

const whoisOptions = z.object({
    domain: z.string().default('').describe('The domain to look up, such as example.com'),
});

type WhoisData = {
    domain: string;
    registered: boolean;
    server: string;
    registrar: string;
    created: string;
    updated: string;
    expires: string;
    status: string[];
    nameServers: string[];
    signed: boolean;
    abuse: string;
};

const ageText = (days: number) =>
    days < 60
        ? countOf(days, 'day')
        : days < 730
          ? countOf(Math.floor(days / 30.44), 'month')
          : countOf(Math.floor(days / 365.25), 'year');

export const whoisTool = defineTool<typeof whoisOptions, unknown, NetReport<WhoisData>>({
    id: 'whois-lookup',
    description:
        'A domain’s registration from its registry over RDAP: registrar, created, updated and expiry dates, status, name servers and DNSSEC.',
    input: 'none',
    output: 'json',
    options: whoisOptions,
    run: async (input, options, { signal, stage }) => {
        const asked = hostFrom(addressFrom(options.domain, input, 'domain'));
        stage?.('Finding the registry');
        const server = await registryFor(asked, signal);
        const labels = asked.split('.');
        let found: RdapDomain | undefined;
        let domain = asked;
        for (let at = 0; at < labels.length - 1 && !found; at += 1) {
            const name = labels.slice(at).join('.');
            stage?.(`Asking the registry about ${name}`);
            const page = await fetchPage(`${server}domain/${name}`, signal, {
                headers: [['Accept', 'application/rdap+json']],
            });
            if (page.status === 404 || page.status === 400 || page.status === 422) continue;
            if (page.status === 429)
                throw new ToolError(
                    'The registry is busy',
                    'It limits how often it can be asked. Wait a minute, then try again.',
                );
            try {
                if (page.status !== 200) throw new Error(String(page.status));
                found = JSON.parse(page.body) as RdapDomain;
                domain = name;
            } catch {
                throw new ToolError(
                    'The registry didn’t answer properly',
                    `${new URL(server).host} replied ${page.status}. Try again later.`,
                );
            }
        }
        const host = new URL(server).host;
        const event = (action: string) =>
            found?.events?.find(({ eventAction }) => eventAction === action)?.eventDate ?? '';
        const registrar = entityWith(found?.entities, 'registrar');
        const data: WhoisData = {
            domain: found ? domain : asked,
            registered: Boolean(found),
            server,
            registrar: cardValue(registrar, 'fn') || cardValue(registrar, 'org'),
            created: event('registration'),
            updated: event('last changed'),
            expires: event('expiration'),
            status: found?.status ?? [],
            nameServers: (found?.nameservers ?? []).flatMap(({ ldhName }) =>
                ldhName ? [ldhName.toLowerCase().replace(/\.$/, '')] : [],
            ),
            signed: Boolean(found?.secureDNS?.delegationSigned),
            abuse: cardValue(entityWith(registrar?.entities, 'abuse'), 'email'),
        };
        if (!found)
            return {
                tone: 'neutral',
                verdict: 'Not registered',
                note: `${asked} · the registry has no record (${host})`,
                columns: ['Field', 'Value'],
                rows: [
                    ['Domain', asked],
                    ['Registered', 'No record at the registry'],
                    [
                        'Can you buy it?',
                        'Not certain: a registry can hold names back. Ask a registrar.',
                    ],
                ],
                factsTitle: 'Domain',
                facts: [['Registry', host]],
                data,
            };
        const created = Date.parse(data.created);
        const left = Math.floor((Date.parse(data.expires) - Date.now()) / DAY);
        const owner = cardValue(entityWith(found.entities, 'registrant'), 'fn');
        const iana = registrar?.publicIds?.find(({ type }) => /iana/i.test(type))?.identifier;
        return {
            tone: left < 30 ? 'warning' : 'success',
            verdict: left < 0 ? 'Registered · past its expiry date' : 'Registered',
            note: `${domain}${domain === asked ? '' : ` (from ${asked})`} · ${host}`,
            columns: ['Field', 'Value'],
            rows: [
                ['Domain', domain],
                ['Registrar', `${data.registrar || 'Not given'}${iana ? ` · IANA ${iana}` : ''}`],
                ['Created', dayText(data.created)],
                ['Expires', dayText(data.expires)],
                ['Updated', dayText(data.updated)],
                ['Status', data.status.join(', ') || 'None'],
                ['Name servers', data.nameServers.join(', ') || 'None'],
                ['DNSSEC', data.signed ? 'Signed' : 'Not signed'],
            ],
            factsTitle: 'Domain',
            facts: [
                [
                    'Age',
                    Number.isNaN(created)
                        ? 'Not given'
                        : ageText(Math.floor((Date.now() - created) / DAY)),
                ],
                [
                    'Expires in',
                    Number.isNaN(left) ? 'Not given' : left < 0 ? 'Expired' : ageText(left),
                ],
                ['Owner', owner || 'Not published'],
                ...(data.abuse ? ([['Report abuse', data.abuse]] as [string, string][]) : []),
                ['Registry', host],
            ],
            data,
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'whois', slug: 'lookup' },
    examples: [],
});
