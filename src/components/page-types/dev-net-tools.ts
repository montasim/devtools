export type DevNetSetup = {
    action: string;
    work: string;
    needs: string[];
    empty: { title: string; hint: string };
    hints?: Record<string, string>;
    where: string;
    onLoad?: boolean;
    asYouType?: boolean;
    guide: { steps: string[]; tip: string };
};

const SERVER = 'Asked from the DevTools server, which only reaches public addresses';
const RESOLVER = 'Asked from this browser over DNS over HTTPS';

export const DEV_NET_TOOLS: Record<string, DevNetSetup> = {
    'cors-checker': {
        action: 'Check',
        work: 'Asking like a browser would',
        needs: ['url', 'origin'],
        empty: {
            title: 'The CORS answer will appear here',
            hint: 'Type the address to call and the origin of your page, then press Check.',
        },
        hints: {
            url: 'https://…',
            origin: 'https://…',
            headers: 'Authorization, …',
        },
        where: SERVER,
        onLoad: true,
        guide: {
            steps: [
                'Type the URL your page calls and the Origin of your page',
                'Pick the Method, list the Request headers your code sends, and turn on With credentials if it sends cookies',
                'Press Check to see each rule and what to change on the server',
            ],
            tip: 'Only header names are used. POST, PUT, PATCH and DELETE are never sent: just the OPTIONS question, so nothing changes on the server.',
        },
    },
    'dns-lookup': {
        action: 'Look up',
        work: 'Looking up the records',
        needs: ['domain'],
        empty: {
            title: 'The DNS records will appear here',
            hint: 'Type a domain, then press Look up.',
        },
        hints: { domain: 'Domain or IP' },
        where: RESOLVER,
        onLoad: true,
        guide: {
            steps: [
                'Type a Domain, or an IP address to get its name (PTR)',
                'Leave Record type on All common, or pick one type',
                'Press Look up to list each record with its TTL, plus SPF, DMARC and DNSSEC',
            ],
            tip: 'SRV records live under a service name, such as _sip._tcp and then the domain.',
        },
    },
    'ip-tools': {
        action: 'Read',
        work: 'Reading the address',
        needs: ['ip'],
        empty: {
            title: 'The address will be explained here',
            hint: 'Type an IPv4 or IPv6 address, or a range with a slash.',
        },
        hints: { ip: 'IPv4, IPv6 or CIDR' },
        where: 'Worked out on this device',
        asYouType: true,
        guide: {
            steps: [
                'Type an IPv4 or IPv6 address in IP address',
                'Read what kind of address it is and every way to write it',
                'Add a size, such as /22, to see that network’s first and last host',
            ],
            tip: 'Without a size, the network shown is the /24 around an IPv4 address or the /64 around an IPv6 one.',
        },
    },
    'stun-turn-tester': {
        action: 'Test',
        work: 'Collecting address candidates',
        needs: ['url'],
        empty: {
            title: 'The candidates will appear here',
            hint: 'Type a STUN or TURN server, then press Test.',
        },
        hints: { url: 'stun:host:3478', username: 'For TURN' },
        where: 'Tested from this browser with WebRTC',
        guide: {
            steps: [
                'Type the address of a STUN or TURN server, such as stun:host:3478',
                'For TURN, fill in the User name and the TURN password',
                'Press Test to see the addresses the server returns and how long each took',
            ],
            tip: 'The server you test sees this device’s public address. The TURN password stays on this page and is never saved.',
        },
    },
    'rss-feed-viewer': {
        action: 'Fetch',
        work: 'Fetching the feed',
        needs: ['feed'],
        empty: {
            title: 'The feed’s items will appear here',
            hint: 'Type the address of a feed, or of a site that has one, then press Fetch.',
        },
        hints: { feed: 'https://…' },
        where: SERVER,
        onLoad: true,
        guide: {
            steps: [
                'Type a Feed URL; a normal page works too when it links to its feed',
                'Press Fetch to list the items, newest first',
                'Check the side panel for the format and what is missing',
            ],
            tip: 'RSS 2.0, RSS 1.0 and Atom feeds up to 2 MB are read.',
        },
    },
    'ssl-tls-checker': {
        action: 'Check',
        work: 'Checking the certificate',
        needs: ['host'],
        empty: {
            title: 'The certificate will appear here',
            hint: 'Type a host name, then press Check.',
        },
        hints: { host: 'Host name' },
        where: SERVER,
        onLoad: true,
        guide: {
            steps: [
                'Type the Host, and change the Port when it isn’t 443',
                'Press Check to connect the way a browser would',
                'Read the days left, the names it covers, the chain and the TLS versions it accepts',
            ],
            tip: 'TLS 1.0 and 1.1 are outdated: a server that still accepts them shows a warning.',
        },
    },
    'whois-lookup': {
        action: 'Look up',
        work: 'Asking the registry',
        needs: ['domain'],
        empty: {
            title: 'The registration will appear here',
            hint: 'Type a domain, then press Look up.',
        },
        hints: { domain: 'Domain' },
        where: `${SERVER}, over RDAP`,
        onLoad: true,
        guide: {
            steps: [
                'Type a Domain; a subdomain is traced back to the registered name',
                'Press Look up to ask the registry over RDAP, the modern WHOIS',
                'Read the registrar, the dates, the status and the name servers',
            ],
            tip: 'Some country registries have no RDAP, and most owners are hidden for privacy.',
        },
    },
    'link-preview': {
        action: 'Fetch',
        work: 'Reading the page’s share tags',
        needs: ['page'],
        empty: {
            title: 'The share tags will appear here',
            hint: 'Type a page address, then press Fetch.',
        },
        hints: { page: 'https://…' },
        where: SERVER,
        onLoad: true,
        guide: {
            steps: [
                'Type the Page URL you want to share',
                'Press Fetch to read its Open Graph and Twitter tags',
                'Fix what is marked missing, then check the image size and the text lengths in the side panel',
            ],
            tip: 'Tags that scripts add after the page loads aren’t seen, and most apps that show previews don’t see them either.',
        },
    },
    'robots-txt-checker': {
        action: 'Test',
        work: 'Reading robots.txt',
        needs: ['site'],
        empty: {
            title: 'The robots.txt rules will appear here',
            hint: 'Type a site, then press Test.',
        },
        hints: { site: 'https://…', 'url-or-path': '/path/' },
        where: SERVER,
        onLoad: true,
        guide: {
            steps: [
                'Type the Site and the Path to test',
                'Pick the Crawler; * is any crawler without rules of its own',
                'Press Test to see the line that decides, and what the first sitemap holds',
            ],
            tip: 'The longest matching rule wins, and Allow wins a tie. No robots.txt means everything is allowed.',
        },
    },
    'temp-email-checker': {
        action: 'Check',
        work: 'Checking the domains',
        needs: ['emails'],
        empty: {
            title: 'The verdict on each address will appear here',
            hint: 'Paste email addresses or domains, then press Check.',
        },
        where: 'Checked on this device; only the domain names go to a DNS resolver',
        onLoad: true,
        guide: {
            steps: [
                'Paste Email addresses or domains, one per line',
                'Press Check to compare them with well-known disposable inboxes',
                'Look at Takes mail to spot domains that can’t receive anything',
            ],
            tip: 'The list holds the well-known services, not every one: “Not on the list” is not a promise. Up to 1,000 at a time; mail servers are looked up for the first 50 domains.',
        },
    },
    'free-email-checker': {
        action: 'Check',
        work: 'Checking the domains',
        needs: ['emails'],
        empty: {
            title: 'The provider of each address will appear here',
            hint: 'Paste email addresses or domains, then press Check.',
        },
        where: 'Checked on this device; only the domain names go to a DNS resolver',
        onLoad: true,
        guide: {
            steps: [
                'Paste Email addresses or domains, one per line',
                'Press Check to tell webmail such as Gmail apart from a domain of its own',
                'Look at Takes mail to spot domains that can’t receive anything',
            ],
            tip: 'The list holds the well-known webmail services, not every one. Up to 1,000 at a time; mail servers are looked up for the first 50 domains.',
        },
    },
};
