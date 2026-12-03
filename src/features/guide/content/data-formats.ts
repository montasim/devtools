import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

/** JSON, YAML and XML: one shared workspace (input | result), and Compare for two versions. */
export const tools: Partial<Record<ToolId, Guide>> = {
    json: {
        intro: 'Format, check, explore and convert JSON: paste it once, then switch between tasks.',
        steps: [
            {
                title: 'Paste your JSON',
                body: 'Paste or type it on the left, or use Import for a file or a URL. You can also drop a file onto the editor.',
            },
            {
                title: 'Pick a task',
                body: 'Format, Minify, Validate, Schema, Tree view, Inspect, or a conversion to TypeScript, YAML, CSV, XML, TOON or an escaped string. Your input stays when you switch.',
            },
            {
                title: 'Fix errors in place',
                body: 'If the JSON has a mistake, the result names the line and says what to change. Show me line takes you to it.',
            },
            {
                title: 'Read the result',
                body: 'The result updates as you type. Copy and Download sit in its header; Download offers every format the result has.',
            },
            {
                title: 'Compare two versions',
                body: 'Switch to Compare in the task bar, or use Compare in the input header, to see what changed between an original and a newer version.',
            },
        ],
        settings: [
            { name: 'Indent (Format)', about: '2 or 4 spaces, or Tab.' },
            { name: 'Sort keys (Format)', about: 'Sorts the keys of every object alphabetically.' },
            {
                name: 'Create from data · Check against schema (Schema)',
                about: 'Create writes a JSON Schema (draft-07) from your data. Check lets you paste a schema and lists every rule your data breaks.',
            },
            {
                name: 'Type name (TypeScript)',
                about: 'The name of the top-level interface and of the downloaded file. Left empty, it is Root.',
            },
            {
                name: 'Expand · Collapse (Tree view)',
                about: 'Opens or closes every branch at once.',
            },
            {
                name: 'Ignore key order · Ignore case (Compare)',
                about: 'Keys in a different order, or values that differ only in capitals, don’t count as differences.',
            },
            {
                name: 'List · Side by side (Compare)',
                about: 'List shows each difference with its path; Side by side shows both versions with the lines that differ tinted.',
            },
            {
                name: 'Wrap lines',
                about: 'Wraps long lines in a code result instead of scrolling sideways.',
            },
        ],
        tips: [
            'Input must be strict JSON: double quotes, no comments, no trailing commas. The error tells you which one it is.',
            'CSV needs a list. Each item becomes a row, and nested fields become columns like customer.name.',
            'Files you drop onto the editor can be up to 5 MB.',
        ],
    },
    yaml: {
        intro: 'Tidy, check, explore and compare YAML, and convert it to and from JSON.',
        steps: [
            {
                title: 'Paste your YAML',
                body: 'Paste or type it on the left, or use Import for a file or a URL. From JSON takes JSON instead.',
            },
            {
                title: 'Pick a task',
                body: 'Format re-indents it and keeps your comments. Validate checks the syntax, Tree view lets you browse the keys, To JSON and From JSON convert.',
            },
            {
                title: 'Fix errors in place',
                body: 'A mistake is shown with its line and a plain hint, such as a tab used for indenting or a key that appears twice.',
            },
            {
                title: 'Compare two versions',
                body: 'Switch to Compare in the task bar and paste the original and the changed version. Differences are listed by key path.',
            },
        ],
        settings: [
            {
                name: 'Indent (Format, From JSON)',
                about: '2 or 4 spaces. YAML indents with spaces only, so there is no Tab.',
            },
            { name: 'Indent (To JSON)', about: '2 or 4 spaces, or Tab.' },
            {
                name: 'Expand · Collapse (Tree view)',
                about: 'Opens or closes every branch at once.',
            },
            {
                name: 'Ignore key order (Compare)',
                about: 'On, the same keys in a different order are not a difference. Off, they show as Reordered.',
            },
            {
                name: 'Ignore case (Compare)',
                about: 'Values that differ only in capitals, like “Ada” and “ada”, count as the same.',
            },
            {
                name: 'List · Side by side (Compare)',
                about: 'List shows each difference with its path; Side by side shows both documents with the lines that differ tinted.',
            },
            {
                name: 'Wrap lines (Compare, Side by side)',
                about: 'Wraps long lines and hides the line numbers.',
            },
        ],
        tips: [
            'One document at a time: text with several documents separated by --- is reported as an error.',
            'To JSON drops comments, since JSON has none.',
        ],
    },
    xml: {
        intro: 'Format, minify, check, explore and compare XML, and turn it into JSON.',
        steps: [
            {
                title: 'Paste your XML',
                body: 'Paste or type it on the left, or use Import for a file or a URL.',
            },
            {
                title: 'Pick a task',
                body: 'Format indents one element per line, Minify removes the spaces between tags, Validate checks it, Tree view lets you browse elements and attributes, To JSON converts it.',
            },
            {
                title: 'Fix errors in place',
                body: 'A mistake such as a tag that is never closed is shown with its line, column and a plain hint.',
            },
            {
                title: 'Compare two versions',
                body: 'Switch to Compare in the task bar and paste the original and the changed version. Differences are listed by element path.',
            },
        ],
        settings: [
            { name: 'Indent (Format, To JSON)', about: '2 or 4 spaces, or Tab.' },
            {
                name: 'Expand · Collapse (Tree view)',
                about: 'Opens or closes every branch at once.',
            },
            {
                name: 'Ignore element order (Compare)',
                about: 'On, <a/><b/> and <b/><a/> count as the same. Off, a different order shows as Reordered.',
            },
            {
                name: 'Ignore case (Compare)',
                about: 'Text and attribute values that differ only in capitals count as the same.',
            },
            {
                name: 'List · Side by side (Compare)',
                about: 'List shows each difference with its path; Side by side shows both documents, formatted, with the lines that differ tinted.',
            },
            {
                name: 'Wrap lines (Compare, Side by side)',
                about: 'Wraps long lines and hides the line numbers.',
            },
        ],
        tips: [
            'To JSON puts attributes under "@attributes" and text under "#text"; repeated elements become a list.',
            'Validate checks that the XML is well-formed with one root element. It does not check it against a DTD or XSD.',
            'Minify keeps text and comments; only the spaces between tags go.',
        ],
    },
};

/** The API tab of a tool: the same page for every tool, its own endpoints. */
function apiGuide({
    page,
    tool,
    tasks,
    validate,
}: {
    page: string;
    tool: ToolId;
    tasks: string;
    validate: string;
}): Guide {
    return {
        intro: `Everything the ${page} page does, from your own code: one REST endpoint per task, with the same settings.`,
        steps: [
            {
                target: 'japi-task',
                title: 'Pick a task',
                body: `Task switches between the endpoints: ${tasks}. Copy copies its address.`,
            },
            {
                target: 'japi-example',
                title: 'Copy the call',
                body: 'The call for cURL or JavaScript, ready to paste into your own code. It reads your key from DEVTOOLS_API_KEY, so set that in your environment first.',
            },
            {
                target: 'japi-tabs',
                title: 'Read and edit the request',
                body: 'Body is the request you will send, ready to edit. Parameters lists every field with its type and default, and Schema gives the same as JSON Schema.',
            },
            {
                target: 'japi-try',
                title: 'Send it with your key',
                body: 'Paste your API key and press Send (or Ctrl+Enter in the body). The key is used for this request only: it is not saved, shared or kept after you leave.',
            },
            {
                target: 'japi-response',
                title: 'Read the response',
                body: 'Response is the full reply, Output is the result itself in its own format, Raw is what ?raw returns, and Schema describes the reply. The status, time and calls left sit beside the tabs.',
            },
        ],
        settings: [
            {
                name: 'Task',
                about: `Which endpoint both cards are for. Each lives at /api/v1/tools/${tool}/<task>.`,
            },
            {
                name: 'Body · Parameters · Schema',
                about: 'The request: the body to send, its fields with types and defaults, and its JSON Schema.',
            },
            {
                name: 'cURL · JavaScript',
                about: 'The language of the example call above the tabs. It reads your key from DEVTOOLS_API_KEY.',
            },
            {
                name: 'Reset (Body)',
                about: 'Puts the example body back.',
            },
            {
                name: 'API key',
                about: 'Your dtk_… key, sent as Authorization: Bearer. Get one, or revoke one, on the API keys page.',
            },
            {
                name: 'Response · Output · Raw · Schema',
                about: 'The reply as JSON, the result on its own, the ?raw output (Compare also offers Diff, Patch and Markdown), and the reply’s JSON Schema.',
            },
            {
                name: 'Download',
                about: 'Saves the response, the output in its own format, the raw output, the schema, or the whole call (never your key).',
            },
        ],
        tips: [
            'Add ?raw=1 to get the output itself instead of JSON. Raw asks the API a second time, which counts as a call.',
            validate,
            'Each key can make 300 calls a minute. Nothing you send is stored.',
            'The OpenAPI spec at /api/v1/openapi.json imports into Postman, Insomnia or a code generator.',
        ],
    };
}

export const tasks: Partial<Record<TaskId, Guide>> = {
    'json-api': apiGuide({
        page: 'JSON',
        tool: 'json',
        tasks: 'Format, Minify, Validate, Compare, Schema, Tree view, Inspect, TypeScript, YAML, CSV, XML, TOON and the string tasks',
        validate:
            'Validate answers bad JSON with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
    }),
    'xml-api': apiGuide({
        page: 'XML',
        tool: 'xml',
        tasks: 'Format, Minify, Validate, Tree view, To JSON and Compare',
        validate:
            'Validate answers broken XML with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
    }),
    'yaml-api': apiGuide({
        page: 'YAML',
        tool: 'yaml',
        tasks: 'Format, Validate, Tree view, To JSON, From JSON and Compare',
        validate:
            'Validate answers broken YAML with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
    }),
    'csv-api': apiGuide({
        page: 'CSV',
        tool: 'csv',
        tasks: 'Table view, Format, Validate, To JSON, From JSON and Compare',
        validate:
            'The delimiter is found by itself; set options.delimiter when a file is read wrongly. Validate answers unreadable CSV with 200 and valid: false.',
    }),
    'sql-api': apiGuide({
        page: 'SQL',
        tool: 'sql',
        tasks: 'Format, Minify, Escape, Unescape and Compare',
        validate:
            'Set options.dialect to your database (PostgreSQL, MySQL, SQL Server…) so its own syntax is read right. SQL that can’t be read is answered with 422 and where the mistake is.',
    }),
    'md-api': apiGuide({
        page: 'Markdown',
        tool: 'markdown',
        tasks: 'Preview, To HTML and Compare',
        validate:
            'Preview gives the same HTML as To HTML, plus words, characters, lines, headings and reading time.',
    }),
    'sample-api': apiGuide({
        page: 'Sample data',
        tool: 'sample',
        tasks: 'Generate and Library',
        validate:
            'There is no input: the body only has options. The same seed always gives the same records.',
    }),
    'b64-api': apiGuide({
        page: 'Base64',
        tool: 'base64',
        tasks: 'Encode, Decode and To file',
        validate:
            'Decode answers Base64 of a file (not text) with 422: use To file. To file with ?raw=1 sends the file itself.',
    }),
    'url-api': apiGuide({
        page: 'URL',
        tool: 'url-encode',
        tasks: 'Encode and Decode',
        validate:
            'options.mode "component" encodes one value (also / ? & =); "uri" keeps a whole address working. A broken %-code is answered with 422.',
    }),
    'entity-api': apiGuide({
        page: 'HTML entities',
        tool: 'html-entity',
        tasks: 'Encode and Decode',
        validate:
            'options.mode picks named (&copy;), decimal (&#169;) or hexadecimal (&#xA9;) entities. Decode reads all three.',
    }),
    'uni-api': apiGuide({
        page: 'Unicode',
        tool: 'unicode',
        tasks: 'Lookup and Inspect text',
        validate:
            'Lookup without input lists the common characters; options.category narrows them. Find by name, by the character or by code (U+2192).',
    }),
    'emoji-api': apiGuide({
        page: 'Emoji',
        tool: 'emoji',
        tasks: 'Browse',
        validate:
            'Browse without input lists every emoji. options.skinTone applies to the emoji that have one.',
    }),
    'fancy-api': apiGuide({
        page: 'Fancy text',
        tool: 'fancy-text',
        tasks: 'Generate, Decode and Characters',
        validate:
            'Decode gives the plain text back, with the style it found and how sure it is (confidence, 0 to 1).',
    }),
    'leet-api': apiGuide({
        page: 'Leet text',
        tool: 'leet-text',
        tasks: 'Encode, Decode and Characters',
        validate:
            'Decode gives the plain text back, with the style it found and how sure it is (confidence, 0 to 1).',
    }),
    'art-api': apiGuide({
        page: 'Text art',
        tool: 'text-art',
        tasks: 'Generate, Decode and Styles',
        validate:
            'Decode gives the plain text back, with the style it found and how sure it is (confidence, 0 to 1).',
    }),
    'hash-api': apiGuide({
        page: 'Hash',
        tool: 'hash',
        tasks: 'Generate and HMAC',
        validate:
            'Hashes are of the text as UTF-8, in lowercase hex. HMAC takes its secret in options.key; the call reference you save or share never holds it.',
    }),
    'password-api': apiGuide({
        page: 'Password',
        tool: 'password',
        tasks: 'Generate, Strength, Leaked, Hash, Verify and Common passwords',
        validate:
            'These calls send passwords to the server: they are used for the call and not kept. Generated passwords are left out of what you save or share. Common passwords comes in pages: limit (up to 1,000) and offset; next is the offset of the following page, null on the last.',
    }),
    'phrase-api': apiGuide({
        page: 'Passphrase',
        tool: 'passphrase',
        tasks: 'Generate and Word list',
        validate:
            'Generated passphrases are made on the server for the call and not kept, and are left out of what you save or share. Word list comes in pages: limit (up to 1,000) and offset; next is the offset of the following page, null on the last.',
    }),
    'rsa-api': apiGuide({
        page: 'RSA keys',
        tool: 'rsa-key',
        tasks: 'Generate',
        validate:
            'The key pair is made on the server for the call and not kept. Store the private key safely: it is left out of what you save or share.',
    }),
    'cert-api': apiGuide({
        page: 'Certificate decoder',
        tool: 'cert-decoder',
        tasks: 'Decode',
        validate:
            'Send one PEM certificate (-----BEGIN CERTIFICATE-----). status says whether it is valid now: Valid, Expired or Not yet valid.',
    }),
    'ids-api': apiGuide({
        page: 'UUID & IDs',
        tool: 'ids',
        tasks: 'UUID, ULID, Nano ID and Check',
        validate:
            'New IDs come from a secure random source. Check answers an invalid ID with 200 and valid: false.',
    }),
    'qr-api': apiGuide({
        page: 'QR code',
        tool: 'qr-code',
        tasks: 'Create',
        validate:
            'format \"svg\" sends the SVG text, \"png\" a data: URL. Add ?raw=1 to get the image file itself.',
    }),
    'branch-api': apiGuide({
        page: 'Git branch name',
        tool: 'git-branch',
        tasks: 'Name',
        validate:
            'The title becomes lowercase words joined by dashes (at most 50 characters); the ticket ID is kept as written.',
    }),
    'cron-api': apiGuide({
        page: 'Cron builder',
        tool: 'cron',
        tasks: 'Explain, Build and Presets',
        validate:
            'Next runs are listed in UTC. An expression that isn’t valid is answered with 422, saying which field is wrong.',
    }),
    'short-api': apiGuide({
        page: 'URL shortener',
        tool: 'url-shortener',
        tasks: 'Shorten, Stats and Revoke',
        validate:
            'Only http and https addresses can be shortened, 30 links per 10 minutes. The ownerToken in the reply is the only way to revoke a link, and is left out of what you save or share.',
    }),
    'share-api': apiGuide({
        page: 'Share',
        tool: 'share',
        tasks: 'Create, Stats and Revoke',
        validate:
            'A password protects the link; it is stored only as a hash. The ownerToken in the reply is the only way to revoke the link, and is left out of what you save or share.',
    }),
    'css-api': apiGuide({
        page: 'CSS',
        tool: 'css',
        tasks: 'Format, Minify and Compare',
        validate:
            'Broken CSS (a rule that never closes) is answered with 422. Compare takes a and b; ignoreSpace leaves out indentation and blank lines.',
    }),
    'html-api': apiGuide({
        page: 'HTML',
        tool: 'html',
        tasks: 'Format, Minify, Validate and Compare',
        validate:
            'Validate always answers 200: valid is false when a tag never closes or closes nothing; warnings (missing alt, lang, title) don’t count.',
    }),
    'text-api': apiGuide({
        page: 'Text tools',
        tool: 'text',
        tasks: 'Change case, Clean up and Compare',
        validate:
            'case and steps take the names in the list (snake, kebab… trim-lines, sort…); steps always run in their listed order.',
    }),
    'request-api': apiGuide({
        page: 'API builder',
        tool: 'api-builder',
        tasks: 'Request',
        validate:
            'Bodies over 1 MB come back cut (truncated: true). Only public addresses can be reached. A json bodyType body that doesn’t parse is answered with 422.',
    }),
    'curl-api': apiGuide({
        page: 'cURL converter',
        tool: 'curl',
        tasks: 'Convert and Run',
        validate:
            'Convert writes fetch, axios, Python, Go, HTTPie or PowerShell. Run can’t send form uploads (-F), so use -d.',
    }),
    'webhook-api': apiGuide({
        page: 'Webhook inbox',
        tool: 'webhook',
        tasks: 'New inbox, Requests and Clear',
        validate:
            'New gives an id and an address that records any request sent to it, kept 24 hours, the last 100. Anyone with the address can read them.',
    }),
    'cors-api': apiGuide({
        page: 'CORS checker',
        tool: 'cors',
        tasks: 'Check',
        validate:
            'origin is the site asking, like https://app.example.com. headers is a comma-separated list of what the page would send.',
    }),
    'dns-api': apiGuide({
        page: 'DNS lookup',
        tool: 'dns',
        tasks: 'Lookup',
        validate:
            'A pasted URL works. type all asks for the common types, or PTR for an IP address.',
    }),
    'ip-api': apiGuide({
        page: 'IP tools',
        tool: 'ip',
        tasks: 'Analyze and CIDR',
        validate:
            'Counts come back as text, because an IPv6 subnet holds more than a JSON number can. An address or subnet that can’t be read is answered with 422.',
    }),
    'headers-api': apiGuide({
        page: 'HTTP headers',
        tool: 'http-headers',
        tasks: 'Parse',
        validate:
            'The first line may be a request or status line. Only responses get security findings, each with the header to add.',
    }),
    'ua-api': apiGuide({
        page: 'User agent',
        tool: 'user-agent',
        tasks: 'Analyze and Samples',
        validate:
            'macOS and Windows versions are frozen in user agents (osNote says so). Samples takes a search and a group.',
    }),
    'rss-api': apiGuide({
        page: 'RSS',
        tool: 'rss',
        tasks: 'Analyze and From URL',
        validate:
            'RSS 2.0, RSS 1.0 and Atom are read; items come newest first. From URL fetches from this server, public addresses only.',
    }),
    'regex-api': apiGuide({
        page: 'Regex tester',
        tool: 'regex',
        tasks: 'Test and Escape',
        validate:
            'pattern is a JavaScript pattern without slashes. One that doesn’t compile, or runs longer than 1 s on your text, is answered with 422.',
    }),
    'timestamp-api': apiGuide({
        page: 'Timestamp',
        tool: 'timestamp',
        tasks: 'Convert and Now',
        validate:
            'A number under 1,000,000,000,000 is read as Unix seconds, a bigger one as milliseconds; anything else as a date. zone must be an IANA name such as Europe/London.',
    }),
    'tz-api': apiGuide({
        page: 'Timezones',
        tool: 'timezones',
        tasks: 'World clock and By country',
        validate:
            'Zones are IANA names (Asia/Tokyo). Leave at out for now, or send a Unix time or a date to see that moment.',
    }),
    'units-api': apiGuide({
        page: 'Units',
        tool: 'units',
        tasks: 'Data size, Time unit and Timezone',
        validate:
            'Each unit comes back with its id, symbol and name, the amount as a number, and as the page writes it. Months count as 30 days and years as 365.',
    }),
    'css-unit-api': apiGuide({
        page: 'CSS units',
        tool: 'css-units',
        tasks: 'Convert',
        validate:
            'rem, em and % follow rootFontSize; vw, vh, vmin and vmax follow the viewport size you send (1920 × 1080 unless you change it).',
    }),
    'base-api': apiGuide({
        page: 'Number base',
        tool: 'number-base',
        tasks: 'Convert',
        validate:
            'A 0x, 0b or 0o prefix picks the base, except 0b when readAs is hex. A number with digits its base can’t have is answered with 422.',
    }),
    'color-api': apiGuide({
        page: 'Color',
        tool: 'color',
        tasks: 'Convert and Palette',
        validate:
            'Any CSS color works: #rgb, #rrggbb, #rrggbbaa, rgb(), hsl() or oklch(). A color that can’t be read is answered with 422.',
    }),
    'status-api': apiGuide({
        page: 'HTTP status codes',
        tool: 'http-status',
        tasks: 'Search',
        validate:
            'Digits find codes starting with them (4, 40, 404); words search phrases and meanings. With no input, every code is listed.',
    }),
    'mime-api': apiGuide({
        page: 'MIME types',
        tool: 'mime-types',
        tasks: 'Search',
        validate:
            'An extension (.webp or webp) finds its types; anything else searches the type names. With no input, every type is listed.',
    }),
    'ctype-api': apiGuide({
        page: 'Content types',
        tool: 'content-types',
        tasks: 'Search',
        validate:
            'Searches types, uses and extensions, common ones first; commonOnly keeps just those. With no input, every type is listed.',
    }),
    'ascii-api': apiGuide({
        page: 'ASCII table',
        tool: 'ascii-table',
        tasks: 'Search',
        validate:
            'A number (65), hex (0x41) or the character itself (A, case kept) finds that one; words search names. With no input, all 256 are listed.',
    }),
    'temp-email-api': apiGuide({
        page: 'Temp email checker',
        tool: 'temp-email',
        tasks: 'Check',
        validate:
            'Up to 1,000 addresses or domains per call; a subdomain counts as its parent (matched names the listed domain). Nothing you send is stored.',
    }),
    'free-email-api': apiGuide({
        page: 'Free email checker',
        tool: 'free-email',
        tasks: 'Check',
        validate:
            'Up to 1,000 addresses or domains per call; a subdomain counts as its parent (matched names the listed domain). Nothing you send is stored.',
    }),
    'spam-api': apiGuide({
        page: 'Spam words',
        tool: 'spam-words',
        tasks: 'Check and Words',
        validate:
            'Check gives each trigger with its category and count, every place it appears (start and end), and the risk: none, low, medium or high. Words sends the whole list by default; limit and offset page it, and next is the offset of the following page.',
    }),
    compare: {
        intro: 'See what changed between two versions of the same JSON: what was added, removed or changed, and where.',
        steps: [
            {
                target: 'cmp-inputs',
                pane: 'input',
                title: 'The two versions',
                body: 'Paste the older version as Original (A) and the newer one as Changed (B). Import loads either from a file or a URL.',
            },
            {
                target: 'cmp-swap',
                pane: 'input',
                title: 'Swap or go full screen',
                body: 'Swap exchanges A and B (Alt+S). Full screen gives both editors the whole window; Esc brings them back.',
            },
            {
                target: 'cmp-view',
                pane: 'output',
                title: 'List or side by side',
                body: 'List shows one row per difference with its path. Side by side shows both versions, formatted, with the lines that differ tinted.',
            },
            {
                target: 'cmp-result',
                pane: 'output',
                title: 'Read the differences',
                body: 'The chips in the header count each kind; click one to show only that kind. Click a row to jump to its line in both editors.',
            },
        ],
        settings: [
            {
                name: 'Ignore key order',
                about: 'On, the same keys in a different order are not a difference. Off, they show as Reordered.',
            },
            {
                name: 'Ignore case',
                about: 'Values that differ only in capitals, like “Ada” and “ada”, count as the same.',
            },
            {
                name: 'List · Side by side',
                about: 'List: each difference as Added, Removed, Changed or Reordered with its path. Side by side: both versions as formatted JSON.',
            },
            {
                name: 'Wrap lines (Side by side)',
                about: 'Wraps long lines and hides the line numbers.',
            },
        ],
        tips: [
            'Lists are compared item by item, so one item inserted near the top makes every later item show as changed.',
            'Copy gives the differences as text. Download also offers a unified diff and a JSON Patch.',
        ],
    },
    schema: {
        intro: 'Write a JSON Schema from your data, or check your data against a schema you already have.',
        steps: [
            {
                target: 'schema-input',
                pane: 'input',
                title: 'Your data',
                body: 'Paste the JSON you want to describe or check, or use Import for a file or a URL.',
            },
            {
                target: 'schema-mode',
                pane: 'output',
                title: 'Create or check',
                body: 'Create from data writes a schema for your JSON. Check against schema compares your JSON with a schema you paste.',
            },
            {
                target: 'schema-paste',
                pane: 'output',
                title: 'Paste the schema',
                body: 'In Check against schema, paste your JSON Schema here. The result updates as you type.',
            },
            {
                target: 'schema-result',
                pane: 'output',
                title: 'Read the result',
                body: 'Create shows the schema, ready to copy. Check lists each rule your data breaks with the path where it happens, or says that every rule passes.',
            },
        ],
        settings: [
            {
                name: 'Create from data',
                about: 'A draft-07 schema: every key is marked required, numbers are integer or number, and a list is typed from its first item.',
            },
            {
                name: 'Check against schema',
                about: 'Lists every problem with its path, like a missing required field, a wrong type or an unexpected field.',
            },
        ],
        tips: [
            'The check reads type, enum, required, properties, additionalProperties: false, items, minLength, pattern, minimum and maximum. Other keywords, such as $ref, oneOf or format, are not checked.',
            'A created schema is a starting point: remove keys from required and widen types where your data can vary.',
        ],
    },
};
