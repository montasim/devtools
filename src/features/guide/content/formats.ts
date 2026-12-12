import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

const IGNORE_CASE = { name: 'Ignore case (Compare)', about: 'Treat “Ada” and “ada” as the same.' };
const IGNORE_SPACING = {
    name: 'Ignore spacing (Compare)',
    about: 'Indentation, extra spaces and blank lines don’t count as changes.',
};
const COMPARE_VIEW = {
    name: 'List · Side by side (Compare)',
    about: 'List shows each change on its own; Side by side shows both versions with the changes marked. The ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
};
const WRAP = {
    name: 'Wrap lines (Compare)',
    about: 'Wraps long lines in Side by side (the line numbers are hidden).',
};
const INDENT = (task: string) => ({
    name: `Indent (${task})`,
    about: '2 or 4 spaces, or a tab, for each level.',
});
const COMPARE_STEP = {
    title: 'Compare two versions',
    body: 'On Compare, paste the original as A and the changed version as B. The Compare menu on the input sends what you have there as A or B.',
};

export const tools: Partial<Record<ToolId, Guide>> = {
    csv: {
        intro: 'Read, tidy, check and convert CSV, or compare two files row by row.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Table view shows the rows, Format tidies them, Validate finds problems, To JSON and From JSON convert, From Excel and To Excel swap with spreadsheets, Compare finds changes.',
            },
            {
                title: 'Paste or import',
                body: 'Paste CSV, drop a file on the input, or use Import (from your computer or a URL). The first row names the columns. From JSON takes a JSON list instead.',
            },
            {
                title: 'Check the delimiter',
                body: 'Auto works out whether the values are separated by commas, semicolons, tabs or pipes. Pick one yourself if it guesses wrong.',
            },
            {
                title: 'Read the result',
                body: 'The result updates as you type. Validate counts rows and columns, and lists rows with the wrong number of cells.',
            },
            COMPARE_STEP,
        ],
        settings: [
            {
                name: 'Delimiter (Table view, Validate)',
                about: 'What separates the values when reading: Auto detects it, or pick , ; Tab or |.',
            },
            {
                name: 'Separate with (Format, From JSON)',
                about: 'What to write between values: , ; Tab (gives TSV) or |.',
            },
            INDENT('To JSON'),
            {
                name: 'Ignore column order (Compare)',
                about: 'Treat name,qty and qty,name as the same.',
            },
            IGNORE_CASE,
            COMPARE_VIEW,
            WRAP,
        ],
        tips: [
            'From JSON turns each item of the list into a row; nested fields become columns like customer.name.',
            'A row with more or fewer cells than the header usually means a missing or stray quote.',
        ],
    },
    sql: {
        intro: 'Format, minify and compare SQL, escape string literals, or draw an ER diagram from a schema.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Format indents clauses, Minify puts the query on one line, Escape and Unescape handle text inside quotes, Compare finds changed lines, and ER diagram shows tables and relationships.',
            },
            {
                title: 'Pick your dialect',
                body: 'Choose the database you write for (PostgreSQL, MySQL, SQL Server…) so its syntax is read correctly. Standard works for most queries.',
            },
            {
                title: 'Paste your SQL',
                body: 'Paste a query, drop a .sql file on the input, or use Import. The result updates as you type.',
            },
            {
                title: 'Escape text for a string',
                body: "On Escape, paste plain text: single quotes are doubled (it's → it''s) and backslashes too, ready to paste between quotes in SQL. Unescape does the reverse.",
            },
            COMPARE_STEP,
        ],
        settings: [
            {
                name: 'Dialect (Format, Minify)',
                about: 'Standard, PostgreSQL, MySQL, MariaDB, SQLite, SQL Server, Oracle, BigQuery, Snowflake, Redshift or DuckDB.',
            },
            {
                name: 'ABC · abc · Keep (Format)',
                about: 'Keywords in capitals (SELECT), in lower case (select), or kept as written.',
            },
            IGNORE_SPACING,
            IGNORE_CASE,
            COMPARE_VIEW,
            WRAP,
        ],
        tips: [
            'Minify removes comments but keeps quoted text exactly as it is.',
            'Escaping is for literal text only: use query parameters in your code, not escaped strings, to keep user input safe.',
        ],
    },
    html: {
        intro: 'Format, minify and check HTML, or compare two pages line by line.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Format indents elements, Minify makes the page smaller, Validate finds mistakes, Compare finds changed lines.',
            },
            {
                title: 'Paste your HTML',
                body: 'Paste a page or a fragment, drop a file on the input, or use Import. The result updates as you type.',
            },
            {
                title: 'Read the checks',
                body: 'Validate lists errors (unclosed and stray tags, attributes set twice, duplicate ids) and warnings (missing alt text and labels, obsolete tags), each with its line and a hint.',
            },
            COMPARE_STEP,
        ],
        settings: [INDENT('Format'), IGNORE_SPACING, IGNORE_CASE, COMPARE_VIEW, WRAP],
        tips: [
            'Minify keeps pre, textarea, script and style as they are, and keeps one space between inline elements so text still reads the same.',
            'Format indents scripts and styles too; attributes stay on their tag’s line.',
        ],
    },
    css: {
        intro: 'Format or minify a stylesheet, or compare two stylesheets line by line.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Format puts each rule and declaration on its own line, Minify makes it as small as it can, Compare finds changed lines.',
            },
            {
                title: 'Paste your CSS',
                body: 'Paste a stylesheet, drop a .css file on the input, or use Import. The result updates as you type.',
            },
            {
                title: 'Check the saving',
                body: 'Minify shows the size before and after, and how much smaller it got.',
            },
            COMPARE_STEP,
        ],
        settings: [INDENT('Format'), IGNORE_SPACING, IGNORE_CASE, COMPARE_VIEW, WRAP],
        tips: [
            'Minify keeps strings and url(…) exactly as written, and keeps a /*! licence comment.',
        ],
    },
    javascript: {
        intro: 'Format, minify or check JavaScript, or compare two scripts line by line.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Format indents the code, Minify makes it as small as it can, Validate checks that it parses, Compare finds changed lines.',
            },
            {
                title: 'Paste your code',
                body: 'Paste a script, drop a .js file on the input, or use Import. The result updates as you type.',
            },
            {
                title: 'Fix what it finds',
                body: 'Validate and Minify mark the line where the code stops making sense, with a hint for the usual cause.',
            },
            {
                title: 'Check the saving',
                body: 'Minify shows the size before and after, and how much smaller it got.',
            },
            COMPARE_STEP,
        ],
        settings: [INDENT('Format'), IGNORE_SPACING, IGNORE_CASE, COMPARE_VIEW, WRAP],
        tips: [
            'Format also reads most TypeScript and JSX; Validate and Minify read plain JavaScript only.',
            'Minify shortens local names and drops comments and code that never runs; names you export stay as they are.',
            'Code is read as a module, so import and export work.',
        ],
    },
    markdown: {
        intro: 'Write, preview, format, convert and inspect Markdown.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Preview renders your document as you write. Formatter tidies the source, Table of contents builds heading links, and Link extractor lists links, images and references.',
            },
            {
                title: 'Write or paste',
                body: 'Type Markdown in the input, paste it, drop a .md file, or use Import. The result updates as you type.',
            },
            {
                title: 'Format as you write',
                body: 'In Preview and To HTML, Bold, Italic, Link, List and Code in the bar at the top wrap the selected text (or insert an example at the cursor). The Outline on the right lists your headings; select one to jump to its line.',
            },
            {
                title: 'Read the preview',
                body: 'Preview also counts words, characters and lines, and how long it takes to read. The status bar counts lines, words and headings.',
            },
            {
                title: 'Use the HTML',
                body: 'To HTML gives you clean HTML; Preview · HTML in the bar shows it rendered or as code. HTML to Markdown converts in the other direction. Markdown to PDF opens your browser’s print dialog from Download.',
            },
            COMPARE_STEP,
        ],
        settings: [
            {
                name: 'Bold · Italic · Link · List · Code (Preview, To HTML)',
                about: 'Wrap the selection in Markdown formatting; Ctrl+Z undoes it.',
            },
            {
                name: 'Preview · HTML (To HTML)',
                about: 'Shows the HTML rendered as a page or as the code you copy and download.',
            },
            IGNORE_SPACING,
            IGNORE_CASE,
            COMPARE_VIEW,
            WRAP,
        ],
        tips: [
            'It reads GitHub-flavoured Markdown (tables, task lists, strikethrough), and a single line break stays a line break.',
            'Preview and To HTML keep common document markup and remove scripts, event handlers and unsafe link schemes.',
        ],
    },
    base64: {
        intro: 'Turn text or a file into Base64, and Base64 back into text or a file.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Encode and Decode work with text. From file turns a file into Base64; To file previews and downloads the file inside Base64.',
            },
            {
                title: 'Paste or drop',
                body: 'Paste text or Base64 into the input. On Encode, use Import or drop a file to open it in From file. In From file, use Import to choose a file from your computer or a URL, or drop it onto the input. Files can be any type, up to 5 MB.',
            },
            {
                title: 'Read the result',
                body: 'The result updates as you type, with the size before and after.',
            },
            {
                title: 'Get the file back',
                body: 'To file shows the file’s type, size and extension, and previews images, video, audio and PDFs. Download saves it.',
            },
        ],
        settings: [
            {
                name: 'URL-safe (Encode)',
                about: 'Uses - and _ instead of + and /, without = padding, for addresses and file names.',
            },
            {
                name: 'Base64 · Data URL (From file)',
                about: 'The Base64 text alone, or a data:…;base64,… URL ready for HTML and CSS.',
            },
        ],
        tips: [
            'Decode and To file accept standard or URL-safe Base64 and data: URLs; spaces and line breaks are ignored.',
            'If Decode says it is a file, not text, use To file.',
            'From file, for an image, also gives a CSS background-image and an <img> tag to paste, and warns above 10 KB: bigger files are better left as their own file the browser can cache.',
            'Base64 is an encoding, not encryption: anyone can decode it.',
        ],
    },
    'url-encode': {
        intro: 'Make text safe to put in a web address, or turn %20-style codes back into text.',
        steps: [
            {
                title: 'Pick Encode or Decode',
                body: 'Encode turns spaces and symbols into %-codes; Decode turns them back.',
            },
            {
                title: 'Choose what you are encoding',
                body: 'On Encode, pick Value for one query value, or Full URL for a whole address.',
            },
            {
                title: 'Paste your text',
                body: 'The result updates as you type.',
            },
        ],
        settings: [
            {
                name: 'Value (Encode)',
                about: 'For one query value (encodeURIComponent): also encodes / ? & =.',
            },
            {
                name: 'Full URL (Encode)',
                about: 'For a whole address (encodeURI): keeps / ? & = as they are.',
            },
        ],
        tips: [
            'Encoding a whole address with Value breaks it: the / and ? become %2F and %3F.',
            'A % must be followed by two hex digits (like %20); Decode stops on one that isn’t.',
        ],
    },
    'html-entity': {
        intro: 'Turn < > & and symbols into HTML entities, or entities back into text.',
        steps: [
            {
                title: 'Pick Encode or Decode',
                body: 'Encode makes text safe to show in HTML; Decode turns &amp;-style entities back into characters.',
            },
            {
                title: 'Choose the entity style',
                body: 'On Encode, pick named entities (&lt;), decimal (&#60;) or hex (&#x3C;).',
            },
            {
                title: 'Paste your text',
                body: 'The result updates as you type.',
            },
        ],
        settings: [
            {
                name: 'Named (Encode)',
                about: 'Uses names like &lt; and &copy; where one exists, and a number for other non-ASCII characters.',
            },
            {
                name: '&#…; (Encode)',
                about: 'Decimal numbers for < > & " \' and every non-ASCII character.',
            },
            {
                name: '&#x…; (Encode)',
                about: 'Hex numbers for < > & " \' and every non-ASCII character.',
            },
        ],
        tips: ['Decode reads named, decimal and hex entities, even mixed together.'],
    },
    unicode: {
        intro: 'Find any character by name, symbol or code, or see every character in your text and its codes.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Lookup searches the character list; Inspect text breaks your own text into characters.',
            },
            {
                title: 'Search',
                body: 'On Lookup, type a name (“arrow”), the character itself, or a code like U+2192, 0x2192 or &#8594;. Leave it empty to see everything.',
            },
            {
                title: 'Inspect text',
                body: 'On Inspect text, paste text to list each character with its name, code point, category and block.',
            },
            {
                title: 'Open a character',
                body: 'Open a row to see its HTML, CSS and JavaScript codes and its UTF-8 bytes. The copy button on a row copies that character.',
            },
        ],
        settings: [
            {
                name: 'All categories (Lookup)',
                about: 'Show every character, or only one category: symbols, punctuation, letters, numbers and more.',
            },
        ],
        tips: [
            'Inspect text is a quick way to find invisible characters, like zero-width spaces, hiding in copied text.',
        ],
    },
    'svg-optimizer': {
        intro: 'Make an SVG smaller without changing how it looks, or preview it on different backgrounds.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Optimize makes the file smaller; Preview shows the drawing and its size, viewBox and element count.',
            },
            {
                title: 'Paste or drop',
                body: 'Paste SVG markup on the left, or drop an .svg file there.',
            },
            {
                title: 'Choose what to remove',
                body: 'On Optimize, open Remove in the Your SVG header and select any combination of the six options. The dropdown stays open while you select. Use Decimals to set how many decimal places numbers keep.',
            },
            {
                title: 'Check the drawing',
                body: 'Optimize compares the drawing before and after and says if it changed. Switch Show between Before and After, or open it full screen.',
            },
            {
                title: 'See where the bytes went',
                body: 'The new size, the saving, and how much each step removed, then the optimized markup.',
            },
        ],
        settings: [
            { name: 'Comments (Optimize)', about: 'Removes <!-- … --> comments.' },
            {
                name: 'Metadata (Optimize)',
                about: 'Removes <metadata>, <title> and <desc> that editors add.',
            },
            {
                name: 'Editor data (Optimize)',
                about: 'Removes Inkscape, Illustrator and Sketch attributes.',
            },
            {
                name: 'Empty groups (Optimize)',
                about: 'Removes <g></g> and <defs></defs> with nothing inside.',
            },
            {
                name: 'XML declaration (Optimize)',
                about: 'Removes <?xml … ?>; browsers don’t need it.',
            },
            { name: 'Doctype (Optimize)', about: 'Removes <!DOCTYPE svg …>.' },
            {
                name: 'Decimals (Optimize)',
                about: 'How many decimal places numbers keep, 0 to 8 (2 by default). Fewer is smaller.',
            },
            {
                name: 'Pretty print (Optimize)',
                about: 'Indents the result instead of putting it on one line.',
            },
            {
                name: 'Show (Optimize)',
                about: 'Before or After: which drawing the result shows.',
            },
            {
                name: 'Background (Preview)',
                about: 'Checker (to see transparency), Light or Dark behind the drawing.',
            },
        ],
        tips: [
            'If it says part of the drawing changed, raise Decimals.',
            'Preview saves the drawing as PNG (at least 512px wide) or as SVG.',
        ],
    },
    'web-playground': {
        intro: 'Preview HTML, CSS and JavaScript live, or run JavaScript on its own in an isolated worker.',
        steps: [
            {
                title: 'Pick a task',
                body: 'Playground takes one whole HTML page. Live editor gives HTML, CSS and JavaScript their own tabs and joins them into one page. Run JavaScript shows standalone script output in the console.',
            },
            {
                title: 'Write your code',
                body: 'Type or paste on the left, or drop a file into Playground. In Live editor, switch between HTML, CSS and JavaScript in the bar at the top; a dot marks the tabs that have code. On wide screens the Explorer on the left lists the same three files, Libraries adds a script or stylesheet from a CDN (an https address) to the top of the HTML, and Outline lists the open file’s names: select one to put the caret there. The header shows the file and the name the caret is in; the minimap beside the editor shows the whole file: select a spot in it to jump there. The layout switch at the right of the bar shows code and preview, code only or preview only, and the status bar shows the caret’s line and column.',
            },
            {
                title: 'Watch the preview',
                body: 'The preview updates half a second after you stop typing. Turn off Run as I type in the bar at the top to update only when you press Run.',
            },
            {
                title: 'Read the console',
                body: 'console.log output and errors from your page show under the preview. Clear empties it. The status bar counts errors and warnings, with the language, lines and size of the file you are editing.',
            },
            {
                title: 'Take it with you',
                body: 'The .html button at the right of the bar downloads the whole page as one file.',
            },
        ],
        settings: [
            {
                name: 'Run as I type',
                about: 'On, the preview follows your typing (Reload runs it again). Off, it updates only when you press Run.',
            },
            {
                name: 'HTML · CSS · JavaScript (Live editor)',
                about: 'Which part you are editing: HTML (the body only), CSS or JavaScript.',
            },
        ],
        tips: [
            'The page runs in a sandbox: its scripts can’t reach this site, its storage or cookies.',
            'Your code stays in this browser between visits.',
        ],
    },
    graphql: {
        intro: 'Format, minify and validate GraphQL queries, and send them to an endpoint.',
        steps: [
            {
                title: 'Format or Minify',
                body: 'Paste or drop a query, mutation or schema in Query. Format lays it out the standard way; Minify squeezes it onto as few characters as it can. Both follow your typing.',
            },
            {
                title: 'Validate',
                body: 'Paste a query. On its own only its syntax is checked; paste the schema (SDL) in Schema (optional) and every field, argument, variable and fragment is checked against it.',
            },
            {
                title: 'Request',
                body: 'Type the endpoint and a query, then press Send. Introspect loads the endpoint’s schema, so the query is checked as you type.',
            },
        ],
        settings: [
            { name: 'Query', about: 'The GraphQL document. Format and Minify take schemas too.' },
            {
                name: 'Schema (optional)',
                about: 'Validate: the schema as SDL (type Query { … }). Left empty, only the syntax is checked.',
            },
            {
                name: 'Endpoint',
                about: 'Request: the GraphQL address. The query is sent as a JSON POST from this site’s server, so the endpoint needs no CORS setup.',
            },
            {
                name: 'Variables (JSON)',
                about: 'Request: the query’s variables, as a JSON object.',
            },
            {
                name: 'Headers',
                about: 'Request: extra headers, such as Authorization. Untick a row to leave it out. They are never saved or shared.',
            },
            { name: 'Show', about: 'Request, once you have both: the Response or the Schema.' },
            {
                name: 'Filter',
                about: 'Schema: shows only the types and fields that contain what you type.',
            },
        ],
        tips: [
            'Format drops comments: graphql-js’s printer doesn’t keep them.',
            'Only public addresses can be reached: localhost and private networks are refused.',
            'Save and Share keep the query, variables and response, never the headers.',
        ],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = {
    'sql-diagram': {
        intro: 'Draw tables, primary keys and foreign keys from CREATE TABLE statements.',
        steps: [
            {
                title: 'Paste your schema',
                body: 'Paste or import semicolon-separated CREATE TABLE statements with column definitions and inline or table-level foreign keys.',
            },
            {
                title: 'Inspect the diagram',
                body: 'PK marks primary keys and FK marks foreign keys. Lines connect tables that reference each other.',
            },
            {
                title: 'Export the result',
                body: 'Copy gives Mermaid source. Download offers Mermaid, SVG and PNG.',
            },
        ],
        settings: [],
        tips: [
            'Put foreign keys inside CREATE TABLE. ALTER TABLE constraints and CREATE TABLE AS queries are outside this parser’s scope.',
            'Saved diagrams and links keep the tables, columns and keys used in the diagram. Defaults, comments and other statements are omitted.',
        ],
    },
    'csv-from-excel': {
        intro: 'Open a spreadsheet and get one of its sheets as CSV or JSON. The file is read in your browser and never uploaded.',
        steps: [
            {
                title: 'Drop the file',
                body: 'Drop an .xlsx, .xls or .ods file on Workbook, or use Import to choose a file from your computer or a URL. Files up to 30 MB work.',
            },
            {
                title: 'Pick a sheet',
                body: 'Every sheet is listed with its rows and columns. The first one with values is picked; click another to switch.',
            },
            {
                title: 'Pick CSV or JSON',
                body: 'The format menu in the result’s header picks CSV (shown as a table) or JSON (a list of rows). Copy or Download takes that format.',
            },
        ],
        settings: [
            { name: 'Sheet', about: 'Which sheet of the workbook to convert.' },
            { name: 'Format', about: 'CSV, or JSON with numbers and yes/no kept as such.' },
        ],
        tips: [
            'The first row names the columns; blank names become Column 1, Column 2…',
            'Dates come out as ISO 8601 (2026-01-15), formulas as their last calculated value, and a merged cell’s value sits in its first cell.',
            'Nothing is kept in Library: the input is a file on this device. Copy or download the result instead.',
        ],
    },
    'csv-to-excel': {
        intro: 'Turn CSV into an .xlsx spreadsheet.',
        steps: [
            {
                title: 'Paste the CSV',
                body: 'Paste CSV on the left, or drop a .csv file. The first row names the columns; the delimiter is found by itself.',
            },
            {
                title: 'Check the preview',
                body: 'The table on the right shows the sheet as it will be written.',
            },
            {
                title: 'Download',
                body: 'Download .xlsx saves the workbook, one sheet, named after the file you dropped.',
            },
        ],
        settings: [],
        tips: [
            'Plain numbers (3, 2.5, -12) become numbers Excel can add up; 007 and everything else stay text, so leading zeros survive.',
        ],
    },
    'graphql-request': {
        intro: 'Send a GraphQL query to an endpoint and read the answer, or load its schema.',
        steps: [
            {
                target: 'gql-endpoint',
                title: 'The endpoint',
                body: 'Type the endpoint’s address. Introspect asks it for its schema (it must allow introspection).',
            },
            {
                target: 'gql-send',
                title: 'Send the query',
                body: 'Write the query in the editor and press Send. With a schema loaded, a problem in the query is shown under the editor as you type.',
            },
            {
                target: 'gql-extras',
                title: 'Variables and headers',
                body: 'Variables are a JSON object. Headers (an Authorization token…) are sent with the query and never saved or shared.',
            },
            {
                target: 'gql-response',
                title: 'The answer',
                body: 'The response, with its status and time. After Introspect, Show switches to the schema: every type and its fields, with a Filter.',
            },
        ],
        settings: [
            { name: 'Endpoint', about: 'The GraphQL address (https://…). Public addresses only.' },
            { name: 'Variables (JSON)', about: 'The query’s variables, as a JSON object.' },
            {
                name: 'Headers',
                about: 'Extra headers. Untick a row to leave it out. Never saved or shared.',
            },
            { name: 'Show', about: 'The Response or the Schema, once you have both.' },
            {
                name: 'Filter',
                about: 'Shows only the types and fields that contain what you type.',
            },
        ],
        tips: [
            'The query is sent from this site’s server, so the endpoint needs no CORS setup.',
            'Save and Share keep the endpoint, query, variables and response, never the headers.',
        ],
    },
};
