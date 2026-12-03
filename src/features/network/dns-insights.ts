/*
 * What a domain's records say, in words: who hosts its mail and DNS, its SPF policy, which
 * services it has proved ownership to, and who may issue its certificates.
 */
import type { DnsRecord, DnsType } from './network.functions';

export interface DnsResultSet {
    type: DnsType;
    records: DnsRecord[];
}

const MAIL: [RegExp, string][] = [
    [/\.protection\.outlook\.com$|\.outlook\.com$/i, 'Microsoft 365'],
    [
        /(^|\.)(aspmx\.l\.)?google(mail)?\.com$|\.googlemail\.com$|smtp\.google\.com$/i,
        'Google Workspace',
    ],
    [/\.zoho\.(com|eu|in)$/i, 'Zoho Mail'],
    [/\.protonmail\.ch$|\.proton\.me$/i, 'Proton Mail'],
    [/\.messagingengine\.com$/i, 'Fastmail'],
    [/\.mimecast\.com$/i, 'Mimecast'],
    [/\.pphosted\.com$|\.ppe-hosted\.com$/i, 'Proofpoint'],
    [/\.mailgun\.org$/i, 'Mailgun'],
    [/\.sendgrid\.net$/i, 'SendGrid'],
    [/amazonses\.com$/i, 'Amazon SES'],
    [/\.icloud\.com$/i, 'iCloud Mail'],
    [/\.yandex\.(net|ru)$/i, 'Yandex Mail'],
    [/\.barracudanetworks\.com$/i, 'Barracuda'],
];
const DNS_HOSTS: [RegExp, string][] = [
    [/\.ns\.cloudflare\.com$/i, 'Cloudflare'],
    [/\.awsdns-\d+\./i, 'Amazon Route 53'],
    [/\.azure-dns\./i, 'Azure DNS'],
    [/\.googledomains\.com$|ns-cloud-.*\.googledomains\.com$|\.google\.com$/i, 'Google Cloud DNS'],
    [/\.nsone\.net$/i, 'NS1'],
    [/\.domaincontrol\.com$/i, 'GoDaddy'],
    [/\.registrar-servers\.com$/i, 'Namecheap'],
    [/\.dnsimple(-edge)?\.(com|net|org)$/i, 'DNSimple'],
    [/\.digitalocean\.com$/i, 'DigitalOcean'],
    [/\.vercel-dns\.com$/i, 'Vercel'],
    [/\.netlify\.com$/i, 'Netlify'],
    [/\.ultradns\.(com|net|org|biz)$/i, 'UltraDNS'],
    [/\.dynect\.net$/i, 'Dyn'],
    [/\.akam\.net$|\.akamaiedge\.net$/i, 'Akamai'],
    [/\.hetzner\.(com|de)$/i, 'Hetzner'],
    [/\.ovh\.net$/i, 'OVH'],
    [/\.dns-parking\.com$|\.hostinger\./i, 'Hostinger'],
];
const VERIFIED: [RegExp, string][] = [
    [/^MS=/i, 'Microsoft'],
    [/^google-site-verification=/i, 'Google'],
    [/^facebook-domain-verification=/i, 'Meta'],
    [/^apple-domain-verification=/i, 'Apple'],
    [/^atlassian-domain-verification=/i, 'Atlassian'],
    [/^adobe-idp-site-verification=/i, 'Adobe'],
    [/^anthropic-domain-verification/i, 'Anthropic'],
    [/^openai-domain-verification=/i, 'OpenAI'],
    [/^docusign=/i, 'DocuSign'],
    [/^stripe-verification=/i, 'Stripe'],
    [/^TAILSCALE-/, 'Tailscale'],
    [/^slack-domain-verification=/i, 'Slack'],
    [/^ZOOM_verify_/i, 'Zoom'],
    [/^hubspot-developer-verification=|^hubspot-site-verification=/i, 'HubSpot'],
    [/^onetrust-domain-verification=/i, 'OneTrust'],
    [/^globalsign-domain-verification=|^_globalsign-domain-verification=/i, 'GlobalSign'],
    [/^miro-verification=/i, 'Miro'],
    [/^dropbox-domain-verification=/i, 'Dropbox'],
    [/^shopify-verification-code=/i, 'Shopify'],
    [/^mongodb-site-verification=/i, 'MongoDB'],
    [/^cisco-ci-domain-verification=/i, 'Cisco'],
    [/^webexdomainverification/i, 'Webex'],
    [/^have-i-been-pwned-verification=/i, 'Have I Been Pwned'],
    [/^postman-domain-verification=/i, 'Postman'],
    [/^krisp-domain-verification=/i, 'Krisp'],
    [/^canva-site-verification=/i, 'Canva'],
    [/^figma-domain-verification=/i, 'Figma'],
    [/^notion-domain-verification=/i, 'Notion'],
    [/^loom-site-verification=/i, 'Loom'],
    [/^twilio-domain-verification=/i, 'Twilio'],
    [/^yandex-verification:/i, 'Yandex'],
    [/^citrix-verification-code=/i, 'Citrix'],
    [/^intercom-domain-validation=/i, 'Intercom'],
    [/^segment-site-verification=/i, 'Segment'],
    [/^status-page-domain-verification=/i, 'Statuspage'],
    [/^wiz-domain-verification=/i, 'Wiz'],
    [/^1password-site-verification=|^1password=/i, '1Password'],
    [/^docker-verification=/i, 'Docker'],
    [/^jamf-site-verification=/i, 'Jamf'],
    [/^00D[A-Za-z0-9]{12,15}=/, 'Salesforce'],
];

const name = (table: [RegExp, string][], host: string) =>
    table.find(([re]) => re.test(host.replace(/\.$/, '')))?.[1] ?? '';

export interface Spf {
    raw: string;
    /** Services allowed to send for the domain (include: and redirect=). */
    includes: string[];
    /** Addresses allowed directly (ip4:, ip6:, a, mx). */
    direct: string[];
    /** What happens to mail from anyone else. */
    all: { mark: string; meaning: string; strict: boolean } | null;
}

export function parseSpf(raw: string): Spf {
    const terms = raw.trim().split(/\s+/).slice(1);
    const includes: string[] = [];
    const direct: string[] = [];
    let all: Spf['all'] = null;
    for (const t of terms) {
        const m = /^([+?~-]?)(.*)$/.exec(t)!;
        const [, q, mech] = m;
        if (/^include:/i.test(mech)) includes.push(mech.slice(8));
        else if (/^redirect=/i.test(mech)) includes.push(mech.slice(9));
        else if (/^(ip4|ip6):/i.test(mech) || /^(a|mx)(:|\/|$)/i.test(mech)) direct.push(mech);
        else if (/^all$/i.test(mech)) {
            const mark = q || '+';
            all = {
                mark: `${mark}all`,
                meaning:
                    mark === '-'
                        ? 'Reject mail from anyone else'
                        : mark === '~'
                          ? 'Mark mail from anyone else as suspicious (soft fail)'
                          : mark === '?'
                            ? 'No opinion on anyone else (neutral)'
                            : 'Allow anyone to send: SPF does nothing',
                strict: mark === '-' || mark === '~',
            };
        }
    }
    return { raw, includes, direct, all };
}

export interface DnsInsights {
    addresses: string[];
    alias: string;
    mail: { provider: string; hosts: string[] } | null;
    dnsHost: { provider: string; hosts: string[] } | null;
    spf: Spf | null;
    /** More than one SPF record: receivers treat that as an error. */
    spfCount: number;
    verified: string[];
    caa: string[];
    other: number;
}

const COMMON: DnsType[] = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];

/**
 * What to ask for: the host from a pasted URL, and the types (all: the common ones, or PTR for an
 * IP address, the only record worth asking an address for). Null when there is nothing to ask.
 */
export function dnsQuery(value: string, kind: 'all' | DnsType) {
    const name = value
        .trim()
        .replace(/^https?:\/\//, '')
        .replace(/[/?#].*$/, '');
    if (!name) return null;
    const isIp = /^[\d.]+$|:/.test(name);
    return { name, types: kind === 'all' ? (isIp ? (['PTR'] as DnsType[]) : COMMON) : [kind] };
}

export function readDns(results: DnsResultSet[]): DnsInsights {
    const of = (t: DnsType) => results.find((r) => r.type === t)?.records ?? [];
    const mx = of('MX').map((r) => r.value);
    const ns = of('NS').map((r) => r.value);
    const txt = of('TXT').map((r) => r.value);
    const spfs = txt.filter((t) => /^v=spf1(\s|$)/i.test(t));
    const verified = [...new Set(txt.map((t) => name(VERIFIED, t)).filter(Boolean))];
    const caa = [
        ...new Set(
            of('CAA')
                .map((r) => /^issue(wild)?\s+"([^";]*)/i.exec(r.value)?.[2])
                .filter((v): v is string => !!v),
        ),
    ];
    const recognised = (t: string) => /^v=spf1/i.test(t) || !!name(VERIFIED, t);
    return {
        addresses: [...of('A'), ...of('AAAA')].map((r) => r.value),
        alias: of('CNAME')[0]?.value ?? '',
        mail: mx.length
            ? {
                  provider: [...new Set(mx.map((h) => name(MAIL, h)).filter(Boolean))].join(', '),
                  hosts: mx,
              }
            : null,
        dnsHost: ns.length
            ? {
                  provider: [...new Set(ns.map((h) => name(DNS_HOSTS, h)).filter(Boolean))].join(
                      ', ',
                  ),
                  hosts: ns,
              }
            : null,
        spf: spfs[0] ? parseSpf(spfs[0]) : null,
        spfCount: spfs.length,
        verified,
        caa,
        other: txt.filter((t) => !recognised(t)).length,
    };
}
