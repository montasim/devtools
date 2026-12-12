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
                body: 'Type a code or part of one (4, 40, 404) to find codes starting with it, or words such as “not found” to search meanings. Press / to jump to the search box.',
            },
            {
                title: 'Narrow by class',
                body: 'Pick a class in the bar, from 1xx (Informational) to 5xx (Server Error). All shows every class.',
            },
            {
                title: 'Open a code',
                body: 'Select a code in the list to see it in full on the right: what it means, the spec that defines it, its class and the status line to copy.',
            },
        ],
        settings: [
            {
                name: 'All · 1xx · 2xx · 3xx · 4xx · 5xx',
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
                body: 'Paste a cURL command. Convert understands POSIX shells and Chrome’s Copy as cURL (cmd) output.',
            },
            {
                title: 'Convert: pick a language',
                body: 'Pick a client from the Language dropdown in the Code header. The summary above the code shows the method, address, header and form counts, and options that need attention.',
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
                about: 'Choose fetch, axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell.',
            },
            { name: 'Async Rust', about: 'Use the async reqwest client with Tokio.' },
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
    'project-files': {
        intro: 'Make the two files every new repository needs: a .gitignore merged from templates, and a LICENSE with your name in it.',
        steps: [
            {
                title: 'Pick a task',
                body: '.gitignore merges templates for your languages, frameworks, systems and editors. License writes the full text of a license.',
            },
            {
                title: 'Copy or download',
                body: 'Copy puts the file on your clipboard; Download saves it as .gitignore or LICENSE, ready for the root of your repository.',
            },
        ],
        settings: [],
        tips: [
            'The templates are a trimmed, curated set after github/gitignore, which is public domain (CC0).',
            'Nothing you pick or type leaves this browser.',
        ],
    },
    binary: {
        intro: 'Read MessagePack, CBOR and Protobuf bytes as JSON, and write JSON as MessagePack or CBOR. Everything runs in this browser.',
        steps: [
            {
                title: 'Pick a task',
                body: 'MessagePack → JSON, CBOR → JSON and Protobuf → JSON read bytes; JSON → MessagePack and JSON → CBOR write them.',
            },
            {
                title: 'Paste',
                body: 'Reading: paste the bytes as hex or base64, or drop a file up to 1 MB. Writing: paste JSON.',
            },
            {
                title: 'Look at the result',
                body: 'Switch between the text and Bytes, a hex dump where pointing at a byte lights up the value it belongs to. Notes above say what JSON couldn’t hold as is.',
            },
        ],
        settings: [
            {
                name: 'Read as',
                about: 'Auto, Hex or Base64: how the pasted bytes are written. Auto reads hex when the text can be hex, otherwise base64.',
            },
        ],
        tips: [
            'Binary values are {"$bytes": "hex"}, CBOR tags {"$tag": n, "value": …}, MessagePack extensions {"$ext": n, "$bytes": "hex"}. Writing takes the same forms back.',
            'Integers past 2^53 come out as strings so they aren’t rounded; to write one, use {"$int": "digits"}.',
            'Several values in a row (a stream) come out as a list.',
        ],
    },
    docker: {
        intro: 'Turn docker run commands into a compose.yaml, or a compose file into docker run commands.',
        steps: [
            {
                title: 'Paste',
                body: 'Paste on the left, or drop a file. Run → Compose takes one or more docker run commands; Compose → run takes a compose.yaml.',
            },
            {
                title: 'Read the result',
                body: 'The other form appears on the right as you type. Anything that has no counterpart is listed above it under Not carried over, never dropped without a word.',
            },
            {
                title: 'Copy or download',
                body: 'Copy the result, or download it as compose.yaml or docker-run.sh.',
            },
        ],
        settings: [],
        tips: [
            'Quotes, backslash line breaks, sudo and docker container run are all understood.',
            'Nothing is sent anywhere: the conversion runs in this browser.',
        ],
    },
    semver: {
        intro: 'Check a version against an npm range, see what the range means, and get the next versions. Uses npm’s own semver package, so the answers match npm.',
        steps: [
            {
                title: 'Type a version',
                body: 'Type it in Version, like 1.4.2, v2.0.0 or 1.0.0-beta.2. You get its major, minor and patch, any pre-release and build, and the next patch, minor, major and pre-release.',
            },
            {
                title: 'Add a range',
                body: 'Type a range in Range, like ^1.2.0, ~1.4, >=2 <3 or 1.x. The page says whether the version is in it, and writes the range out the way npm reads it (^1.2.0 is >=1.2.0 <2.0.0-0).',
            },
        ],
        settings: [
            {
                name: 'Version',
                about: 'major.minor.patch, with an optional -pre-release and +build.',
            },
            { name: 'Range', about: 'Optional. Any range npm accepts in package.json.' },
        ],
        tips: [
            'Like npm, a range only takes pre-releases of the same major.minor.patch it names: ^1.2.0 doesn’t take 1.3.0-beta.1.',
            'The build part (+exp.sha) is shown but never changes the order.',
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
    'html-head': {
        intro: 'Generate an HTML head block with page metadata, crawler directives and Open Graph tags.',
        steps: [
            {
                target: 'head-details',
                title: 'Enter the page details',
                body: 'Start with Page title. Add a Description, Canonical URL and Favicon URL if you have them. Leave Robots at its default unless you want to restrict crawlers.',
            },
            {
                target: 'head-social',
                title: 'Add Open Graph tags',
                body: 'Turn on Open Graph tags for social previews. Supply a Canonical URL and a Social image URL. Add Social image alt text to describe the image.',
            },
            {
                target: 'head-output',
                title: 'Copy or download the HTML',
                body: 'The HTML updates as you type. Use Copy or Download in the HTML panel, or Save or Share from the task toolbar.',
            },
        ],
        settings: [
            {
                name: 'Page title',
                about: 'Required. Sets the browser tab title and the Open Graph title when enabled.',
            },
            {
                name: 'Description',
                about: 'Optional summary of the page. Also used in Open Graph tags when enabled.',
            },
            {
                name: 'Canonical URL',
                about: 'The preferred absolute HTTP or HTTPS URL for this page.',
            },
            {
                name: 'Favicon URL',
                about: 'An absolute HTTP or HTTPS URL, or a path like /favicon.ico.',
            },
            { name: 'Robots', about: 'Use crawler defaults or add noindex, nofollow, or both.' },
            {
                name: 'Open Graph tags',
                about: 'Add social metadata for a website. Requires a canonical URL and an image URL.',
            },
            {
                name: 'Social image URL',
                about: 'The absolute HTTP or HTTPS URL of the image used in social previews.',
            },
            {
                name: 'Social image alt text',
                about: 'A short description of what the social image shows.',
            },
        ],
        tips: [
            'UTF-8 and responsive viewport tags are included automatically.',
            'If the page already has a head block, merge the needed tags into it and avoid duplicating existing tags.',
            'The HEAD reference link explains other tags you can add by hand.',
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

export const tasks: Partial<Record<TaskId, Guide>> = {
    'gitignore-generate': {
        intro: 'Tick what your project uses; their .gitignore templates merge into one file.',
        steps: [
            {
                title: 'Tick templates',
                body: 'Templates are grouped into Languages, Frameworks, Tools, Operating systems and Editors. Tick every one your project and your team use.',
            },
            {
                title: 'Read the merged file',
                body: 'Each template gets a ### heading. A rule another template already added is left out; the line above the file says how many.',
            },
            {
                title: 'Copy or download',
                body: 'Copy it, or Download it as .gitignore for the root of your repository.',
            },
        ],
        settings: [
            { name: 'Search templates', about: 'Narrows the list by name: node, python, macos…' },
            { name: 'Clear', about: 'Unticks every template.' },
        ],
        tips: [
            'Add your editor and system even if teammates use others: it keeps their files out too.',
            'Rules starting with ! put back a file an earlier rule left out, so order matters: keep the headings in place when you edit.',
        ],
    },
    'license-generate': {
        intro: 'Pick a license and fill the year and the copyright holder; the full text is ready for a LICENSE file.',
        steps: [
            {
                title: 'Pick a license',
                body: 'Each license says when to pick it, whether it is permissive or copyleft, and whether it grants patents. Permissive lets others keep their changes closed; copyleft makes them share.',
            },
            {
                title: 'Fill the year and holder',
                body: 'Type the Year (this year when empty) and the Copyright holder: you, your company, or “the Foo contributors”.',
            },
            {
                title: 'Copy or download',
                body: 'Copy the text, or Download it as LICENSE for the root of your repository.',
            },
        ],
        settings: [
            { name: 'Year', about: 'A year, like 2026, or a range like 2020-2026.' },
            {
                name: 'Copyright holder',
                about: 'The person or organisation that owns the copyright.',
            },
            {
                name: 'License',
                about: 'MIT, Apache 2.0, GNU GPL v3, Mozilla Public License 2.0, BSD 2-Clause, BSD 3-Clause, ISC or The Unlicense.',
            },
        ],
        tips: [
            'The texts are the licenses as published, word for word; only the year and holder are filled in.',
            'Apache 2.0 and GPL v3 name the holder in their how-to-apply notice at the end; MPL 2.0 and The Unlicense name no one.',
            'Not sure? MIT for the least fuss, Apache 2.0 when patents matter, GPL v3 to keep every version open.',
        ],
    },
    'msgpack-decode': {
        intro: 'Read MessagePack bytes as JSON.',
        steps: [
            {
                title: 'Paste the bytes',
                body: 'Paste them as hex (spaces, commas and 0x are fine) or base64 on the left, or drop a file up to 1 MB.',
            },
            {
                title: 'Read the JSON',
                body: 'JSON shows it as text, Tree as a tree you can fold, Bytes as a hex dump where pointing at a byte lights up the whole value it belongs to.',
            },
        ],
        settings: [
            {
                name: 'Read as',
                about: 'Auto reads hex when the text can be hex, otherwise base64. Pick Hex or Base64 when it guesses wrong (deadbeef is both).',
            },
        ],
        tips: [
            'Extensions come out as {"$ext": type, "$bytes": "hex"}; the timestamp extension (−1) also gets its date.',
            'Integers past 2^53 are strings, so nothing is rounded.',
        ],
    },
    'cbor-decode': {
        intro: 'Read CBOR bytes as JSON.',
        steps: [
            {
                title: 'Paste the bytes',
                body: 'Paste them as hex (spaces, commas and 0x are fine) or base64 on the left, or drop a file up to 1 MB.',
            },
            {
                title: 'Read the JSON',
                body: 'JSON shows it as text, Tree as a tree you can fold, Bytes as a hex dump where pointing at a byte lights up the whole value it belongs to.',
            },
        ],
        settings: [
            {
                name: 'Read as',
                about: 'Auto reads hex when the text can be hex, otherwise base64. Pick Hex or Base64 when it guesses wrong (deadbeef is both).',
            },
        ],
        tips: [
            'Tags come out as {"$tag": n, "value": …} with what the tag means; epoch times get their date and bignums their number.',
            'undefined and other simple values are {"$simple": …}; NaN and infinities {"$float": …}.',
        ],
    },
    'protobuf-decode': {
        intro: 'Read Protobuf bytes without the .proto: fields by number, as the bytes say.',
        steps: [
            {
                title: 'Paste the bytes',
                body: 'Paste a message as hex or base64 on the left, or drop a file up to 1 MB.',
            },
            {
                title: 'Read the fields',
                body: 'Each field is keyed by its number. A field that appears more than once becomes a list. Bytes shows each field’s wire type and lights up its bytes.',
            },
        ],
        settings: [
            {
                name: 'Read as',
                about: 'Auto, Hex or Base64: how the pasted bytes are written. Auto reads hex when the text can be hex, otherwise base64.',
            },
        ],
        tips: [
            'Length-delimited fields are guesses: readable text becomes a string, bytes that parse as a message become a nested object, anything else is {"$bytes": "hex"}.',
            'fixed32 and fixed64 fields are shown both ways, as a whole number and as a float, since only the .proto says which.',
            'Varints are shown as written; Bytes also gives the sint (zigzag) reading.',
        ],
    },
    'msgpack-encode': {
        intro: 'Write JSON as MessagePack bytes.',
        steps: [
            {
                title: 'Write the JSON',
                body: 'Type or paste JSON on the left, or drop a .json file.',
            },
            {
                title: 'Take the bytes',
                body: 'Hex and Base64 show the bytes as text; Bytes shows which bytes hold which value. Copy takes the text shown; Download gives the .msgpack file, or the hex or base64 as text.',
            },
        ],
        settings: [],
        tips: [
            'Whole numbers take the smallest form that holds them; other numbers are 32-bit floats when that keeps them exact, else 64-bit.',
            '{"$bytes": "hex"} writes binary, {"$ext": n, "$bytes": "hex"} an extension, {"$int": "digits"} an integer past 2^53.',
        ],
    },
    'cbor-encode': {
        intro: 'Write JSON as CBOR bytes.',
        steps: [
            {
                title: 'Write the JSON',
                body: 'Type or paste JSON on the left, or drop a .json file.',
            },
            {
                title: 'Take the bytes',
                body: 'Hex and Base64 show the bytes as text; Bytes shows which bytes hold which value. Copy takes the text shown; Download gives the .cbor file, or the hex or base64 as text.',
            },
        ],
        settings: [],
        tips: [
            'Whole numbers take the smallest form that holds them; other numbers are 32-bit floats when that keeps them exact, else 64-bit.',
            '{"$bytes": "hex"} writes a byte string, {"$tag": n, "value": …} a tag, {"$simple": "undefined"} undefined, {"$int": "digits"} any integer (past 64 bits as a bignum).',
        ],
    },
    'docker-to-compose': {
        intro: 'Paste docker run commands; each becomes a service in a compose.yaml.',
        steps: [
            {
                title: 'Paste the commands',
                body: 'Paste one or more docker run commands on the left. Backslash line breaks, quotes, sudo and docker container run are fine; other lines are skipped.',
            },
            {
                title: 'Read compose.yaml',
                body: 'Each command becomes a service named after --name, or the image. Named volumes and networks are added at the end; networks are marked external, as docker run expects them to exist.',
            },
            {
                title: 'Check what didn’t carry over',
                body: 'A flag Compose has no key for (--rm, --gpus…) is listed under Not carried over.',
            },
        ],
        settings: [],
        tips: [
            'Supported: ports, volumes and --mount, environment and env files, name, restart, network, workdir, user, entrypoint, labels, healthcheck, capabilities, limits and more.',
            'An -e with no value (-e TOKEN) becomes TOKEN: null, which takes the value from your shell when Compose starts.',
        ],
    },
    'compose-to-docker': {
        intro: 'Paste a compose file; each service becomes a docker run command.',
        steps: [
            {
                title: 'Paste the compose file',
                body: 'Paste a compose.yaml (or docker-compose.yml) on the left, or drop the file.',
            },
            {
                title: 'Read the commands',
                body: 'One docker run per service, a flag per line. Networks the file creates come first, as docker network create.',
            },
            {
                title: 'Check what didn’t carry over',
                body: 'Keys docker run has no flag for (depends_on, build, deploy, profiles…) are listed under Not carried over, with what to do instead.',
            },
        ],
        settings: [],
        tips: [
            'A service with build and no image gets a placeholder image name: build it with docker build -t and use that tag.',
            'docker run joins one network; extra networks are listed, to connect with docker network connect.',
        ],
    },
    'headers-security': {
        intro: 'Type a site’s address to grade its security headers, with the line to add for each one missing.',
        steps: [
            {
                title: 'Type the address',
                body: 'Type a page’s address in Address (https:// is added when you leave it out) and press Check or Enter. This server fetches the page and reads only its response headers.',
            },
            {
                title: 'Read the grade',
                body: 'The grade runs from A to F. Each tile is one check: HSTS, CSP, framing, content types, referrer, permissions and the cross-origin headers. Hover a tile for why it matters.',
            },
            {
                title: 'Fix what fails',
                body: 'Under the tiles, Add these headers holds the line for each failing check, ready to copy into your server’s config.',
            },
        ],
        settings: [{ name: 'Address', about: 'The page to check, like https://example.com.' }],
        tips: [
            'Only public addresses can be checked; local and private networks are refused.',
            'Redirects are followed, and the page says where the address led. The headers checked are the last page’s.',
            'A CSP that is set but weak (scripts from anywhere, unsafe-inline without a nonce) counts as weak; open CSP builder to see why.',
        ],
    },
    'csp-build': {
        intro: 'Build a Content-Security-Policy directive by directive, or paste one to check it.',
        steps: [
            {
                title: 'Start or paste',
                body: 'Paste a policy into Policy, at the top of Directives, or build one from the rows under it. The box and the rows stay in step.',
            },
            {
                title: 'Add sources',
                body: "Each directive has suggestions (+ 'self', + https: and the like) and a box to type any source; press Enter to add it. × removes a source; removing the last one removes the directive.",
            },
            {
                title: 'Read the checks',
                body: 'Policy grades the policy and lists what is risky, like scripts from anywhere or unsafe-inline without a nonce, with the lines that fix it.',
            },
            {
                title: 'Use it',
                body: 'Use it gives the policy as an HTTP header, an HTML <meta> tag, and nginx and Apache lines, each with Copy.',
            },
        ],
        settings: [
            {
                name: 'Policy',
                about: 'The whole policy as text: type or paste one to check or edit it.',
            },
            {
                name: 'Directive rows',
                about: 'default-src, script-src, style-src and the rest, each with what it controls, its sources and suggestions.',
            },
            {
                name: 'upgrade-insecure-requests',
                about: 'A checkbox: browsers load http:// parts of the page over https://.',
            },
        ],
        tips: [
            'Keywords such as self, none and unsafe-inline need single quotes around them; unquoted, a browser reads them as host names.',
            'The <meta> tag can’t carry frame-ancestors, report-uri or sandbox; send the header for those.',
            'Directives the builder doesn’t list are kept, and shown after the rest.',
        ],
    },
    'semver-sort': {
        intro: 'Sort versions the way semver does, and find the highest one a range takes.',
        steps: [
            {
                title: 'Paste versions',
                body: 'Paste them on the left, one per line or separated by commas, or drop a .txt file. Lines that aren’t versions are listed at the end.',
            },
            {
                title: 'Read the order',
                body: '1.10.0 comes after 1.9.0, and a pre-release comes before its release. Pick Newest first or Oldest first in the result’s header.',
            },
            {
                title: 'Match a range',
                body: 'Type a range above the list. The versions outside it are dimmed, and the highest one in it, which is what npm would install, is marked.',
            },
        ],
        settings: [
            { name: 'Order', about: 'Newest first or Oldest first.' },
            { name: 'Range', about: 'Optional: an npm range like ^1.2.0 or >=2 <3.' },
        ],
        tips: ['Copy and Download give the sorted list, one version per line.'],
    },
};
