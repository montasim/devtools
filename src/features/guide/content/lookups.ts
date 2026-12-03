import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

export const tools: Partial<Record<ToolId, Guide>> = {
    dns: {
        intro: 'Look up the DNS records of a domain and read what they say about its mail, hosting and certificates.',
        steps: [
            {
                title: 'Type the domain',
                body: 'Type a domain such as example.com. A pasted URL works too: https:// and the path are dropped for you.',
            },
            {
                title: 'Pick the records',
                body: 'Leave Records on All common, or pick one type to ask for only that.',
            },
            {
                title: 'Look it up',
                body: 'Press Look up, or Enter in the Domain field. The answer comes from public resolvers, not from your network.',
            },
            {
                title: 'Read the summary',
                body: 'With All common, the left side says where the domain points, who handles its mail, its SPF policy, its DNS host, what it is verified with and who may issue its certificates.',
            },
            {
                title: 'Read the records',
                body: 'Every record is listed with its TTL. Use the type chips above the list to show one type; the types with no records are named at the end.',
            },
        ],
        settings: [
            {
                name: 'Records · All common',
                about: 'Asks for A, AAAA, CNAME, MX, TXT, NS, SOA and CAA, and shows the summary. For an IP address it asks for the PTR record only.',
            },
            {
                name: 'Records · one type',
                about: 'A, AAAA, CNAME, MX, TXT, NS, SOA, CAA, SRV or PTR: asks for that type alone, with no summary.',
            },
        ],
        tips: [
            'Records come from Cloudflare (1.1.1.1), then Google (8.8.8.8), so a change you just made may not show until their cached copy expires (the TTL).',
            'Type an IP address to find its name (PTR record).',
        ],
    },
    ip: {
        intro: 'Read an IP address (its kind and every way to write it), or work out the range of a subnet.',
        steps: [
            {
                title: 'Analyze: type an address',
                body: 'Type an IPv4 or IPv6 address, or press My IP to use the address your visit comes from.',
            },
            {
                title: 'Analyze: read it',
                body: 'You see its kind (public, private, carrier-grade NAT…) and the address as an integer, hex, binary, IPv4-mapped IPv6 and its reverse DNS name.',
            },
            {
                title: 'CIDR calculator: type a subnet',
                body: 'Type an address with a prefix (10.0.0.0/16) or with a mask (10.0.0.0 255.255.0.0), IPv4 or IPv6.',
            },
            {
                title: 'CIDR calculator: read the range',
                body: 'A strip of cells shows network bits and host bits, then the network, last address, usable hosts, address count, mask, wildcard and kind.',
            },
        ],
        settings: [],
        tips: [
            'In an IPv4 subnet larger than /31, the network and broadcast addresses are set aside, so usable hosts are two fewer than addresses.',
            'My IP shows “Not available here” when no address reaches the server, for example when DevTools runs locally.',
        ],
    },
    'user-agent': {
        intro: 'Find the browser, engine, system and device a user agent string describes, or pick one from a list of common ones.',
        steps: [
            {
                title: 'Analyze: paste a user agent',
                body: 'Paste a user agent string, or press Mine to use this browser’s.',
            },
            {
                title: 'Read the result',
                body: 'Four tiles show the browser, engine, system and device. A note warns when the system version can’t be trusted from the string alone.',
            },
            {
                title: 'Part by part',
                body: 'Below, the string is coloured part by part (platform, engine, browser, device, bot, legacy…) and each part is explained.',
            },
            {
                title: 'Samples: find one',
                body: 'Search by browser, system or device (iPhone, Firefox, Googlebot), or pick a Category. Click a row to analyze it.',
            },
        ],
        settings: [
            {
                name: 'Category (Samples)',
                about: 'Current browsers, Desktop, Phones and tablets, or Bots and crawlers; All shows every group.',
            },
        ],
        tips: [
            'With Mine, the page also compares the string with this browser’s client hints, which carry details the string freezes, such as the real Windows version.',
            'Samples lists the first 300 matches; search to narrow it.',
        ],
    },
    'http-headers': {
        intro: 'Paste raw HTTP headers to see what each one does and, for a response, which security headers are missing.',
        steps: [
            {
                title: 'Paste the headers',
                body: 'Paste a request or a response from your browser’s network panel, curl -i or a log. The first line (GET /path or HTTP/1.1 200) is read too.',
            },
            {
                title: 'Read the security check',
                body: 'A response gets a grade from A to F, a tile per check, and the header lines that fix what fails, ready to copy. Hover a check for why it matters.',
            },
            {
                title: 'Read each header',
                body: 'Every header is listed with what it does. Use the group chips (Caching, CORS, Security, Cookies…) to show one group.',
            },
        ],
        settings: [],
        tips: [
            'Each line must look like Name: value. Lines that aren’t are listed at the end as not read.',
            'The security check runs on responses only; a request is just explained.',
        ],
    },
    'http-status': {
        intro: 'Look up what an HTTP status code means.',
        steps: [
            {
                title: 'Search',
                body: 'Type a code or part of one (4, 40, 404) to find codes starting with it, or words such as “not found” to search meanings.',
            },
            {
                title: 'Narrow by class',
                body: 'Pick a Category to show one class, from Informational (1xx) to Server Error (5xx).',
            },
            {
                title: 'Read the card',
                body: 'Each card has the code, its phrase, what it means, the status line as sent and the spec that defines it.',
            },
        ],
        settings: [
            {
                name: 'Category',
                about: 'Informational (1xx), Success (2xx), Redirection (3xx), Client Error (4xx) or Server Error (5xx). All shows every class.',
            },
        ],
        tips: [
            'Save, Share and Download take only the codes listed, so search first to keep a short list.',
        ],
    },
    'mime-types': {
        intro: 'Find the MIME type of a file extension, or the extensions of a MIME type.',
        steps: [
            {
                title: 'Search',
                body: 'Type an extension (.webp or webp) or part of a type (image/png).',
            },
            {
                title: 'Narrow by kind',
                body: 'Pick a Category, such as Image, Audio or Font, to show one top-level type.',
            },
            {
                title: 'Copy the type',
                body: 'Each row shows the type and its extensions; the copy button copies the type.',
            },
        ],
        settings: [
            {
                name: 'Category',
                about: 'The top-level type (Application, Audio, Font, Image, 3D Model…). All shows every one.',
            },
        ],
        tips: ['An extension search matches the start of the extension, so .js also finds .json.'],
    },
    'content-types': {
        intro: 'Find the Content-Type header value for what you are sending, with what each one is for.',
        steps: [
            {
                title: 'Search',
                body: 'Type a type, an extension or a use, such as json, .csv or form.',
            },
            {
                title: 'Narrow by kind',
                body: 'Pick a Category to show one top-level type. The common ones are listed first and marked Common.',
            },
            {
                title: 'Copy it',
                body: 'The copy button copies the type; Header copies the whole line, Content-Type: and the type, ready to paste into a request.',
            },
        ],
        settings: [
            {
                name: 'Category',
                about: 'The top-level type (Application, Audio, Font, Image, Message…). All shows every one.',
            },
        ],
        tips: [],
    },
    rss: {
        intro: 'Read an RSS or Atom feed: its items by day, how often it posts and what feed readers may stumble on.',
        steps: [
            {
                title: 'Analyze: paste the feed',
                body: 'Paste RSS 2.0, RSS 1.0 or Atom XML, or drop the file.',
            },
            {
                title: 'From URL: fetch the feed',
                body: 'Type the feed’s address and press Fetch, or Enter in the field.',
            },
            {
                title: 'Read the overview',
                body: 'The feed’s title and format, then its item count, posts in the last 7 days, typical gap between posts and newest post.',
            },
            {
                title: 'Check its health',
                body: 'Posts per day shows the last 14 days. Feed health lists what readers rely on, and says what fails.',
            },
            {
                title: 'Read the items',
                body: 'Items are grouped by day, with time, title, summary, author, categories and media.',
            },
        ],
        settings: [],
        tips: [
            'From URL is fetched by this site’s server, so CORS doesn’t matter, but only public addresses can be reached.',
            'The item list shows the first 200 items.',
        ],
    },
    curl: {
        intro: 'Turn a cURL command into code, or send it and read the response.',
        steps: [
            {
                title: 'Paste the command',
                body: 'Paste a cURL command. Copy as cURL in your browser’s network panel gives one. Both tasks share the same command.',
            },
            {
                title: 'Convert: pick a language',
                body: 'Pick fetch, axios, Python, Go, HTTPie or PowerShell. A line above the code shows the method, address, and how many headers and form fields were read.',
            },
            {
                title: 'Test: send it',
                body: 'Press Send. The request goes from this site’s server, so CORS doesn’t get in the way.',
            },
            {
                title: 'Test: read the response',
                body: 'The status and how long it took, then the response body and headers.',
            },
        ],
        settings: [
            {
                name: 'Language (Convert)',
                about: 'fetch, axios, Python, Go, HTTPie or PowerShell: the code the command is turned into.',
            },
        ],
        tips: [
            'Test reaches public addresses only, not localhost or your network.',
            'Form uploads (-F) can’t be sent from Test; use -d or --data-raw.',
        ],
    },
    'git-branch': {
        intro: 'Turn a ticket title into a clean Git branch name, with the commands to create and push it.',
        steps: [
            {
                title: 'Pick the type',
                body: 'Pick what the branch is for, such as Feature or Bug fix, or No type.',
            },
            {
                title: 'Add the ticket ID',
                body: 'Optional: type the ticket ID (PROJ-142). It is kept as written, with spaces and slashes made safe.',
            },
            {
                title: 'Type the title',
                body: 'Type the ticket title. It becomes lowercase words joined by dashes.',
            },
            {
                title: 'Copy the name or a command',
                body: 'You get the branch name, git switch -c, git checkout -b for older Git, and git push -u to publish it.',
            },
        ],
        settings: [
            {
                name: 'Type',
                about: 'The first part of the name: feature, fix, hotfix, refactor, docs, test, chore, perf, style or ci. No type leaves it out.',
            },
            {
                name: 'Ticket ID',
                about: 'Optional; goes between the type and the title, as in feature/PROJ-142/add-dark-mode.',
            },
        ],
        tips: [
            'The title part is cut to 50 characters.',
            'Accents are removed and symbols become dashes, so a title of only symbols can’t make a name.',
        ],
    },
    chmod: {
        intro: 'Work out Unix file permissions: type a mode as digits (755) or letters (rwxr-xr-x), or tick the boxes, and get the chmod command.',
        steps: [
            {
                title: 'Type or pick a mode',
                body: 'Type digits in Octal or letters in Symbolic (the ls -l form with the type letter first works too). The other box follows. Or pick a common mode.',
            },
            {
                title: 'Tick the boxes',
                body: 'Read, write and execute for the owner, the group and everyone else, plus the special bits. The mode updates as you tick.',
            },
            {
                title: 'Copy the command',
                body: 'You get the mode both ways, chmod with digits and with letters, what each class may do, and a warning for risky modes.',
            },
        ],
        settings: [
            {
                name: 'Octal',
                about: '3 or 4 digits from 0 to 7. A 4th digit in front holds setuid (4), setgid (2) and sticky (1).',
            },
            {
                name: 'Symbolic',
                about: '9 letters: r, w, x or - for owner, group and others. s or S marks setuid and setgid, t or T sticky.',
            },
            {
                name: 'Common modes',
                about: '644 for files, 755 for programs and folders, 600 and 700 for private ones, 775 for a shared group, 777 for everyone (avoid it).',
            },
            {
                name: 'Special',
                about: 'Setuid and setgid run a program with its owner’s or group’s rights; sticky stops others deleting files in a shared folder.',
            },
        ],
        tips: [
            'Execute on a folder means you may enter it; read lets you list it.',
            'A capital S or T means the special bit is on but execute is off.',
        ],
    },
    lorem: {
        intro: 'Placeholder text for designs and tests: paragraphs, sentences, words or a list, as plain text, HTML or Markdown.',
        steps: [
            {
                title: 'Pick how much',
                body: 'Set How many and what to count: paragraphs, sentences, words or list items.',
            },
            {
                title: 'Pick the format',
                body: 'Plain text, HTML (<p> and <ul> tags) or Markdown (a - list).',
            },
            {
                title: 'Copy or download',
                body: 'The text updates as you change the settings. Generate makes new text with the same settings.',
            },
        ],
        settings: [
            {
                name: 'How many',
                about: 'Up to 50 paragraphs, 200 sentences, 2,000 words or 100 list items.',
            },
            {
                name: 'Of',
                about: 'Paragraphs (3–6 sentences each), sentences, words or list items.',
            },
            { name: 'Format', about: 'Plain text, HTML or Markdown.' },
            {
                name: 'Start with “Lorem ipsum”',
                about: 'Begins with the classic “Lorem ipsum dolor sit amet…”; off, every word is random.',
            },
        ],
        tips: [
            'The count of words and characters is under the bar.',
            'From the API, a seed gives the same text every time.',
        ],
    },
    ssl: {
        intro: 'Connect to a host as a browser would, and see its certificate chain, when it expires, whether it is trusted and which TLS versions it accepts.',
        steps: [
            {
                title: 'Type the host',
                body: 'Type a domain such as example.com (a pasted URL works). Change Port when the service isn’t on 443.',
            },
            {
                title: 'Check it',
                body: 'Press Check, or Enter in the Host field. This server connects with the name you typed (SNI), then tries TLS 1.0, 1.1, 1.2 and 1.3 one by one.',
            },
            {
                title: 'Read the summary',
                body: 'Expiry is green with 30 days or more left, amber under 30 and red once expired. Trusted says whether the chain leads to a root browsers trust, and why not. Hostname says whether the certificate covers the name you typed.',
            },
            {
                title: 'Read the chain',
                body: 'The server’s certificate comes first, then each intermediate and the root: who it is for, who issued it, its dates, key and SHA-256 fingerprint. The copy button on each copies it as PEM.',
            },
        ],
        settings: [
            {
                name: 'Host',
                about: 'A domain or a public IP address. Private and local addresses are refused.',
            },
            {
                name: 'Port',
                about: 'The port to connect to: 443 by default; 8443, 993 (IMAPS) or 465 (SMTPS) work too.',
            },
        ],
        tips: [
            'TLS 1.0 and 1.1 are retired: if the host still accepts them, the TLS versions row turns amber.',
            '“The chain is incomplete” usually means the server doesn’t send its intermediate certificate: add it to the certificate file on the server.',
        ],
    },
    whois: {
        intro: 'See who a domain is registered with, since when and until when, and how it is locked, straight from its registry.',
        steps: [
            {
                title: 'Type the domain',
                body: 'Type a domain such as example.com. A pasted URL works, and www.example.com is looked up as example.com when the registry doesn’t know the subdomain.',
            },
            {
                title: 'Look it up',
                body: 'Press Look up, or Enter in the Domain field. The answer comes from the registry’s RDAP server, the modern WHOIS.',
            },
            {
                title: 'Read the registration',
                body: 'The left side gives the registrar, the expiry date (amber under 30 days), when it was created and last changed, and whether DNSSEC is on.',
            },
            {
                title: 'Read the status and name servers',
                body: 'Each status code is explained in words. Press a name server to look it up in the DNS tool.',
            },
        ],
        settings: [
            {
                name: 'Domain',
                about: 'The domain to look up. IP addresses are not looked up here.',
            },
        ],
        tips: [
            '“isn’t registered” means the registry has no record of the domain, so it may be free to register.',
            'Some country domains have no RDAP server: their registry’s own website usually has a WHOIS search.',
            'Owner contact details are mostly hidden for privacy, so they aren’t shown.',
        ],
    },
    og: {
        intro: 'See how a link unfurls in chat and social apps, and which preview tags are missing or too long.',
        steps: [
            {
                title: 'Type the page’s address',
                body: 'Type the full address, starting with https://.',
            },
            {
                title: 'Preview it',
                body: 'Press Preview, or Enter in the Page field. This server reads the page’s head (the first 512 KB) and checks that the preview image can be fetched.',
            },
            {
                title: 'Compare the previews',
                body: 'The left side lays the title, description and image out the way X, Facebook, LinkedIn, Slack and WhatsApp place them, in this site’s own neutral style.',
            },
            {
                title: 'Fix what the checklist flags',
                body: 'The checklist marks missing tags in red and tags that are too long or worth adding in amber. Under it, every meta tag found in the page is listed.',
            },
        ],
        settings: [
            {
                name: 'Page',
                about: 'The page to read. Only public addresses are fetched; redirects are followed.',
            },
        ],
        tips: [
            'Images under 600 px wide usually get a small card instead of a large one.',
            'Apps cache previews: after changing tags, a link already shared may keep its old preview for a while.',
        ],
    },
    robots: {
        intro: 'Test whether a crawler may fetch a URL under a robots.txt, and check a sitemap for problems.',
        steps: [
            {
                title: 'robots.txt: get the file',
                body: 'Paste robots.txt into the editor, or type a site in Site and press Fetch to load its /robots.txt.',
            },
            {
                title: 'robots.txt: test a URL',
                body: 'Type a path or a whole URL in URL or path, and pick a crawler. The result says Allowed or Blocked, and which line decided it.',
            },
            {
                title: 'robots.txt: read the file',
                body: 'Under the result: every group with its user agents and rule counts, the Sitemap lines, and lines crawlers skip.',
            },
            {
                title: 'Sitemap: check one',
                body: 'On the Sitemap tab, type the sitemap’s address and press Check. A sitemap index is followed one level down, up to 25 files.',
            },
            {
                title: 'Sitemap: read the result',
                body: 'The left side lists each file read and every issue found. The right side lists the URLs with their lastmod date; type in Filter to find some.',
            },
        ],
        settings: [
            {
                name: 'Site',
                about: 'Fetch reads /robots.txt at this site’s address (https:// is added when left out).',
            },
            {
                name: 'URL or path',
                about: 'The address to test. Only the path and query matter; the host is ignored.',
            },
            {
                name: 'Crawler',
                about: 'The user agent to test for. The user agents named in the file are listed first; * means any crawler without its own group.',
            },
            { name: 'Sitemap', about: 'The sitemap or sitemap index to read.' },
            { name: 'Filter', about: 'Shows only the URLs that contain what you type.' },
        ],
        tips: [
            'Rules follow Google’s reading (RFC 9309): the longest matching rule wins, and Allow wins a tie. * matches anything and $ marks the end of the URL.',
            'A crawler with its own group ignores the * group entirely.',
            'If robots.txt answers 4xx, crawlers treat the site as having no rules; a 5xx answer makes them crawl nothing.',
            'Sitemaps over 1 MB are only read up to the first megabyte here.',
        ],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = {};
