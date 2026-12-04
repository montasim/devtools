import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

export const tools: Partial<Record<ToolId, Guide>> = {
    text: {
        intro: 'Change the case of text, clean it up line by line, or compare two texts.',
        steps: [
            {
                title: 'Pick the job',
                body: 'Change case converts every line, Clean up tidies lines, and Diff compares two texts line by line.',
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
                body: 'Data size, Time or Timezone, in the task bar.',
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
        intro: 'Pick a color and get it in every format, or build a palette of shades and harmonies from it.',
        steps: [
            {
                title: 'Pick a color',
                body: 'Click the big swatch, type any CSS color, use the sliders, or press Pick from screen.',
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
                body: 'Type the pattern, pick flags, and paste the text to search. Matches are highlighted, then listed with their groups and positions.',
            },
            {
                title: 'Replace',
                body: 'Type a replacement to see the replaced text. Use $1 or $<name> for groups, and $& for the whole match.',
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
        intro: 'Make fake people and companies as a table, JSON, CSV or SQL, or copy ready-made samples of many formats.',
        steps: [
            {
                title: 'Pick the fields',
                body: 'Tick the fields on the left: person, work, address and account. All ticks every field; Defaults goes back.',
            },
            {
                title: 'How many, and how',
                body: 'Set Rows (1 to 1,000) and pick the View: Table, JSON, CSV or SQL.',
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
            { name: 'Rows (Generate)', about: 'How many records, 1 to 1,000.' },
            {
                name: 'View (Generate)',
                about: 'Table, JSON, CSV, or SQL (a CREATE TABLE and an INSERT). Copy and Download use the view you pick; Table copies as CSV.',
            },
            { name: 'Type (Library)', about: 'Every sample, or only one format.' },
        ],
        tips: ['Every record is made up: safe for demos and tests, never real people.'],
    },
    image: {
        intro: 'Resize, compress and convert images, make favicons, and find a picture’s colours, all in your browser.',
        steps: [
            {
                title: 'Open an image',
                body: 'Drop an image on the Image panel, press Choose, or paste a screenshot. PNG, JPEG, WebP, GIF, SVG and AVIF work, up to 30 MB. It is never uploaded, and it stays while you switch between the tasks.',
            },
            {
                title: 'Resize, Compress or Convert',
                body: 'Set the size, quality or format on the right. The new image is drawn as you change them, with its size and how much smaller it is.',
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
                about: 'Resize: the new width and height in pixels, up to 8192. With Keep ratio, give one side, or both to fit inside them.',
            },
            {
                name: 'Keep ratio (the link between W and H)',
                about: 'Resize: keep the image’s proportions. Unlinked, it is stretched to exactly W × H.',
            },
            {
                name: 'Format',
                about: 'PNG (lossless, keeps transparency), JPEG (no transparency: a white background) or WebP.',
            },
            {
                name: 'Quality',
                about: 'Compress, for JPEG and WebP: lower is smaller, with more visible loss. PNG has no quality to set.',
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
    'image-exif': {
        intro: 'See what a photo says about itself (camera, date, place), and save a copy without it.',
        steps: [
            {
                title: 'Open a photo',
                body: 'Drop it on the Image panel, press Choose, or paste it. It is read in your browser and never uploaded.',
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
                body: 'Drop it on the Image panel, press Choose, or paste a screenshot. It is never uploaded.',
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
                body: 'Set Start date and End date in the bar. An end before the start still works; the result says so.',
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
                body: 'Set Start date in the bar.',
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
                body: 'Type a replacement to see the replaced text: $1 or $<name> for groups, $& for the whole match.',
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
