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
};

export const tasks: Partial<Record<TaskId, Guide>> = {};
