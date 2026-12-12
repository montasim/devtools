import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

/** JSON, YAML and XML: one shared workspace (input | result), and Compare for two versions. */
export const tools: Partial<Record<ToolId, Guide>> = {
    jq: {
        intro: 'Run jq filters over JSON: pick fields, filter lists and reshape data, with the real jq 1.8 running in your browser.',
        steps: [
            { title: 'Paste the JSON', body: 'Paste or drop JSON in the editor on the left.' },
            {
                title: 'Type a filter',
                body: 'Type a jq filter in the Output toolbar, such as .items[] | .name. The output updates as you type. Use . to show the entire JSON input.',
            },
            {
                title: 'Pick the output',
                body: 'Tick Raw strings for text without quotes, Compact for one result a line, Slurp to read several values as one array, Sort keys to sort objects.',
            },
        ],
        settings: [
            {
                name: 'jq filter',
                about: 'Any jq 1.8 filter: paths, pipes, select, map, group_by, string interpolation and the rest.',
            },
            { name: 'Raw strings', about: 'Strings without their quotes (jq -r).' },
            { name: 'Compact', about: 'Each result on one line (jq -c).' },
            { name: 'Slurp', about: 'Read every JSON value in the input into one array (jq -s).' },
            { name: 'Sort keys', about: 'Sort the keys of every object (jq -S).' },
        ],
        tips: [
            'A filter that runs longer than 2 seconds (an endless repeat) is stopped.',
            'For simple lookups the JSON tool’s Query task takes JSONPath ($.items[*].name).',
        ],
    },
    json: {
        intro: 'Format, check, explore and convert JSON: paste it once, then switch between tasks.',
        steps: [
            {
                title: 'Paste your JSON',
                body: 'Paste or type JSON on the left, or use Import to choose a .json or .txt file or load from a URL. If the dialog recognizes a different format, use its Open in link. If you pasted PDF data, use Import original PDF to open the file from your computer or a URL.',
            },
            {
                title: 'Pick a task',
                body: 'Format, Minify, Validate, Schema, Tree view, Inspect, or a conversion to code types (TypeScript, Go, Rust, Python, Swift, Kotlin, JSON Schema, Zod, C#), YAML, CSV, XML, TOON or an escaped string. Your input stays when you switch.',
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
                title: 'Work with AI',
                body: 'Right-click the input or result to work with its full text. For Gemini and long prompts, the prompt opens in a dialog where you can copy it, open the assistant and paste it into the chat. Hold Shift when right-clicking for the browser’s menu.',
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
                name: 'Type name (Code types)',
                about: 'The name of the top-level type and of the downloaded file. Left empty, it is Root.',
            },
            {
                name: 'Expand · Collapse (Tree view)',
                about: 'Opens or closes every branch at once.',
            },
            {
                name: 'Find key or value (Tree view)',
                about: 'Shows only the branches whose keys or values contain the text, opened and highlighted.',
            },
            {
                name: 'Tree · Raw · Table (Tree view)',
                about: 'The same data as a folding tree, as indented text, or (for a list of records) as a table.',
            },
            {
                name: 'Selected and Query (Tree view)',
                about: 'Select a row to see its JSONPath, type and value on the right, with Copy path. Query runs a JSONPath, such as $..id, against the data and lists the matches. On narrow screens the path shows in the strip.',
            },
            {
                name: 'Ignore key order · Ignore case (Compare)',
                about: 'Keys in a different order, or values that differ only in capitals, don’t count as differences.',
            },
            {
                name: 'List · Side by side (Compare)',
                about: 'List shows each difference with its path; Side by side shows both versions with the lines that differ tinted. The two inputs tint the same lines as you type (red removed, green added, amber changed), the status bar counts each kind, and the ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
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
                body: 'Paste or type YAML on the left, or use Import for a .yaml, .yml, .json or .txt file or a URL. Use From JSON to convert JSON to YAML.',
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
                name: 'Find key or value (Tree view)',
                about: 'Shows only the branches whose keys or values contain the text, opened and highlighted.',
            },
            {
                name: 'Tree · Raw · Table (Tree view)',
                about: 'The same data as a folding tree, as indented text, or (for a list of records) as a table.',
            },
            {
                name: 'Selected and Query (Tree view)',
                about: 'Select a row to see its JSONPath, type and value on the right, with Copy path. Query runs a JSONPath, such as $..id, against the data and lists the matches. On narrow screens the path shows in the strip.',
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
                about: 'List shows each difference with its path; Side by side shows both documents with the lines that differ tinted. The two inputs tint the same lines as you type (red removed, green added, amber changed), the status bar counts each kind, and the ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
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
    toml: {
        intro: 'Tidy, check, explore and compare TOML (1.0), and convert it to and from JSON.',
        steps: [
            {
                title: 'Paste your TOML',
                body: 'Paste or type TOML on the left, or use Import for a .toml or .txt file or a URL. From JSON takes JSON instead.',
            },
            {
                title: 'Pick a task',
                body: 'Format lays it out the standard way. Validate checks the syntax, Tree view lets you browse the tables, To JSON and From JSON convert.',
            },
            {
                title: 'Fix errors in place',
                body: 'A mistake is shown with its line and a plain hint, such as a key defined twice or text without quotes.',
            },
            {
                title: 'Compare two versions',
                body: 'Switch to Compare in the task bar and paste the original and the changed version. Differences are listed by key path.',
            },
        ],
        settings: [
            { name: 'Indent (To JSON)', about: '2 or 4 spaces, or Tab.' },
            {
                name: 'Expand · Collapse (Tree view)',
                about: 'Opens or closes every branch at once.',
            },
            {
                name: 'Find key or value (Tree view)',
                about: 'Shows only the branches whose keys or values contain the text, opened and highlighted.',
            },
            {
                name: 'Tree · Raw · Table (Tree view)',
                about: 'The same data as a folding tree, as indented text, or (for a list of records) as a table.',
            },
            {
                name: 'Selected and Query (Tree view)',
                about: 'Select a row to see its JSONPath, type and value on the right, with Copy path. Query runs a JSONPath, such as $..id, against the data and lists the matches. On narrow screens the path shows in the strip.',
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
                about: 'List shows each difference with its path; Side by side shows both documents with the lines that differ tinted. The two inputs tint the same lines as you type (red removed, green added, amber changed), the status bar counts each kind, and the ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
            },
        ],
        tips: [
            'Format writes the document again from its values, so comments are not kept.',
            'Dates stay dates in Format and become ISO text in JSON.',
            'TOML has no null: From JSON leaves null values out and says how many.',
        ],
    },
    env: {
        intro: 'Check .env files for duplicate names, empty values and broken lines, tidy them, compare two, and convert them to and from JSON.',
        steps: [
            {
                title: 'Paste your .env file',
                body: 'Paste or type it on the left, or use Import for a .env, .env.example or .txt file. From JSON takes a flat JSON object instead.',
            },
            {
                title: 'Check it',
                body: 'Check lists names set more than once (the last one wins), empty values, and ${VAR}s the file doesn’t set. A line it can’t read is shown with its number and a hint.',
            },
            {
                title: 'Tidy or convert',
                body: 'Format puts one NAME=value on each line and keeps your values, quotes and comments. To JSON and From JSON convert.',
            },
            {
                title: 'Compare two versions',
                body: 'Switch to Compare to see which names were added or removed and which values changed, say between .env.example and .env.',
            },
        ],
        settings: [
            { name: 'Indent (To JSON)', about: '2 or 4 spaces, or Tab.' },
            {
                name: 'Ignore key order (Compare)',
                about: 'On, the same names in a different order are not a difference. Off, they show as Reordered.',
            },
            {
                name: 'Ignore case (Compare)',
                about: 'Values that differ only in capitals count as the same.',
            },
            {
                name: 'List · Side by side (Compare)',
                about: 'List shows each difference by name; Side by side shows both files with the lines that differ tinted. The two inputs tint the same lines as you type (red removed, green added, amber changed), the status bar counts each kind, and the ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
            },
            {
                name: 'Include the values (Save, Share)',
                about: 'Off by default: what is saved, shared or emailed keeps the names and replaces every value with ••••. Recent never keeps the values.',
            },
        ],
        tips: [
            'Quotes work as in dotenv: "double" allows \\n and other escapes and can span lines, \'single\' is taken as written.',
            '${VAR} is shown as written, never filled in.',
            'Everything runs in your browser; nothing is sent anywhere until you save or share.',
        ],
    },
    xml: {
        intro: 'Format, minify, check, explore and compare XML, and turn it into JSON.',
        steps: [
            {
                title: 'Paste your XML',
                body: 'Paste or type XML on the left, or use Import for a local XML document, such as an Atom feed or XSD schema, or a URL.',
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
                name: 'Find key or value (Tree view)',
                about: 'Shows only the branches whose keys or values contain the text, opened and highlighted.',
            },
            {
                name: 'Tree · Raw · Table (Tree view)',
                about: 'The same data as a folding tree, as indented text, or (for a list of records) as a table.',
            },
            {
                name: 'Selected and Query (Tree view)',
                about: 'Select a row to see its JSONPath, type and value on the right, with Copy path. Query runs a JSONPath, such as $..id, against the data and lists the matches. On narrow screens the path shows in the strip.',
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
                about: 'List shows each difference with its path; Side by side shows both documents, formatted, with the lines that differ tinted. The two inputs tint the same lines as you type (red removed, green added, amber changed), the status bar counts each kind, and the ↑ ↓ buttons in the bar step through the changes and say which one you are on.',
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
                body: 'Choose an Example language, then copy the call or open it full screen. Set DEVTOOLS_API_KEY in your environment first. The JavaScript and TypeScript examples use Node.js.',
            },
            {
                target: 'japi-tabs',
                title: 'Read and edit the request',
                body: 'Edit or copy the current request in Body, see field types and defaults in Parameters, or open and copy the JSON Schema in Schema. The full screen button works in all three tabs.',
            },
            {
                target: 'japi-try',
                title: 'Send it with your key',
                body: 'Paste your API key and press Send (or Ctrl+Enter in the body). The key is used for this request only: it is not saved, shared or kept after you leave.',
            },
            {
                target: 'japi-response',
                title: 'Read the response',
                body: 'Response shows the full reply, Output shows the result in its own format, Raw shows what ?raw returns, and Schema describes the reply. After a call, the header shows the status, time and calls left. Use the full screen button to expand this panel and Esc to return.',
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
                name: 'Example language',
                about: 'Select a language or command-line client. The example uses the selected task’s sample body and reads the key from DEVTOOLS_API_KEY.',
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
    'json-code': {
        intro: 'Generate TypeScript, Go, Rust, Python, Swift, Kotlin, JSON Schema, Zod or C# from your JSON.',
        steps: [
            {
                title: 'Paste the JSON',
                body: 'Paste or drop JSON on the left: an object, or a list of them.',
            },
            {
                title: 'Pick a language',
                body: 'Choose Language and enter a Type name in the result header.',
            },
            {
                title: 'Copy or download',
                body: 'Copy the code, or download it as a file named after the type.',
            },
        ],
        settings: [
            {
                name: 'Language',
                about: 'TypeScript, Go, Rust, Python, Swift, Kotlin, JSON Schema, Zod or C#.',
            },
            {
                name: 'Declaration and Readonly',
                about: 'TypeScript can use an interface or type alias with readonly fields.',
            },
            { name: 'Python model', about: 'Choose a dataclass or Pydantic model.' },
            {
                name: 'Type name',
                about: 'The name of the top-level type and of the downloaded file. Left empty, it is Root. A top-level list gets an item type (RootItem) and the list itself.',
            },
        ],
        tips: [
            'The objects in a list are merged: a key missing from some items becomes optional, and a null makes a field nullable (a pointer in Go, Optional in Python, Option in Rust, ? in C#).',
            'TypeScript and JSON Schema represent mixed values as unions. Targets without a matching union can use a general JSON value type.',
            'Keys that aren’t valid names keep their JSON name through a tag or attribute (json:"first-name", rename, JsonPropertyName); Python notes it in a comment.',
            'Identical shapes share one type, so a repeated address is written once.',
        ],
    },
    'json-query': {
        intro: 'Find values in JSON with a JSONPath query: each match is listed with its path.',
        steps: [
            { title: 'Paste the JSON', body: 'Paste or drop JSON on the left.' },
            {
                title: 'Type the query',
                body: 'Type a JSONPath in the result header, starting with $. The matches update as you type.',
            },
            {
                title: 'Copy the matches',
                body: 'Copy and Download give every matched value as a JSON array.',
            },
        ],
        settings: [
            {
                name: 'JSONPath',
                about: "$ is the whole document; .key or ['key'] a key; [0] or [-1] an item; [*] or .* everything; ..key at any depth; [1:3] a slice; [0,2] several; [?(@.price < 10 && @.tags)] a filter with == != < <= > >= && || !.",
            },
        ],
        tips: [
            'Names are case-sensitive.',
            'At most 300 matches are shown; Copy keeps them all.',
            'For reshaping data, use the jq tool.',
        ],
    },
    'jq-api': apiGuide({
        page: 'jq',
        tool: 'jq',
        tasks: 'Run',
        validate:
            'A filter jq can’t read, or one that fails on the input, is answered with 422 and jq’s own message. Filters are stopped after 2 seconds.',
    }),
    'json-api': apiGuide({
        page: 'JSON',
        tool: 'json',
        tasks: 'Format, Minify, Validate, Compare, Schema, Tree view, Inspect, TypeScript, Code types, YAML, CSV, XML, TOON and the string tasks',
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
    'toml-api': apiGuide({
        page: 'TOML',
        tool: 'toml',
        tasks: 'Format, Validate, Tree view, To JSON, From JSON and Compare',
        validate:
            'Validate answers broken TOML with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
    }),
    'env-api': apiGuide({
        page: '.env',
        tool: 'env',
        tasks: 'Check, Format, To JSON, From JSON and Compare',
        validate:
            'Check answers a file it can’t read with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
    }),
    'stats-api': apiGuide({
        page: 'Statistics',
        tool: 'statistics',
        tasks: 'Summary, standard deviation and percentile',
        validate:
            'Send a string of numbers separated by commas, semicolons, spaces or line breaks.',
    }),
    'csv-api': apiGuide({
        page: 'CSV',
        tool: 'csv',
        tasks: 'Table view, Studio, analysis, charts, cleaning, sorting, validation, conversions and comparison',
        validate:
            'The delimiter is found by itself; set options.delimiter when a file is read wrongly. Validate answers unreadable CSV with 200 and valid: false. From Excel takes the file as base64 (up to 3 MB); To Excel answers with base64, or the file itself with ?raw=1.',
    }),
    'mail-headers-api': apiGuide({
        page: 'Email header analyzer',
        tool: 'email-headers',
        tasks: 'Analyze email headers',
        validate:
            'Send raw headers as input, up to 200,000 characters. The result contains relay timing and reported authentication, with no original body or header values.',
    }),
    'svg-css-api': apiGuide({
        page: 'SVG to CSS',
        tool: 'svg-optimizer',
        tasks: 'SVG to CSS',
        validate: 'Invalid inputs return a readable error.',
    }),
    'check-api': apiGuide({
        page: 'Checksum',
        tool: 'checksum',
        tasks: 'CRC checksum and Luhn check digit',
        validate: 'Invalid inputs return a readable error.',
    }),
    'asn-api': apiGuide({
        page: 'ASN.1 inspector',
        tool: 'asn1',
        tasks: 'Inspect ASN.1',
        validate: 'Invalid inputs return a readable error.',
    }),
    'mermaid-api': apiGuide({
        page: 'Mermaid renderer',
        tool: 'mermaid',
        tasks: 'Inspect Mermaid flowchart',
        validate: 'Invalid inputs return a readable error.',
    }),
    'db-diagram-api': apiGuide({
        page: 'DB diagram',
        tool: 'db-diagram',
        tasks: 'Convert a database diagram',
        validate: 'Invalid inputs return a readable error.',
    }),
    'token-api': apiGuide({
        page: 'Token counter',
        tool: 'token-counter',
        tasks: 'Count tokens',
        validate:
            'Send up to 200,000 characters. The optional context and expectedOutput settings calculate context usage. Claude, Gemini and Llama counts are estimates.',
    }),
    'redactor-api': apiGuide({
        page: 'Secret & PII redactor',
        tool: 'redactor',
        tasks: 'Redact',
        validate:
            'Send a string in input. Set style to mask or placeholder, and personalData to include phone and card patterns. The result contains only redacted text and a count. The Redact tab keeps the restore map locally.',
    }),
    'sql-api': apiGuide({
        page: 'SQL',
        tool: 'sql',
        tasks: 'Format, Minify, Escape, Unescape, Compare and ER diagram',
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
        tasks: 'Generate, Mock CSV and Library',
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
    'random-values-api': apiGuide({
        page: 'Random values',
        tool: 'random-values',
        tasks: 'Random string, random hex, secret key and PIN generation',
        validate:
            'Choose a length from 1 to 1,024. A custom character set needs at least two distinct characters.',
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
        page: 'SSH & RSA keys',
        tool: 'rsa-key',
        tasks: 'SSH and RSA',
        validate:
            'The key pair is made on the server for the call and not kept. Store the private key safely: it is left out of what you save or share.',
    }),
    'jwt-api': apiGuide({
        page: 'JWT',
        tool: 'jwt',
        tasks: 'Decode, Verify and Sign',
        validate:
            'Decode never checks the signature: use verify with the secret or public key. A token that isn’t three base64url parts is answered with 422.',
    }),
    'encrypt-api': apiGuide({
        page: 'Encrypt / decrypt',
        tool: 'encrypt',
        tasks: 'Encrypt and Decrypt',
        validate:
            'Send password or key in options. They travel to the server with the call and are used only for it: never stored or logged. To keep the password off the server entirely, use the page, which works in your browser. A wrong password is answered with 422.',
    }),
    'totp-api': apiGuide({
        page: 'TOTP / 2FA',
        tool: 'totp',
        tasks: 'Code and Setup',
        validate:
            'Send the base32 secret as input; time is Unix seconds (now when left out). Setup’s reply holds a secret, so it is never saved.',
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
    'semver-api': apiGuide({
        page: 'Semver',
        tool: 'semver',
        tasks: 'Check a version, Sort versions and Bump',
        validate:
            'Versions are major.minor.patch with an optional pre-release and build (a leading v is fine). A version or range that can’t be read is answered with 422.',
    }),
    'project-files-api': apiGuide({
        page: '.gitignore & license',
        tool: 'project-files',
        tasks: '.gitignore, the template list and License',
        validate:
            'Template ids come from the templates call; an unknown one is answered with 422 naming it. A license id that isn’t offered, or a year that isn’t one, is a 400.',
    }),
    'binary-api': apiGuide({
        page: 'MessagePack, CBOR & Protobuf',
        tool: 'binary',
        tasks: 'MessagePack → JSON, JSON → MessagePack, CBOR → JSON, JSON → CBOR and Protobuf → JSON',
        validate:
            'Send bytes as hex or base64 text (options.as forces one); encoders take JSON and answer with hex and base64, or the file itself with ?raw=1. Bytes that end early or don’t follow the format are answered with 422 saying where.',
    }),
    'docker-api': apiGuide({
        page: 'Docker run ↔ Compose',
        tool: 'docker',
        tasks: 'Run → Compose and Compose → run',
        validate:
            'Send the commands or the compose file as text. No docker run found, an unclosed quote or YAML that can’t be read is answered with 422; what didn’t carry over comes back in notes.',
    }),
    'chmod-api': apiGuide({
        page: 'chmod calculator',
        tool: 'chmod',
        tasks: 'Convert',
        validate: 'Send digits (755) or letters (rwxr-xr-x); anything else is answered with 422.',
    }),
    'html-head-api': apiGuide({
        page: 'HTML head generator',
        tool: 'html-head',
        tasks: 'Generate HTML head',
        validate:
            'Send options.title. For Open Graph, set options.social to true and include absolute canonical and image URLs. The result has an output HTML string.',
    }),
    'lorem-api': apiGuide({
        page: 'Lorem ipsum',
        tool: 'lorem',
        tasks: 'Generate',
        validate: 'Send a seed to get the same text every time; without one the text is random.',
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
    'js-api': apiGuide({
        page: 'JavaScript',
        tool: 'javascript',
        tasks: 'Format, Minify, Validate and Compare',
        validate:
            'Validate always answers 200: valid is false and error gives the line, column and a hint. Minify answers 422 for code that doesn’t parse, TypeScript included. Compare takes a and b.',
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
        tasks: 'Change case, Clean up, AI text cleaner and Compare',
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
    'ssl-api': apiGuide({
        page: 'SSL/TLS checker',
        tool: 'ssl',
        tasks: 'Check',
        validate: 'Only public hosts are checked. ?raw=pem gives the chain as PEM.',
    }),
    'whois-api': apiGuide({
        page: 'WHOIS lookup',
        tool: 'whois',
        tasks: 'Lookup',
        validate:
            'status is found, not-found or no-rdap. ?raw=rdap gives the registry’s own RDAP answer.',
    }),
    'og-api': apiGuide({
        page: 'Link preview',
        tool: 'og',
        tasks: 'Preview',
        validate:
            'Only public addresses are fetched. A page that answers 4xx or 5xx, or isn’t HTML, is an error.',
    }),
    'graphql-api': apiGuide({
        page: 'GraphQL',
        tool: 'graphql',
        tasks: 'Format, Minify, Validate, Request and Introspect',
        validate:
            'Validate answers a query with problems (valid: false); a schema that can’t be read is a 422. Request and Introspect reach public endpoints only and take no headers: call an endpoint that needs a token yourself.',
    }),
    'robots-api': apiGuide({
        page: 'robots.txt & sitemap',
        tool: 'robots',
        tasks: 'Test robots.txt, Fetch and test, and Check a sitemap',
        validate:
            'Test robots.txt needs no network: it reads the text you send. The others fetch public addresses only.',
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
        tasks: 'Parse, Security check and CSP',
        validate:
            'The first line may be a request or status line. Only responses get security findings, each with the header to add. Security check fetches from this server, public addresses only; CSP check and CSP build take a policy or its directives.',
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
        tasks: 'Convert, Now, Date difference and Add to a date',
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
        tasks: 'Data size, time units, time zones, and metric or customary measurements',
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
    'social-api': apiGuide({
        page: 'Social tools',
        tool: 'social',
        tasks: 'Character counter, caption and line break formatting, hashtags, threads, URL cleaning and UTM links',
        validate:
            'Send text or an HTTP(S) URL as input. UTM links also need a source, medium and campaign.',
    }),
    'design-api': apiGuide({
        page: 'Design tools',
        tool: 'design',
        tasks: 'CSS generators, design calculators, palette simulation, SVG inspection and generated SVG assets',
        validate:
            'Options use the same ranges and defaults as the workspace. SVG inspection and code screenshots also accept source text.',
    }),
    'media-api': apiGuide({
        page: 'Media tools',
        tool: 'media',
        tasks: 'Tone, noise, sweep, binaural beats, DTMF and metronome',
        validate: 'Send generator settings in options. Use ?raw=1 to download the generated WAV.',
    }),
    'math-tools-api': apiGuide({
        page: 'Math calculators',
        tool: 'math-tools',
        tasks: 'Scientific expressions, percentages, ratios, averages, primes, integers and fractions',
        validate:
            'Set the calculator fields in options. Scientific expressions use named math functions such as sin or root.',
    }),
    'money-tools-api': apiGuide({
        page: 'Finance calculators',
        tool: 'money-tools',
        tasks: 'Loans, interest, savings, taxes, pay, and returns',
        validate:
            'Send amounts, rates and terms in options. For calculations with a schedule, select CSV or use ?raw=csv.',
    }),
    'daily-tools-api': apiGuide({
        page: 'Everyday utilities',
        tool: 'daily-tools',
        tasks: 'Calendar calculations, random values, number words, energy and pace',
        validate:
            'Send calculator fields in options. Calendar dates use YYYY-MM-DD and Relative Time accepts an ISO datetime in UTC.',
    }),
    'barcode-api': apiGuide({
        page: 'Barcodes',
        tool: 'barcode',
        tasks: 'Code 128, Code 39, EAN-8, EAN-13 and UPC-A',
        validate:
            'Set the format and value in options. Retail formats accept digits with an optional check digit. Use ?raw=1 for SVG.',
    }),
    'business-calculators-api': apiGuide({
        page: 'Business calculators',
        tool: 'business-calculators',
        tasks: 'Margin, markup, break-even, revenue, commission, ROAS, conversion rate, CTR, CPM and CPC',
        validate:
            'Send the calculator fields in options. Revenue projections also support ?raw=csv.',
    }),
    'business-documents-api': apiGuide({
        page: 'Business documents',
        tool: 'business-documents',
        tasks: 'Invoices, receipts, quotes, bills, expense reports, packing slips, timesheets, purchase orders, proforma invoices and credit notes',
        validate:
            'Send details and items in options.document. Use ?raw=1 for PDF when the PDF font supports the text, or ?raw=html for printable HTML in any language.',
    }),
    'text-bytes-api': apiGuide({
        page: 'Text encodings',
        tool: 'text-bytes',
        tasks: 'Hex, Binary, ASCII codes, Octal, Unicode escapes, Code points, Base32, ROT13 and Morse',
        validate:
            'Send text or encoded data as input. Set Direction to Decode where the task supports both directions.',
    }),
    'color-api': apiGuide({
        page: 'Color',
        tool: 'color',
        tasks: 'Convert and Palette',
        validate:
            'Enter a HEX, RGB, HSL, HSV or OKLCH color. A color that can’t be read is answered with 422.',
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
