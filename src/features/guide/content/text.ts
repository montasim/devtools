import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import {
    textOperationIds,
    textOperations,
    type TextOperationId,
} from '@/features/json/engine/text-operations';

import type { Guide } from '../guides';

const speedSettings = [
    { name: 'Reading speed', about: 'The words-per-minute rate used to estimate reading time.' },
    { name: 'Speaking speed', about: 'The words-per-minute rate used to estimate speaking time.' },
];
const textSettings: Partial<Record<TextOperationId, Guide['settings']>> = {
    'text-sort-lines': [
        {
            name: 'Sort method',
            about: 'Choose alphabetical, natural (2 before 10), or by line length.',
        },
        { name: 'Descending', about: 'Reverse the selected sort order.' },
    ],
    'text-shuffle-lines': [{ name: 'Shuffle again', about: 'Randomize the lines in a new order.' }],
    'text-repeated-phrases': [
        { name: 'Phrase length', about: 'The number of words in each phrase, from two to six.' },
    ],
    'text-analyze': speedSettings,
    'text-reading-time': speedSettings,
};

export const tools: Partial<Record<ToolId, Guide>> = {
    latex: {
        intro: 'Compile LaTeX to PDF on your device.',
        steps: [
            {
                title: 'Open a document',
                body: 'Type or paste LaTeX, or import a .tex file. As you type a command, Tab accepts the first suggestion.',
            },
            {
                target: 'latex-files',
                title: 'Add supporting files',
                body: 'Use Project files to attach referenced images, bibliographies, and source files. Open Projects to save locally or import and export a ZIP.',
            },
            {
                target: 'latex-engine',
                title: 'Choose a compiler',
                body: 'Once you have source, the Compiler menu appears. Use pdfLaTeX for a traditional LaTeX document or XeLaTeX for Unicode and modern fonts.',
            },
            {
                target: 'latex-compile',
                title: 'Compile PDF',
                body: 'Select Compile PDF, then review the PDF preview beside the editor on wide screens or below it on narrow screens. Download appears after compilation. Open Log to read compiler messages.',
            },
        ],
        settings: [
            { name: 'Compiler', about: 'Choose pdfLaTeX or XeLaTeX.' },
            {
                name: 'Project files',
                about: 'Attach up to 20 MB of supporting files with unique names.',
            },
        ],
        tips: [
            'The first compile downloads TeX Live assets. Document source and supporting files are processed in the browser.',
        ],
    },
    'video-metadata': {
        intro: 'Inspect and clean video metadata without re-encoding.',
        steps: [
            {
                title: 'Open video',
                body: 'Drop a supported video into the workspace or use Import in the Metadata toolbar to choose a file or enter a URL that allows browser access.',
            },
            {
                title: 'Inspect and clean',
                body: 'Inspect metadata, review the removal settings, then select Clean. The result is rescanned.',
            },
            {
                title: 'Download',
                body: 'Download the clean copy. Check any warnings about an incomplete scan.',
            },
        ],
        settings: [
            { name: 'Clear dates', about: 'Remove supported recording dates.' },
            { name: 'Remove metadata tracks', about: 'Remove supported extra metadata tracks.' },
            { name: 'Keep fonts', about: 'Retain supported attached fonts.' },
        ],
        tips: ['Files stay local. Video content bytes are preserved.'],
    },
    mermaid: {
        intro: 'Render Mermaid diagrams and edit supported flowcharts visually.',
        steps: [
            { title: 'Enter Mermaid', body: 'Paste Mermaid source. Preview updates as you type.' },
            {
                title: 'Draw a flowchart',
                body: 'Switch Mode to Draw flowchart to add or remove nodes, change their labels and shapes, or connect two nodes.',
            },
            { title: 'Export', body: 'Copy SVG or download SVG, PNG, or the Mermaid source.' },
        ],
        settings: [
            { name: 'Mode', about: 'Preview renders Mermaid. Draw edits supported flowcharts.' },
            { name: 'Theme', about: 'Set the preview colors.' },
            { name: 'Zoom', about: 'Scale the preview.' },
            { name: 'Direction', about: 'Choose the flowchart orientation.' },
            { name: 'Shape', about: 'Change the selected node shape.' },
        ],
        tips: ['Flowchart subgraphs are edited in source.'],
    },
    'db-diagram': {
        intro: 'Edit a database schema from text or on a canvas.',
        steps: [
            {
                target: 'db-source',
                title: 'Enter your schema',
                body: 'In the editor header, choose Source, then paste DBML or use Import for Mermaid ER or SQL.',
            },
            {
                target: 'db-add-table',
                title: 'Edit the diagram',
                body: 'Add a table or select a table to rename it and edit its columns. Drag handles to connect tables.',
            },
            {
                target: 'db-export',
                title: 'Export',
                body: 'Use the SQL selector in the diagram header to choose a dialect, then use Download to export SQL, DBML, Mermaid, SVG, or JSON.',
            },
        ],
        settings: [
            { name: 'Source', about: 'Choose DBML, Mermaid ER or the SQL dialect.' },
            { name: 'SQL dialect', about: 'Choose the dialect used when exporting SQL.' },
            {
                name: 'Column',
                about: 'Choose the field to edit. Drag between column handles to add relationships.',
            },
            { name: 'Primary key, Not null, Unique', about: 'Set flags on the selected column.' },
        ],
        tips: [],
    },
    asn1: {
        intro: 'Inspect definite-length ASN.1 DER or BER.',
        steps: [
            {
                title: 'Enter data',
                body: 'Paste encoded data or select Import to open binary DER from your computer or a URL.',
            },
            {
                title: 'Explore the tree',
                body: 'Inspect, then expand a row to see the bytes and child elements.',
            },
        ],
        settings: [
            {
                name: 'Format',
                about: 'Choose Hex, PEM or Base64 for pasted input. A local file is read as binary.',
            },
        ],
        tips: [
            'Decoded fields can contain private material. Save and Share are disabled for this tool.',
        ],
    },
    checksum: {
        intro: 'Calculate a CRC or work with Luhn check digits.',
        steps: [
            {
                title: 'Choose a task',
                body: 'Use CRC checksum for bytes or Luhn check digit for digit strings.',
            },
            {
                target: 'checksum-options',
                title: 'Choose the settings',
                body: 'Use the dropdowns in the editor header to choose a CRC preset and encoding, or set the Luhn mode.',
            },
            {
                target: 'conversion-run',
                title: 'Calculate',
                body: 'Enter the input and choose Calculate.',
            },
        ],
        settings: [
            { name: 'Preset', about: 'Select one of six CRC variants.' },
            {
                name: 'Encoding',
                about: 'Treat pasted input as UTF-8 or hex. Import reads the original file bytes from your computer or a URL.',
            },
            { name: 'Mode', about: 'Generate a check digit or validate a complete digit string.' },
        ],
        tips: [],
    },
    stopwatch: {
        intro: 'Track elapsed time and record lap splits, or count down from a preset or custom duration.',
        steps: [
            {
                title: 'Stopwatch',
                body: 'Select Stopwatch, then Start. Use Lap to record a split.',
            },
            {
                title: 'Timer',
                body: 'Select Timer and choose a preset, or select Custom and enter Minutes and Seconds. Select Start. The timer displays Time’s up! and plays an alert at zero.',
            },
            {
                title: 'Pause or reset',
                body: 'Pause freezes the clock and Resume continues. Reset clears stopwatch laps or restores the timer to its selected duration so you can change it.',
            },
            { title: 'Export', body: 'Copy recorded laps or download the CSV.' },
        ],
        settings: [],
        tips: ['Use 25 min for a Pomodoro focus session and 5 min for a short break.'],
    },
    text: {
        intro: 'Transform, count, extract, clean and compare text.',
        steps: [
            {
                title: 'Pick the job',
                body: 'Choose a common task in the toolbar or open More for counters, extractors, line operations and individual case formats.',
            },
            {
                title: 'Paste your text',
                body: 'Paste or type it in the input. For Diff, paste one text in each input.',
            },
            {
                title: 'Choose how',
                body: 'Pick the case from the menu, tick the clean-up Steps, or set what Diff should ignore.',
            },
            {
                title: 'Read the result',
                body: 'The result updates as you type. Clean up shows how many lines were left; Diff lists every added and removed line.',
            },
        ],
        settings: [
            {
                name: 'Case (Change case)',
                about: 'UPPERCASE, lowercase, Title Case, Sentence case, camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case, dot.case, url-slug (accents removed, only a–z, 0–9 and dashes) or iNVERSE cASE. Each line is converted on its own.',
            },
            {
                name: 'Steps (Clean up)',
                about: 'Trim each line, Single spaces, Drop empty lines, Drop duplicates, Drop line numbers, Strip HTML tags, Straight quotes, Sort A → Z. Applied top to bottom; the first three are on to start.',
            },
            {
                name: 'Ignore spacing (Diff)',
                about: 'Indentation, extra spaces and blank lines don’t count as changes.',
            },
            { name: 'Ignore case (Diff)', about: 'Treats “Ada” and “ada” as the same.' },
            {
                name: 'List · Side by side (Diff)',
                about: 'The changes as one list, or both texts next to each other.',
            },
            {
                name: 'Wrap lines (Diff)',
                about: 'Wraps long lines in Side by side; the line numbers are hidden while it is on.',
            },
        ],
        tips: [
            'Drop duplicates keeps the first of each repeated line, so the order stays.',
            'Sort A → Z puts numbers in order: 2 comes before 10.',
        ],
    },
    'text-art': {
        intro: 'Turn your text into ASCII banners, boxes and block letters, or read the text inside text art.',
        steps: [
            {
                title: 'Generate',
                body: 'Type your text; every style shows it as a card below. Copy the one you like from its card.',
            },
            {
                title: 'Narrow the styles',
                body: 'Pick a group in the menu to see only those styles.',
            },
            {
                title: 'Decode',
                body: 'Paste text art and get the plain text back. The header says which style it found and how sure it is.',
            },
            {
                title: 'Styles',
                body: 'Browse every style previewed on “Hello”, and search them by name.',
            },
        ],
        settings: [
            {
                name: 'All styles (Generate, Styles)',
                about: 'Shows every style, or only the group you pick.',
            },
        ],
        tips: [
            'Text art keeps its spacing: paste it where a monospace font is used, like code blocks or a terminal.',
            'If Decode finds no style, the text is shown as it is.',
        ],
    },
    'fancy-text': {
        intro: 'Write your text in fancy Unicode styles (bold, script, circled and more), or turn fancy text back into plain text.',
        steps: [
            {
                title: 'Generate',
                body: 'Type your text; every style shows it as a card. Copy the one you want from its card.',
            },
            {
                title: 'Narrow the styles',
                body: 'Pick a group in the menu, such as Mathematical, Enclosed or Script.',
            },
            {
                title: 'Decode',
                body: 'Paste fancy text and get plain letters back. The header names the style it found and how sure it is.',
            },
            {
                title: 'Characters',
                body: 'Every style’s character chart: which plain letter becomes which fancy one. Search by style name.',
            },
        ],
        settings: [
            {
                name: 'All styles (Generate, Characters)',
                about: 'Shows every style, or only one group: Mathematical, Enclosed, Width / Case, Script, Combining, Combined or Transform.',
            },
        ],
        tips: [
            'Fancy letters are separate Unicode characters, not formatting: screen readers and search may not read them as words.',
            'Some styles have no character for every letter; those letters stay plain.',
        ],
    },
    'leet-text': {
        intro: 'Write your text in 1337 (leet) at several levels, or turn leet back into plain text.',
        steps: [
            {
                title: 'Encode',
                body: 'Type your text; every level shows it as a card. Copy the one you want from its card.',
            },
            {
                title: 'Narrow the levels',
                body: 'Pick a group in the menu to see only those levels.',
            },
            {
                title: 'Decode',
                body: 'Paste leet text and get plain text back. The header names the level it found and how sure it is.',
            },
            {
                title: 'Characters',
                body: 'Each level’s character chart (a → 4 and so on), previewed on “Hello world”. Search by level name.',
            },
        ],
        settings: [
            {
                name: 'All levels (Encode, Characters)',
                about: 'Shows every level, or only one group. Upside down is under Themed.',
            },
        ],
        tips: ['If Decode finds no leet level, the text is shown as it is.'],
    },
    units: {
        intro: 'Convert data sizes, units of time, and a moment from one time zone to another.',
        steps: [
            {
                title: 'Pick the converter',
                body: 'Data size, Time or Timezone, from the tool navigation.',
            },
            {
                title: 'Type the value',
                body: 'Type a number in Value (1, 2.5 or 1e6 all work) and pick its unit. Every other unit appears below.',
            },
            {
                title: 'Timezone',
                body: 'Pick a date and time, the zone it is In and the zone To convert it to; Now fills in the current time. The time around the world is listed below.',
            },
        ],
        settings: [
            { name: 'Unit (Data size, Time)', about: 'The unit the value is in.' },
            {
                name: 'System (Data size)',
                about: 'Decimal (KB, MB…): 1 KB = 1,000 bytes. Binary (KiB, MiB…): 1 KiB = 1,024 bytes.',
            },
            {
                name: 'Date and time (Timezone)',
                about: 'The wall-clock time to convert, as read in the In zone.',
            },
            { name: 'In (Timezone)', about: 'The zone the date and time are in.' },
            { name: 'To (Timezone)', about: 'The zone to convert them to.' },
        ],
        tips: [
            'Time also shows the value in words, like 1 d, 2 h, 3 min.',
            'Disk makers use decimal sizes; operating systems often use binary, which is why a 1 TB disk shows less.',
        ],
    },
    'number-base': {
        intro: 'Convert a number between binary, octal, decimal, hex and any base from 2 to 36.',
        steps: [
            {
                title: 'Type the number',
                body: 'Type it in Number. A 0x, 0b or 0o prefix is read as hex, binary or octal; spaces are ignored.',
            },
            {
                title: 'Say how to read it',
                body: 'Pick the base in Read as when there is no prefix.',
            },
            {
                title: 'Read every base',
                body: 'Binary, octal, decimal and hex appear below, with the bits at the width you pick and the ASCII character when there is one.',
            },
        ],
        settings: [
            {
                name: 'Read as',
                about: 'The base the number is written in, unless a prefix says otherwise.',
            },
            {
                name: 'Bits',
                about: '8-bit, 16-bit, 32-bit or 64-bit: the width the number is held in. Larger values are cut to fit; the Bits row shows every bit.',
            },
            {
                name: 'Signed',
                about: 'Two’s complement: a negative number becomes its bit pattern at the chosen width, and decimal reads the top bit as the sign.',
            },
            {
                name: 'Also in base',
                about: 'One more base, 2 to 36, added to the list (bases 2, 8, 10 and 16 are always shown).',
            },
        ],
        tips: [
            'In hex, 0b1F is a hex number, not a binary prefix.',
            'A red Number box means a digit doesn’t exist in that base: pick another under Read as.',
        ],
    },
    'css-units': {
        intro: 'Convert a CSS length between px, rem, em, %, vw, vh, pt and more.',
        steps: [
            {
                title: 'Type the value',
                body: 'Type a number in Value and pick its unit.',
            },
            {
                title: 'Set the context',
                body: 'rem, em, % and viewport units depend on the root font size and the screen: set Root font and Viewport (width × height) to match your page.',
            },
            {
                title: 'Read every unit',
                body: 'Every unit is listed by group, and In your CSS gives a font-size in rem and the size in pixels, ready to paste.',
            },
        ],
        settings: [
            { name: 'Unit', about: 'The unit the value is in.' },
            {
                name: 'Root font',
                about: 'The root font size in px that rem (and em here) are based on; browsers use 16 by default.',
            },
            {
                name: 'Viewport',
                about: 'The width and height in px that vw, vh and the other viewport units are based on.',
            },
        ],
        tips: ['rem scales with the user’s font size setting; px does not. Prefer rem for text.'],
    },
    color: {
        intro: 'Convert colors between HEX, RGB, HSL, HSV and OKLCH, or build a palette.',
        steps: [
            {
                title: 'Pick a color',
                body: 'Click the swatch, enter a HEX, RGB, HSL, HSV or OKLCH value, use the sliders, or press Pick from screen.',
            },
            {
                title: 'Read the formats',
                body: 'HEX, RGB, HSL, OKLCH and a CSS variable, each with Copy, plus how readable text in this color is on white and on black.',
            },
            {
                title: 'Build a palette',
                body: 'In Palette, set the Base color and pick a Harmony. Click a swatch to copy its HEX; every value is listed below.',
            },
        ],
        settings: [
            {
                name: 'Any CSS color (Picker)',
                about: 'HEX, rgb(), hsl(), oklch() or any other color CSS understands.',
            },
            {
                name: 'Red, Green, Blue, Hue, Saturation, Lightness (Picker)',
                about: 'Sliders that change the color; RGB and HSL stay in step.',
            },
            { name: 'Opacity (Picker)', about: 'The alpha, from fully clear to solid.' },
            {
                name: 'Harmony (Palette)',
                about: 'Shades (lighter to darker), Analogous, Complementary, Triadic, Split complementary or Tetradic.',
            },
        ],
        tips: [
            'Pick from screen needs a browser that supports it, such as Chrome or Edge.',
            'The contrast rows help you check that text in this color stays readable.',
        ],
    },
    emoji: {
        intro: 'Find an emoji and copy it.',
        steps: [
            {
                title: 'Search',
                body: 'Type a word such as heart, cat or party. With no search, every emoji is shown by category.',
            },
            {
                title: 'Narrow it down',
                body: 'Pick a category in the menu, and a skin tone with the hands.',
            },
            {
                title: 'Copy it',
                body: 'Click an emoji to copy it, with the skin tone you picked.',
            },
        ],
        settings: [
            {
                name: 'All emoji',
                about: 'Every category, or one: Smileys & Emotion, People & Body, Animals & Nature, Food & Drink, Travel & Places, Activities, Objects, Symbols or Flags.',
            },
            {
                name: 'Skin tone (✋)',
                about: 'Default, Light, Medium-light, Medium, Medium-dark or Dark, for emoji that have skin tones.',
            },
        ],
        tips: [
            'Emoji look different on each system: the one you paste may not match this picture.',
        ],
    },
    'ascii-table': {
        intro: 'Look up the codes for every ASCII character, and every way to write one.',
        steps: [
            {
                title: 'Find a character',
                body: 'All 256 are shown 16 to a row, so 0x41 sits in row 4, column 1. Search by the character, a code (65 or 0x41) or a name such as tab.',
            },
            {
                title: 'Pick it',
                body: 'Click a character to see it in decimal, hex, octal, binary, Unicode, HTML, URL encoding and as an escape.',
            },
        ],
        settings: [
            {
                name: 'Category',
                about: 'All, or only Control, Printable or Extended characters.',
            },
        ],
        tips: [
            'The search dims what doesn’t match instead of hiding it, so the chart keeps its shape.',
            'Invisible characters (controls, space, no-break space) are shown by their short name, like NUL, LF or SP.',
        ],
    },
    timestamp: {
        intro: 'Convert a Unix time to dates, and a date to Unix time.',
        steps: [
            {
                title: 'Type a time',
                body: 'Type a Unix time in seconds or milliseconds, an ISO date, or almost any date, in the bar. Or press Now, Now (ms) or Now (ISO).',
            },
            {
                title: 'Read every form',
                body: 'Unix seconds and milliseconds, ISO 8601, RFC 2822, your local time, the date, the time, the day of the week, and how long ago or from now it is.',
            },
        ],
        settings: [],
        tips: [
            'ISO 8601 and RFC 2822 are shown in UTC; Your time uses this device’s time zone.',
            'The relative time (“3 minutes ago”) keeps ticking while the page is open.',
        ],
    },
    timezones: {
        intro: 'See the time now in the places you pick, and browse every country and its time zones.',
        steps: [
            {
                title: 'World clock',
                body: 'Search a city or zone in Add a city and pick it. Each place shows its time, date and UTC offset, ticking.',
            },
            {
                title: 'Remove a place',
                body: 'Point at a clock and press its ×.',
            },
            {
                title: 'Browse',
                body: 'Search countries by name, code, zone or offset. Each country shows its time and how far it is from yours; + adds a zone to your world clock.',
            },
        ],
        settings: [
            {
                name: 'Region (Browse)',
                about: 'Every country, or one region; the count is next to each.',
            },
            {
                name: 'Group (Browse)',
                about: 'By region, or By UTC offset to see which countries share a time.',
            },
        ],
        tips: ['Your world clock list stays on this device.'],
    },
    cron: {
        intro: 'Build a cron schedule, read it in plain words, and see when it runs next.',
        steps: [
            {
                title: 'Start from a preset',
                body: 'Pick a preset such as Every 15 minutes or Weekdays at 9 AM, or start from what is there.',
            },
            {
                title: 'Set each field',
                body: 'Minute, hour, day, month and weekday each have a Mode: Every, Specific, Range, Step or Custom.',
            },
            {
                title: 'Or type it',
                body: 'Type a whole expression in the Cron expression box; the fields follow once it is valid.',
            },
            {
                title: 'Check it',
                body: 'Read what it means in words, and the next six runs with how long until each.',
            },
        ],
        settings: [
            { name: 'Every', about: 'Every value of the field: *.' },
            { name: 'Specific', about: 'Only the values you click, like 1,15.' },
            { name: 'Range', about: 'From one value to another, like 9-17.' },
            { name: 'Step', about: 'Every n, starting at a value: 0/15 is every 15 from 0.' },
            { name: 'Custom', about: 'Type the field yourself: *, 1-5, */15, 1,15.' },
        ],
        tips: [
            'The five fields are minute, hour, day of month, month and day of week.',
            'Next runs are shown in this device’s time zone; your server may run cron in another, often UTC.',
        ],
    },
    regex: {
        intro: 'Test a regular expression against your text, and escape text so it matches literally.',
        steps: [
            {
                title: 'Test',
                body: 'Paste the text to search and fill in Pattern above the editor. Matches update automatically and are listed with their groups and positions.',
            },
            {
                title: 'Replace',
                body: 'Enable Plain text to search without regex syntax. Type a replacement, or select Delete matches to remove them. In regex mode, use $1 or $<name> for groups and $& for the whole match.',
            },
            {
                title: 'Escape',
                body: 'Type text and get a pattern that matches it exactly, as a pattern, a JavaScript literal and a string for new RegExp(…). Switch to Unescape to go back.',
            },
        ],
        settings: [
            { name: 'g', about: 'Global: find every match, not just the first.' },
            { name: 'i', about: 'Ignore case.' },
            { name: 'm', about: 'Multiline: ^ and $ match at each line.' },
            { name: 's', about: 'Dot all: . also matches a line break.' },
            { name: 'u', about: 'Unicode: \\p{…} classes and full code points.' },
            { name: 'y', about: 'Sticky: match only from lastIndex.' },
            {
                name: 'Escape · Unescape (Escape)',
                about: 'Add backslashes so the text matches literally, or take them away.',
            },
        ],
        tips: [
            'Patterns use JavaScript’s regular expression syntax.',
            'Without g, only the first match is found and replaced.',
        ],
    },
    sample: {
        intro: 'Generate synthetic people, companies, orders and products, or browse ready-made samples.',
        steps: [
            {
                title: 'Choose a dataset',
                body: 'Choose People, Companies, Orders or Products. On smaller screens, open Fields to choose individual fields for People. Use Select all to include every field and Reset fields to restore the default set. For your own schema, open Mock CSV Generator.',
            },
            {
                title: 'How many, and how',
                body: 'Set Rows (1 to 1,000) and pick the View: Table, JSON, CSV, SQL or TypeScript.',
            },
            {
                title: 'New people',
                body: 'Regenerate makes a new set. The same set comes back until you press it.',
            },
            {
                title: 'Library',
                body: 'Search ready-made JSON, XML, YAML, SQL, CSV and more, or pick a Type. Copy a sample, or open it in the matching tool.',
            },
        ],
        settings: [
            { name: 'Dataset', about: 'Choose People, Companies, Orders or Products.' },
            { name: 'Rows (Generate)', about: 'How many records, 1 to 1,000.' },
            {
                name: 'View (Generate)',
                about: 'Table, JSON, CSV, SQL or TypeScript. Copy and Download use the selected format. Table copies as CSV.',
            },
            { name: 'Type (Library)', about: 'Every sample, or only one format.' },
        ],
        tips: ['Every record is made up: safe for demos and tests, never real people.'],
    },
    'token-counter': {
        intro: 'Count text tokens locally and check how much context the input and expected reply will use.',
        steps: [
            {
                title: 'Set the context',
                target: 'token-settings',
                body: 'Enter the context window and expected output size, both in tokens.',
            },
            {
                title: 'Count your text',
                target: 'token-count',
                body: 'Paste the text and press Count tokens. The input count uses o200k_base.',
            },
            {
                title: 'Review the counts',
                target: 'token-result',
                body: 'Check context use and the estimates for Claude, Gemini and Llama. Save or Share keeps only the counts.',
            },
        ],
        settings: [
            { name: 'Context window', about: 'The total token capacity, default 128,000.' },
            { name: 'Expected output', about: 'Tokens reserved for the reply, default zero.' },
        ],
        tips: [
            'The result counts raw text. Chat framing, tool definitions and other provider overhead are outside the count.',
        ],
    },
    pdf: {
        intro: 'Arrange pages from PDFs and images, and export them on your device.',
        steps: [
            {
                title: 'Open files',
                target: 'pdf-open',
                body: 'Select Import to choose one or more PDFs or images, or enter a URL for one file. Processing stays in the browser.',
            },
            {
                title: 'Arrange the output',
                target: 'pdf-arrange',
                body: 'Every page goes into the download, in this order. Drag a page or use its arrow buttons to move it; rotate or delete one from its buttons. Tick pages (or Select all) to rotate or delete them together from the bar.',
            },
            {
                title: 'Save the result',
                target: 'pdf-export',
                body: 'Select at least one page to see Download and Image resolution. Export a single PDF, individual PDFs in a ZIP, or PNG or JPG images.',
            },
        ],
        settings: [
            { name: 'Include page', about: 'A checked page is included in the export.' },
            {
                name: 'Image resolution',
                about: '72, 150 or 300 DPI for PNG and JPG. Large pages are scaled to fit the rendering limit.',
            },
        ],
        tips: [
            'The workspace accepts up to 100 MB and 250 pages. Image export accepts up to 40 selected pages.',
            'Open an unencrypted copy of password-protected PDFs. Newly exported PDFs do not copy source document metadata.',
        ],
    },
    image: {
        intro: 'Resize, compress, edit and convert images, make favicons, and find a picture’s colours, all in your browser.',
        steps: [
            {
                title: 'Open an image',
                body: 'Drop an image into the workspace, select Import, or paste a screenshot. PNG, JPEG, WebP, GIF, SVG and AVIF work, up to 30 MB. It is never uploaded, and it stays while you switch between the tasks.',
            },
            {
                title: 'Resize, Compress or Convert',
                body: 'Set the size, quality or format in the preview toolbar. The new image is drawn as you change them, with its size and how much smaller it is.',
            },
            {
                title: 'Favicon',
                body: 'Every favicon size is drawn from the image. Show HTML for the tags to put in your page and the site.webmanifest.',
            },
            {
                title: 'Download',
                body: 'Download saves the new image in the format you picked, or in another from its menu. On Favicon, the ZIP holds every PNG, favicon.ico, site.webmanifest and the HTML.',
            },
        ],
        settings: [
            {
                name: 'W and H',
                about: 'Resize by Pixels to set width and height, or Percent to scale both sides with Scale (%). Pixel sizing with Keep ratio fits the image within the chosen dimensions.',
            },
            {
                name: 'Keep ratio (the link between W and H)',
                about: 'Resize: keep the image’s proportions. Unlinked, it is stretched to exactly W × H.',
            },
            {
                name: 'Format',
                about: 'PNG (lossless, keeps transparency), JPEG (white background), WebP or AVIF.',
            },
            {
                name: 'Quality',
                about: 'Compress, for JPEG, WebP and AVIF: lower is smaller, with more visible loss. PNG has no quality to set.',
            },
            { name: 'To', about: 'Convert: the format to save in.' },
            { name: 'Show', about: 'Favicon: the Icons, or the HTML and manifest to use them.' },
        ],
        tips: [
            'A favicon is drawn square: a picture that isn’t square is cropped to its centre.',
            'Start favicons from an image of 512 px or more, so the big icons stay sharp.',
            'Nothing here is saved or shared: the image never leaves your browser.',
        ],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = {
    ...Object.fromEntries(
        textOperationIds.map((id) => [
            id,
            {
                intro: textOperations[id].description + '.',
                steps: [
                    {
                        title: 'Enter text',
                        body: 'Paste or type text in the input panel, or import a local text file.',
                    },
                    {
                        title: 'Read the result',
                        body: 'The output updates as you type. Use Copy or Download in the result header.',
                    },
                ],
                settings: textSettings[id] ?? [],
                tips:
                    id === 'text-sentence-count'
                        ? ['The Flesch reading-ease score estimates readability for English text.']
                        : id === 'text-duplicate-lines'
                          ? [
                                'Only exact repeats are removed. Find lines that mean the same, under the result, opens your text in Find similar lines to catch reworded ones.',
                            ]
                          : [],
            } satisfies Guide,
        ]),
    ),
    'pdf-to-text': {
        intro: 'Extract selectable text from a PDF.',
        steps: [
            {
                title: 'Open a local PDF',
                body: 'Drop a PDF into the workspace or choose one with Import in the Extracted text toolbar.',
            },
            {
                title: 'Use the extracted text',
                body: 'Copy the result or download it as a text file. Blank lines separate pages.',
            },
        ],
        settings: [
            {
                name: 'Read scanned pages',
                about: 'Shown when pages are images of text. Reads them with the on-device document reader, OCRia-nano-1.5 (a 52 MB download the first time), and adds their text in page order.',
            },
        ],
        tips: [
            'The document reader reads Latin, CJK, Arabic, Hebrew and about 17 more scripts. Manage or remove it in Settings → AI models.',
            'OCRia-nano is free for personal use and research. A company with over $2M in yearly revenue or funding, or a product that competes with LlamaParse, needs a license from LlamaIndex.',
        ],
    },
    'image-to-ascii': {
        intro: 'Make ASCII, Unicode or colored text art from an image.',
        steps: [
            {
                title: 'Open a local image',
                body: 'Drop an image into the workspace or choose one with Import in the Text art toolbar.',
            },
            {
                title: 'Adjust the result',
                body: 'Compare the source preview with the text art. Pick a style and width, then copy or download the result.',
            },
        ],
        settings: [
            { name: 'Art style', about: 'Choose plain ASCII, Unicode blocks, or colored HTML.' },
            { name: 'Columns', about: 'Set the number of characters across the image.' },
            {
                name: 'Invert',
                about: 'Reverse the mapping from light and dark pixels to characters.',
            },
        ],
        tips: ['Use a monospaced font when displaying the downloaded text.'],
    },
    'text-to-pdf': {
        intro: 'Print plain text as a paginated document.',
        steps: [
            {
                title: 'Enter text',
                body: 'Paste or import plain text. The preview keeps your line breaks and spacing and appears beside the editor on wide screens or below it on narrow screens.',
            },
            {
                title: 'Save a PDF',
                body: 'Click Download for a direct PDF with supported Latin characters. Use Print / Save as PDF for other scripts or to change print settings.',
            },
        ],
        settings: [],
        tips: [],
    },
    'md-to-pdf': {
        intro: 'Print a styled Markdown document as a PDF.',
        steps: [
            {
                title: 'Enter Markdown',
                body: 'Paste or import a Markdown document. The preview appears beside the editor on wide screens or below it on narrow screens.',
            },
            {
                title: 'Save a PDF',
                body: 'Click Download and choose Save as PDF in the browser’s print dialog.',
            },
        ],
        settings: [],
        tips: [],
    },
    'md-to-word': {
        intro: 'Turn a Markdown document into a formatted Word document.',
        steps: [
            {
                title: 'Enter Markdown',
                body: 'Paste or import a Markdown document. The preview appears beside the editor on wide screens or below it on narrow screens.',
            },
            {
                title: 'Save a Word document',
                body: 'Click Download to save a .docx. Open the Download menu for Print / Save as PDF instead.',
            },
        ],
        settings: [],
        tips: [
            'Headings, bold, italics, strikethrough, inline code, code blocks, lists, task lists, quotes, tables and web links carry over. Images appear as their alt text.',
        ],
    },
    'image-metadata-clean': {
        intro: 'Inspect image metadata and export clean copies locally.',
        steps: [
            {
                title: 'Open images',
                body: 'Select Import to choose files from your computer or enter a URL. You can also drop files into the list. Select a file to see its results.',
            },
            {
                title: 'Inspect or clean',
                body: 'Inspect shows findings. Clean builds a copy and rescans supported output.',
            },
            {
                title: 'Download',
                body: 'Choose a clean copy or the ZIP of all successful results.',
            },
        ],
        settings: [
            {
                name: 'Output',
                about: 'Original format removes metadata without re-encoding JPEG, PNG or WebP. Choose another format to re-encode through the image converter.',
            },
            { name: 'Keep color profile', about: 'Retain color profile data in Original format.' },
            {
                name: 'Keep orientation',
                about: 'Retain a minimal orientation tag in Original format.',
            },
            { name: 'Quality', about: 'Set encoder quality for lossy output.' },
        ],
        tips: ['Up to 25 files and 30 MB per file.'],
    },

    'xml-inspect': {
        intro: 'Query XML using XPath.',
        steps: [
            { title: 'Enter XML', body: 'Paste an XML document.' },
            { title: 'Choose an XPath', body: 'Enter an XPath expression and select Inspect.' },
        ],
        settings: [
            {
                name: 'XPath',
                about: 'Leave blank to show the complete document. Queries can return nodes, text, numbers or booleans.',
            },
            { name: 'Namespaces', about: 'Use one prefix=URI mapping per line.' },
        ],
        tips: [],
    },
    'cert-details': {
        intro: 'Decode certificates and CSRs and check signatures between certificates in a supplied bundle.',
        steps: [
            {
                title: 'Enter a certificate',
                body: 'Paste PEM or Base64 DER, or use Import to open a file from your computer or a URL. Choose Decode.',
            },
            {
                title: 'Read the report',
                body: 'Review names, validity, extensions, fingerprints and chain signatures.',
            },
        ],
        settings: [],
        tips: ['Chain signatures do not establish browser trust or check revocation.'],
    },
    'web-run-js': {
        intro: 'Run JavaScript locally in an isolated worker.',
        steps: [
            {
                title: 'Enter code',
                body: 'Enter JavaScript, then select Run. You can use await at the top level.',
            },
            {
                title: 'Read the console',
                body: 'Console messages, a returned value or an error appear in Console. Select Run again after editing the script. Stop ends the current run.',
            },
        ],
        settings: [],
        tips: [
            'Network calls are blocked. Each run has five seconds and accepts up to 100,000 characters.',
        ],
    },
    'html-jsx': {
        intro: 'Convert pasted HTML into JSX.',
        steps: [
            { title: 'Enter markup', body: 'Paste HTML and select Convert.' },
            {
                title: 'Review the JSX',
                body: 'Copy the output or download it. Replace any placeholder event handlers.',
            },
        ],
        settings: [
            {
                name: 'Wrap in component',
                about: 'Return JSX from a named exported React function.',
            },
            { name: 'Component name', about: 'Enter a name beginning with a capital letter.' },
        ],
        tips: [],
    },
    'svg-css': {
        intro: 'Convert SVG into data URIs and ready-to-use snippets.',
        steps: [
            {
                title: 'Open SVG',
                body: 'Paste SVG or use Import to open an SVG from your computer or a URL.',
            },
            {
                title: 'Convert and review',
                body: 'Compare URI byte counts, preview the cleaned image, and copy CSS or HTML.',
            },
        ],
        settings: [
            {
                name: 'Optimize SVG',
                about: 'Run SVGO after removing active markup and external references.',
            },
        ],
        tips: [],
    },
    'text-ai-clean': {
        intro: 'Remove common formatting artifacts from copied text.',
        steps: [
            {
                title: 'Paste text',
                body: 'Paste the text to clean. The result updates as you type.',
            },
            {
                title: 'Choose Steps',
                body: 'Toggle the cleanup rules to match what you want to keep.',
            },
        ],
        settings: [
            {
                name: 'Steps',
                about: 'Remove invisible characters, Normalize spaces, Straighten quotes and ellipses, Replace long dashes, Remove common Markdown, Remove citation markers, and Trim whitespace.',
            },
        ],
        tips: [
            'Markdown and citation cleanup preserve inline and fenced code. The cleaner preserves emoji and script joiners.',
        ],
    },
    'text-meaning-group': {
        intro: 'Sort lines into groups that say similar things, even in different words.',
        steps: [
            {
                title: 'Paste lines',
                body: 'Paste one item per line: feedback, keywords, log messages. Empty and repeated lines are skipped.',
            },
            {
                title: 'Group lines',
                body: 'Choose a Closeness and select Group lines. Each group is named after its most typical line.',
                target: 'meaning-run',
            },
            {
                title: 'Use the groups',
                body: 'Copy one group, or copy or download all of them with groups separated by a blank line.',
                target: 'meaning-result',
            },
        ],
        settings: [
            {
                name: 'Closeness',
                about: 'Loose makes fewer, broader groups; Close keeps only lines that say nearly the same thing together.',
            },
        ],
        tips: [
            'The first run downloads the search model once (the same one ⌘K uses for search by meaning); your text stays on this device.',
            'Up to 1,000 lines a run.',
        ],
    },
    'text-meaning-similar': {
        intro: 'Find lines that say nearly the same thing, such as duplicate questions or tickets.',
        steps: [
            { title: 'Paste lines', body: 'Paste one item per line.' },
            {
                title: 'Find similar',
                body: 'Choose a Closeness and select Find similar. Pairs are listed with how alike they are, closest first.',
                target: 'meaning-run',
            },
            {
                title: 'Review the pairs',
                body: 'Copy a pair, or copy or download the whole list.',
                target: 'meaning-result',
            },
        ],
        settings: [
            {
                name: 'Closeness',
                about: 'How alike two lines must be to be listed: Loose shows more pairs, Close only near-duplicates.',
            },
        ],
        tips: [
            'The first run downloads the search model once (the same one ⌘K uses for search by meaning); your text stays on this device.',
            'Up to 1,000 lines a run; the first 200 pairs are shown and all of them are copied and downloaded.',
        ],
    },
    'text-meaning-phrases': {
        intro: 'Pick the phrases that best say what a text is about.',
        steps: [
            { title: 'Paste a text', body: 'Paste an article, notes or a description.' },
            {
                title: 'Find key phrases',
                body: 'Choose how many Phrases and select Find key phrases.',
                target: 'meaning-run',
            },
            {
                title: 'Use the phrases',
                body: 'Each phrase shows how closely it matches the whole text. Copy or download the list.',
                target: 'meaning-result',
            },
        ],
        settings: [
            {
                name: 'Phrases',
                about: 'The most phrases to list. Phrases that repeat a word already picked, or barely match the text, are left out.',
            },
        ],
        tips: [
            'The first run downloads the search model once (the same one ⌘K uses for search by meaning); your text stays on this device.',
            'Works best on English prose of a paragraph or more.',
        ],
    },
    'text-translate': {
        intro: 'Translate text between 34 languages without sending it anywhere.',
        steps: [
            { title: 'Paste a text', body: 'Paste or type the text to translate.' },
            {
                title: 'Pick the languages',
                body: 'Pick the language the text is in under From and the one to translate into under To.',
                target: 'translate-settings',
            },
            {
                title: 'Translate',
                body: 'Pick the Engine, then select Translate. With Downloaded model, the button names the model’s download size until it is on this device.',
                target: 'translate-run',
            },
            {
                title: 'Use the translation',
                body: 'The result says which languages and which engine translated it. Copy or download it.',
                target: 'translate-result',
            },
        ],
        settings: [
            {
                name: 'From',
                about: 'The language the text is in. Type in the list to find it.',
            },
            { name: 'To', about: 'The language to translate into.' },
            {
                name: 'Engine',
                about: 'Browser uses the browser’s built-in translator (Chrome 138 and later; it may fetch a language pack first). Downloaded model uses M2M100 on this device, after a one-time download.',
            },
        ],
        tips: [
            'The model (M2M100, 632 MB) downloads once, only when you press a button that names its size, and stays until you remove it in Settings.',
            'Chrome’s built-in translator may fetch a language pack the first time; it also runs on this device.',
            'Up to 20,000 characters a run. Blank lines and line breaks are kept.',
        ],
    },
    'image-edit': {
        intro: 'Crop, rotate or flip an image locally.',
        steps: [
            {
                title: 'Set the crop',
                target: 'image-crop',
                body: 'Choose an image, then enter the crop’s position and size in original image pixels.',
            },
            {
                title: 'Rotate or flip',
                target: 'image-transform',
                body: 'Adjust the crop with Rotate 90°, Flip horizontal or Flip vertical. Reset restores the full image.',
            },
            {
                title: 'Download',
                target: 'image-edit-result',
                body: 'Choose Format and download the preview as PNG, JPEG, WebP or AVIF.',
            },
        ],
        settings: [
            {
                name: 'Left, Top, Crop width and Crop height',
                about: 'The crop rectangle in original image pixels.',
            },
            {
                name: 'Rotate 90°, Flip horizontal and Flip vertical',
                about: 'Apply the transform after cropping.',
            },
            { name: 'Format', about: 'The default format for the Download button.' },
        ],
        tips: ['The preview and exported picture use the same crop.'],
    },
    'image-exif': {
        intro: 'See what a photo says about itself (camera, date, place), and save a copy without it.',
        steps: [
            {
                title: 'Open a photo',
                body: 'Drop it into the workspace, select Import, or paste it. It is read in your browser and never uploaded.',
            },
            {
                title: 'Read the metadata',
                body: 'The camera, lens, date taken, exposure, location and software first, then every tag the file holds under All tags. Copy any of them.',
            },
            {
                title: 'Check the place',
                body: 'A photo with GPS shows its coordinates; Open in OpenStreetMap shows them on a map in a new tab. No map loads until you click.',
            },
            {
                title: 'Download it clean',
                body: 'Download → Without metadata saves the same picture with its Exif, XMP, IPTC, comments and text left out. Tags (JSON) saves the list of tags.',
            },
        ],
        settings: [],
        tips: [
            'The image is copied as it is, not redrawn: no quality is lost, and the colour profile stays.',
            'Removing works on JPEG, PNG and WebP. For other formats, Convert saves a copy, which leaves metadata out too.',
            'Phones add the place a photo was taken: check before you post one.',
        ],
    },
    'image-palette': {
        intro: 'The main colours of a picture, ready to paste as CSS, Tailwind or JSON.',
        steps: [
            {
                title: 'Open an image',
                body: 'Drop it into the workspace, select Import, or paste a screenshot. It is never uploaded.',
            },
            {
                title: 'Read the swatches',
                body: 'Each colour shows how much of the picture it covers, and its HEX, RGB and HSL to copy. Click a swatch to open it in the Color tool.',
            },
            {
                title: 'Take the palette',
                body: 'Show CSS, Tailwind or JSON for the whole palette, then Copy or Download it.',
            },
        ],
        settings: [
            { name: 'Colours', about: 'How many main colours to find: 4 to 10.' },
            {
                name: 'Show',
                about: 'Swatches, or the palette as CSS variables, a Tailwind colors block or JSON.',
            },
        ],
        tips: [
            'Transparent parts of the picture don’t count.',
            'Colours that cover a small part of the picture show when you ask for more of them.',
        ],
    },
    'timestamp-diff': {
        intro: 'The time between two dates, in calendar days and in working days.',
        steps: [
            {
                title: 'Pick two dates',
                body: 'Set Start date and End date in the bar. The result and optional calendar settings appear when both dates are set.',
            },
            {
                title: 'Read the difference',
                body: 'Years, months and days; total days; weeks; business days (Monday to Friday); weekend days; hours; and the weekday of each date.',
            },
        ],
        settings: [
            {
                name: 'Include the end date',
                about: 'Count the last day too: the 1st to the 3rd is 3 days instead of 2. Use it for bookings and leave.',
            },
            {
                name: 'Holidays',
                about: 'Days off as YYYY-MM-DD, separated by commas or spaces. A holiday on a weekday is not a business day.',
            },
        ],
        tips: [
            'Dates are whole calendar days, so time zones and daylight saving never change the count.',
            'A month is counted from the same day of the next month: January 31 to February 28 is 28 days, not a month.',
        ],
    },
    'timestamp-add': {
        intro: 'A date plus or minus days, weeks, months, years or business days.',
        steps: [
            {
                title: 'Pick a start date',
                body: 'Set Start date in the bar to reveal the duration controls.',
            },
            {
                title: 'Say how much',
                body: 'Choose Add or Subtract, type the Amount, and pick what it counts in Of.',
            },
            {
                title: 'Read the new date',
                body: 'The date, its weekday, and how many calendar days away it is.',
            },
        ],
        settings: [
            {
                name: 'Of',
                about: 'Days, Weeks, Months, Years or Business days. Months and years keep the day, or use the month’s last day when it is shorter (January 31 + 1 month is February 28).',
            },
            {
                name: 'Holidays',
                about: 'Shown for Business days: days off as YYYY-MM-DD, skipped like weekends.',
            },
        ],
        tips: ['Business days never land on a weekend or a holiday you listed.'],
    },
    'cron-build': {
        intro: 'Build a cron schedule, read it in plain words, and see when it runs next.',
        steps: [
            {
                target: 'cron-presets',
                title: 'Start from a preset',
                body: 'Pick a common schedule, such as Every 15 minutes or Weekdays at 9 AM. Point at one to see its expression.',
            },
            {
                target: 'cron-fields',
                title: 'Set each field',
                body: 'Minute, hour, day, month and weekday each have a Mode: Every, Specific, Range, Step or Custom. The field’s part of the expression is shown next to it.',
            },
            {
                target: 'cron-expression',
                title: 'The expression',
                body: 'Each part with its field, what it means in words, and a box to type a whole expression; the fields follow once it is valid.',
            },
            {
                target: 'cron-runs',
                title: 'When it runs',
                body: 'The next six runs, with how long until each.',
            },
        ],
        settings: [
            { name: 'Every', about: 'Every value of the field: *.' },
            { name: 'Specific', about: 'Only the values you click, like 1,15.' },
            { name: 'Range', about: 'From one value to another, like 9-17.' },
            { name: 'Step', about: 'Every n, starting at a value: 0/15 is every 15 from 0.' },
            { name: 'Custom', about: 'Type the field yourself: *, 1-5, */15, 1,15.' },
        ],
        tips: [
            'The five fields are minute, hour, day of month, month and day of week.',
            'Next runs are shown in this device’s time zone; your server may run cron in another, often UTC.',
        ],
    },
    'regex-test': {
        intro: 'Test a regular expression against your text: matches, groups and replace, as you type.',
        steps: [
            {
                target: 'regex-pattern',
                title: 'The pattern',
                body: 'Type the pattern without slashes, e.g. \\d{3}-\\d{4}. The box turns red if it doesn’t compile.',
            },
            {
                target: 'regex-flags',
                title: 'Flags',
                body: 'Turn flags on and off: g finds every match, i ignores case, m makes ^ and $ work per line. Point at one to see what it does.',
            },
            {
                target: 'regex-replace',
                title: 'Replace (optional)',
                body: 'Type a replacement or select Delete matches. In regex mode, $1 or $<name> inserts a group and $& inserts the entire match.',
            },
            {
                target: 'regex-text',
                title: 'The text to search',
                body: 'Paste it here, or drop a text file.',
            },
            {
                target: 'regex-matches',
                title: 'Matches',
                body: 'Every match highlighted in the text, the replaced text, then each match with its groups and position.',
            },
        ],
        settings: [
            { name: 'g', about: 'Global: find every match, not just the first.' },
            { name: 'i', about: 'Ignore case.' },
            { name: 'm', about: 'Multiline: ^ and $ match at each line.' },
            { name: 's', about: 'Dot all: . also matches a line break.' },
            { name: 'u', about: 'Unicode: \\p{…} classes and full code points.' },
            { name: 'y', about: 'Sticky: match only from lastIndex.' },
        ],
        tips: [
            'Patterns use JavaScript’s regular expression syntax.',
            'Without g, only the first match is found and replaced.',
            'The list shows the first 200 matches; Copy and Download have them all.',
        ],
    },
};
