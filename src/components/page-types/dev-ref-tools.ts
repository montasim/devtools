import mimeRows from '@/data/mime-types.json' with { type: 'json' };

const MIME_ROWS = mimeRows as [string, string, string][];

console.assert(
    MIME_ROWS.length > 286 &&
        MIME_ROWS.some(
            ([extensions, type]) => extensions.includes('.webp') && type === 'image/webp',
        ) &&
        MIME_ROWS.some(
            ([extensions, type]) => extensions.includes('.json') && type === 'application/json',
        ),
    'MIME reference includes the full extension and type index',
);

export type DevRefTool = {
    rows: [string, string, string][];
    total: number;
    noun: string;
    selected: number;
    detail: { facts: [string, string][]; text: string; example?: string[] };
    exampleTitle?: string;
};

export const DEV_REF_TOOLS: Record<string, DevRefTool> = {
    'regex-patterns': {
        noun: 'patterns',
        total: 42,
        rows: [
            ['@', 'Email address', 'Practical check, not full RFC 5322'],
            ['://', 'URL', 'http and https with optional port and path'],
            ['IPv4', 'IPv4 address', 'Four numbers from 0 to 255'],
            ['UUID', 'UUID', 'Any version, hyphenated'],
            ['#', 'Hex colour', '#rgb, #rrggbb or #rrggbbaa'],
            ['ISO', 'ISO 8601 date', 'YYYY-MM-DD with optional time'],
            ['+', 'Phone (E.164)', 'Plus sign and up to 15 digits'],
        ],
        selected: 0,
        detail: {
            text: 'Matches most real addresses: a local part, an @ and a domain with a dot.',
            facts: [
                ['Flags', 'i'],
                ['Matches', 'ada@example.org'],
                ['Doesn’t match', 'ada@localhost'],
            ],
            example: ['^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$'],
        },
        exampleTitle: 'Pattern',
    },
    'mime-type-lookup': {
        noun: 'types',
        total: MIME_ROWS.length,
        rows: MIME_ROWS,
        selected: 0,
        detail: {
            text: 'Plain JSON text. Browsers show it as text; APIs use it for most request and response bodies.',
            facts: [
                ['Extensions', '.json'],
                ['Charset', 'UTF-8 (always)'],
                ['Compressible', 'Yes'],
                ['Spec', 'RFC 8259'],
            ],
            example: ['Content-Type: application/json'],
        },
        exampleTitle: 'Header',
    },
    'browser-info': {
        noun: 'facts',
        total: 38,
        rows: [
            ['UA', 'Browser', 'Chrome 131 on Windows 11'],
            ['px', 'Screen', '2560 × 1440 · device pixel ratio 1.5'],
            ['vw', 'Window', '1440 × 900'],
            ['lang', 'Languages', 'en-GB, en, bn'],
            ['TZ', 'Time zone', 'Asia/Dhaka · UTC+6'],
            ['js', 'Features', 'WebGPU, WebAssembly, Service workers'],
            ['net', 'Connection', '4g · about 10 Mb/s'],
        ],
        selected: 0,
        detail: {
            text: 'Read from navigator.userAgentData and the User-Agent string on this device.',
            facts: [
                ['Engine', 'Blink'],
                ['Platform', 'Windows'],
                ['Mobile', 'No'],
                ['Cookies', 'Enabled'],
            ],
        },
    },
    'keyboard-inspector': {
        noun: 'key events',
        total: 7,
        rows: [
            ['K', 'keydown · k', 'code KeyK · keyCode 75'],
            ['⌃', 'keydown · Control', 'code ControlLeft · location left'],
            ['K', 'keydown · k', 'Ctrl held · code KeyK'],
            ['K', 'keyup · k', 'code KeyK'],
            ['⌃', 'keyup · Control', 'code ControlLeft'],
            ['↵', 'keydown · Enter', 'code Enter · keyCode 13'],
            ['↵', 'keyup · Enter', 'code Enter'],
        ],
        selected: 0,
        detail: {
            text: 'The last key pressed in this tab. Shortcuts the browser keeps for itself never arrive.',
            facts: [
                ['key', 'k'],
                ['code', 'KeyK'],
                ['keyCode', '75 (legacy)'],
                ['Modifiers', 'Ctrl'],
                ['repeat', 'false'],
            ],
            example: ["event.key === 'k' && event.ctrlKey"],
        },
        exampleTitle: 'Check in code',
    },
    'http-headers-reference': {
        noun: 'headers',
        total: 94,
        rows: [
            ['Req', 'Authorization', 'Credentials for the request'],
            ['Res', 'Cache-Control', 'How long and where to cache'],
            ['Both', 'Content-Type', 'Media type of the body'],
            ['Res', 'Set-Cookie', 'Stores a cookie in the browser'],
            ['Req', 'Origin', 'Where a cross-origin request comes from'],
            ['Res', 'Access-Control-Allow-Origin', 'Which origins may read the reply'],
            ['Res', 'Strict-Transport-Security', 'Always use HTTPS for this host'],
        ],
        selected: 1,
        detail: {
            text: 'Tells caches and browsers whether and for how long the response may be stored.',
            facts: [
                ['Sent in', 'Responses (and requests)'],
                ['Spec', 'RFC 9111 §5.2'],
                ['Common values', 'no-store · max-age=600'],
            ],
            example: ['Cache-Control: public, max-age=600, stale-while-revalidate=60'],
        },
        exampleTitle: 'Example',
    },
    'git-command-reference': {
        noun: 'commands',
        total: 120,
        rows: [
            ['init', 'git init', 'Start a repository in this folder'],
            ['add', 'git add -p', 'Stage changes piece by piece'],
            ['commit', 'git commit --amend', 'Change the last commit'],
            ['switch', 'git switch -c feature', 'Create a branch and move to it'],
            ['rebase', 'git rebase -i HEAD~3', 'Edit the last 3 commits'],
            ['restore', 'git restore --staged file', 'Unstage a file, keep the change'],
            ['log', 'git log --oneline --graph', 'Compact history with branches'],
        ],
        selected: 2,
        detail: {
            text: 'Replaces the last commit with a new one that includes what is staged now. Use it before you push.',
            facts: [
                ['Changes history', 'Yes'],
                ['Safe after push', 'No · needs a force push'],
                ['Undo', 'git reset --soft HEAD@{1}'],
            ],
            example: ['git add forgotten.txt', 'git commit --amend --no-edit'],
        },
        exampleTitle: 'Example',
    },
    'ascii-table': {
        noun: 'characters',
        total: 256,
        rows: [
            ['0', 'NUL', 'Null · 0x00'],
            ['9', 'TAB', 'Horizontal tab · 0x09'],
            ['10', 'LF', 'Line feed · 0x0A'],
            ['13', 'CR', 'Carriage return · 0x0D'],
            ['32', 'Space', 'Space · 0x20'],
            ['48', '0', 'Digit zero · 0x30'],
            ['65', 'A', 'Latin capital A · 0x41'],
            ['127', 'DEL', 'Delete · 0x7F'],
            ['169', '©', 'Copyright sign · 0xA9 (Latin-1)'],
            ['233', 'é', 'Latin small e with acute · 0xE9 (Latin-1)'],
        ],
        selected: 2,
        detail: {
            text: 'Moves to the next line. Unix line endings use LF alone; Windows uses CR LF.',
            facts: [
                ['Decimal', '10'],
                ['Hex', '0x0A'],
                ['Octal', '012'],
                ['Escape', '\\n'],
                ['HTML', '&#10;'],
            ],
        },
    },
    'unicode-lookup': {
        noun: 'characters',
        total: 155063,
        rows: [
            ['é', 'U+00E9', 'Latin small letter e with acute'],
            ['—', 'U+2014', 'Em dash'],
            ['€', 'U+20AC', 'Euro sign'],
            ['→', 'U+2192', 'Rightwards arrow'],
            ['✓', 'U+2713', 'Check mark'],
            ['∞', 'U+221E', 'Infinity'],
            ['😀', 'U+1F600', 'Grinning face'],
            ['½', 'U+00BD', 'Vulgar fraction one half'],
            ['NBSP', 'U+00A0', 'No-break space'],
            ['◌́', 'U+0301', 'Combining acute accent'],
            ['ZWJ', 'U+200D', 'Zero width joiner'],
            ['BEL', 'U+0007', 'Bell (control)'],
            ['PUA', 'U+E000', 'First private use code point'],
        ],
        selected: 1,
        detail: {
            text: 'Category Pd (dash punctuation). Wider than an en dash; used for breaks in a sentence.',
            facts: [
                ['Code point', 'U+2014'],
                ['UTF-8', 'E2 80 94'],
                ['UTF-16', '2014'],
                ['HTML', '&mdash;'],
                ['CSS', '\\2014'],
            ],
        },
    },
    'content-types': {
        noun: 'content types',
        total: 64,
        rows: [
            ['API', 'application/json', 'JSON request and response bodies'],
            ['Form', 'application/x-www-form-urlencoded', 'Plain HTML form posts'],
            ['Form', 'multipart/form-data', 'Forms with file uploads'],
            ['Text', 'text/html; charset=utf-8', 'Web pages'],
            ['Text', 'text/plain; charset=utf-8', 'Plain text'],
            ['Stream', 'text/event-stream', 'Server-sent events'],
            ['File', 'application/octet-stream', 'Unknown binary; download it'],
            ['Image', 'image/webp', 'WebP images'],
            ['Audio', 'audio/mpeg', 'MP3 audio'],
            ['Video', 'video/mp4', 'MP4 video'],
            ['Font', 'font/woff2', 'Web fonts'],
            ['Mail', 'message/rfc822', 'A whole email message'],
            ['Text', 'text/calendar', 'iCalendar events'],
        ],
        selected: 2,
        detail: {
            text: 'Each field is a part with its own headers, separated by a boundary. Needed when a form sends files.',
            facts: [
                ['Used for', 'File uploads'],
                ['Boundary', 'Required parameter'],
                ['Spec', 'RFC 7578'],
            ],
            example: [
                'Content-Type: multipart/form-data; boundary=----x1',
                '------x1',
                'Content-Disposition: form-data; name="file"; filename="a.png"',
            ],
        },
        exampleTitle: 'Request',
    },
    emoji: {
        noun: 'emoji',
        total: 1914,
        rows: [
            ['😀', 'Grinning face', 'U+1F600 · Smileys & Emotion'],
            ['😂', 'Face with tears of joy', 'U+1F602 · Smileys & Emotion'],
            ['👍', 'Thumbs up', 'U+1F44D · People & Body'],
            ['👋', 'Waving hand', 'U+1F44B · People & Body'],
            ['🐶', 'Dog face', 'U+1F436 · Animals & Nature'],
            ['🌵', 'Cactus', 'U+1F335 · Animals & Nature'],
            ['☕', 'Hot beverage', 'U+2615 · Food & Drink'],
            ['🍕', 'Pizza', 'U+1F355 · Food & Drink'],
            ['🌍', 'Globe showing Europe-Africa', 'U+1F30D · Travel & Places'],
            ['🚀', 'Rocket', 'U+1F680 · Travel & Places'],
            ['🎉', 'Party popper', 'U+1F389 · Activities'],
            ['⚽', 'Soccer ball', 'U+26BD · Activities'],
            ['💡', 'Light bulb', 'U+1F4A1 · Objects'],
            ['❤️', 'Red heart', 'U+2764 U+FE0F · Symbols'],
            ['🇯🇵', 'Flag: Japan', 'U+1F1EF U+1F1F5 · Flags'],
        ],
        selected: 0,
        detail: {
            text: 'A smiling face with open mouth and smiling eyes. Shows the same on every platform.',
            facts: [
                ['Code point', 'U+1F600'],
                ['Shortcode', ':grinning:'],
                ['HTML', '&#128512;'],
                ['Since', 'Emoji 1.0'],
            ],
        },
    },
};
