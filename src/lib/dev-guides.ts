import type { LiveTextSetup } from '@/components/page-types/live-text-page';

type Guide = { steps: string[]; tip?: string };
type Row = [resultTitle: string, hint: string, steps: string[], tip?: string];

const WAITING: Record<string, string> = {
    'User agent': 'What the User-Agent says will appear here',
    Headers: 'What each header does will appear here',
    Check: 'The check of the file will appear here',
    Hashes: 'The hashes will appear here',
    Rows: 'The rows will appear here as a table',
    Columns: 'What each column holds will appear here',
    'Clean rows': 'The clean rows will appear here as a table',
    Problems: 'Any problems will appear here',
    'Query plan': 'The steps of the plan will appear here',
    'Test data': 'The rows will appear here',
    Changes: 'The changes will appear here',
    Matches: 'What the path matches will appear here',
    'Missing values': 'The missing values will appear here',
};

const ENCODE = 'Set Direction to Decode to turn the codes back into text';
const COPY = 'Copy the result, or download it from the task bar';

const ROWS: Record<string, Row> = {
    'csv-studio': [
        'Rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a .csv or .tsv file; the first line is the column names',
            'Clean them: Trim spaces, Drop empty, Deduplicate, Normalize, Rename columns or Clean split',
            'Sort and filter by typing a column name in Sort by and Filter by',
            'Set View to profile to see what each column holds, or to chart to draw it',
            'Download the rows as CSV, TSV or JSON, or the chart as SVG or PNG',
        ],
        'the steps run in this order: clean, filter, sort, then profile or chart.',
    ],
    'csv-viewer': [
        'Table',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a .csv or .tsv file',
            'Read them as a table; Find in the side panel keeps only the rows that hold a word',
            'Pick the Delimiter when auto reads the columns wrong',
        ],
        'Wrap lines shows long values in full.',
    ],
    'csv-analyzer': [
        'Columns',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Each line describes a column: its type, how much is filled, how many different values and the most common ones, the lowest and the highest, text lengths, and for numbers the mean, the standard deviation and the outliers',
            'Type words such as N/A or null in Missing markers to count them as missing',
        ],
        'a column is a category when few values repeat many times.',
    ],
    'csv-cleaner': [
        'Clean rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Turn on what you need: Trim spaces, Drop empty, Deduplicate',
            'Normalize writes values in one form; type a Column to change only that one',
            'Rename columns takes old=new pairs, separated by commas',
            'Clean split cuts Column at the text in Split on',
        ],
        'dates such as 3/4/2026 are read in the order the column shows; set Date order when it can’t tell.',
    ],
    'csv-charts': [
        'Chart',
        'Paste CSV with a column of numbers, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Pick the Chart type',
            'Type column names in Chart X and Chart Y, or leave them empty to let the page choose',
            'Download the chart as PNG or SVG',
        ],
        'bar and pie charts add up the numbers of each group.',
    ],
    'chart-generator': [
        'Chart',
        'Type your numbers in the table, or paste or open one',
        [
            'Type the names in the first row and column of the table, and the numbers beside them. Or paste cells from a spreadsheet, or open a file',
            'Pick the Chart type. For a few columns, type their names in Value columns; empty draws every number column, up to 8',
            'Repeated labels says what to do when a label appears more than once: Sum, Average, Count or Keep',
            'Add a Title and axis names, and set the Legend, Own colors, Background and Shape',
            'Point at the chart to read a value, or choose a name in the legend to hide it',
            'Download a PNG, a web page with the live chart, or the Chart.js config. Set View to Code to copy the config',
        ],
        'type a column’s name in Draw as lines to show it as a line over the bars, such as a target.',
    ],
    'duplicate-row-finder': [
        'Rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'With Deduplicate on you get the rows without the repeats',
            'Turn it off to list each repeat with its line and the line it copies',
            'Type names in Compare columns to judge rows by those only, and pick which one to Keep',
        ],
        'rows are the same only when every compared value matches exactly; Ignore case and spaces loosens that.',
    ],
    'missing-value-analyzer': [
        'Missing values',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Read how many values each column misses, their share and their lines',
            'Type words such as N/A, null or - in Missing markers to count them too',
        ],
    ],
    'csv-column-splitter': [
        'Rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Type the name of the Column to split',
            'Type the text to cut at in Split on; it starts as a space',
            'Name the new columns with Split prefix, and turn on Keep original to keep the old one',
        ],
    ],
    'csv-column-merger': [
        'Rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Type the columns to join in Merge columns, separated by commas and in the order you want',
            'Set the Merge name and the Separator that goes between the values',
            'Turn on Keep source columns to keep the old ones too',
        ],
    ],
    'sort-and-filter-data': [
        'Rows',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Type a column in Sort by; Descending puts the highest first, and Then by orders the rows that are equal',
            'Type a column in Filter by, pick the Filter and type the Filter text, such as 10 to 20 for Between',
            'Set a Row limit to keep only the first rows; 0 keeps them all',
            COPY,
        ],
        'numbers sort as numbers, and empty values always go last.',
    ],
    'csv-validator': [
        'Problems',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Each problem shows its line, its column and what is wrong',
            'Fix it in Input; the list updates as you type',
        ],
        'a value has the wrong type when at least 8 in 10 values of its column are numbers, dates or email addresses and it is not.',
    ],
    'csv-to-json': [
        'JSON',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input; the first line gives the names',
            'Pick the Delimiter when auto reads the columns wrong',
            COPY,
        ],
        'a column becomes numbers or true/false only when every value fits, so codes such as 007 stay text.',
    ],
    'csv-to-parquet': [
        'Columns',
        'Paste CSV or a JSON list of objects, or open a file',
        [
            'Paste the rows in Input; the first line of CSV gives the names, and a JSON list gives one row per object',
            'Check the type of each column and how many of its values are missing',
            'Set Column types to As text to keep every column as text',
            'Download the .parquet file from the task bar',
        ],
        'a column gets a type only when every value fits, so codes such as 007 stay text. Empty cells become nulls.',
    ],
    'json-to-csv': [
        'CSV',
        'Paste a JSON list of objects, or open a file',
        [
            'Paste a list of objects in Input; an object that holds one such list works too',
            'Every key becomes a column, and nested ones get names such as address.city',
            COPY,
        ],
        'lists inside a row are kept as JSON text.',
    ],
    'tsv-to-csv': [
        'CSV',
        'Paste tab-separated rows, or cells copied from a spreadsheet',
        ['Copy cells in a spreadsheet and paste them in Input, or open a .tsv file', COPY],
        'values that hold a comma are put in quotes.',
    ],
    'csv-to-tsv': [
        'TSV',
        'Paste CSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Copy the result and paste it into a spreadsheet: each value lands in its own cell',
        ],
    ],
    'csv-delimiter-converter': [
        'Converted',
        'Paste CSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Pick the Output delimiter',
            'Trim spaces cleans each value; Line endings crlf suits older Windows programs',
            COPY,
        ],
        'values that hold the new delimiter are put in quotes.',
    ],
    'json-schema-generator': [
        'Schema',
        'Paste JSON, or open a file',
        [
            'Paste an example in Input to get its JSON Schema (draft 2020-12)',
            'With a list, every item is read: a key is required only when all of them have it',
            'To check JSON, set Mode to check and paste the schema in Schema to check against',
        ],
        'the check names each problem with its path; keywords it doesn’t know are listed as not checked.',
    ],
    'yaml-to-json': [
        'Converted',
        'Paste YAML or JSON, or open a file',
        ['Pick the Direction', 'Paste the document in Input, or open a file', COPY],
        'comments are lost: JSON has no place for them.',
    ],
    'json-minifier': [
        'Minified',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'The status bar shows how much smaller it is',
            COPY,
        ],
        'numbers and text stay exactly as you wrote them.',
    ],
    'json-sort-keys': [
        'Sorted',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'The keys of every object are sorted A to Z; lists keep their order',
            COPY,
        ],
    ],
    'json-flatten': [
        'Flat JSON',
        'Paste nested JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'Each value gets its whole path as the key, such as user.roles.0',
            COPY,
        ],
        'a dot inside a key is written as \\. so JSON Unflatten can undo it.',
    ],
    'json-unflatten': [
        'Nested JSON',
        'Paste JSON with keys such as user.name',
        [
            'Paste one flat object in Input',
            'Keys are cut at each dot; keys that are 0, 1, 2… become a list',
            COPY,
        ],
    ],
    'json-escape': [
        'Escaped',
        'Paste JSON or any text',
        ['Paste the text in Input', 'Copy the quoted string into your JSON or code'],
    ],
    'json-unescape': [
        'Unescaped',
        'Paste an escaped string',
        ['Paste the string in Input, with or without its quotes', COPY],
    ],
    'json-to-typescript': [
        'TypeScript',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'Type the name of the outer type in Root name',
            COPY,
        ],
        'give a list with several items: keys that some of them miss become optional.',
    ],
    'csv-to-sql-insert': [
        'SQL',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a file',
            'Type the Table name and pick the Dialect',
            'Turn on Create table to get the table too, and set how many rows go in each statement with Batch size',
            COPY,
        ],
        'turn Infer types off to write every value as text.',
    ],
    'json-to-sql-insert': [
        'SQL',
        'Paste a JSON list of objects, or open a file',
        [
            'Paste the list in Input, or open a file',
            'Type the Table name and pick the Dialect',
            'Set Create table and Batch size',
            COPY,
        ],
        'nested objects and lists are stored as JSON text.',
    ],
    'json-studio': [
        'Formatted',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'Set the Indent, and turn on Sort keys to order them A to Z',
            'Turn on Repair to remove comments and trailing commas, and to fix quotes, bare keys and words such as None',
            'A mistake shows its line, its column and how to fix it',
            COPY,
        ],
        'numbers keep their exact digits, however long.',
    ],
    'json-validator': [
        'Check',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'Read the line and column of the first mistake, or what the document holds',
            'Repeated keys are listed: they are allowed, but most readers keep only the last one',
        ],
    ],
    'json-viewer': [
        'Tree',
        'Paste JSON, or open a file',
        [
            'Paste JSON in Input, or open a file',
            'Click an arrow to fold a part; Tree in the settings folds or opens all of it',
            'Click a line to see its path and copy it',
            'Type in Find to list only the keys and values that match',
        ],
        'the arrow keys move through the tree and fold it.',
    ],
    'toml-formatter': [
        'Result',
        'Paste TOML, or open a file',
        [
            'Paste TOML in Input, or open a file such as Cargo.toml',
            'Set Output to JSON to convert it',
            COPY,
        ],
        'comments are not kept.',
    ],
    'jsonpath-tester': [
        'Matches',
        'Paste JSON, then type a JSONPath',
        [
            'Paste JSON in Input, or open a file',
            'Type the path in JSONPath: $.items[*].name, $..id or $.items[?(@.price > 10)]',
            'Set Show to paths to see where each match is',
        ],
    ],
    'jq-playground': [
        'Output',
        'Paste JSON, then type a filter',
        [
            'Paste JSON in Input, or open a file',
            'Type the filter in jq filter, such as .items[] | select(.price > 10) | .name',
            'Turn on Raw text, Compact, Slurp or Sort keys: they are the jq flags -r, -c, -s and -S',
        ],
        'this is jq 1.8 itself, running on your device. A filter that runs over 5 seconds is stopped.',
    ],
    'svg-optimizer': [
        'Smaller SVG',
        'Paste SVG code, or open an .svg file',
        [
            'Paste the SVG in Input, or open a file',
            'Set Decimals: fewer is smaller, 2 is safe for most icons',
            'Turn off what you want to keep, such as Remove metadata, which also takes out the title',
            'Compare Before and After in Picture',
        ],
        'check drawings with very fine detail after rounding.',
    ],
    'spam-words': [
        'Spam words',
        'Paste the email or message',
        [
            'Paste the email or message in Input, with its subject line',
            'Read the risk and the phrases found, grouped by what filters see in them',
            'Reword the phrases that matter most and watch the risk change',
        ],
        'filters also weigh the sender, the links and past complaints, so a low risk is not a promise.',
    ],
    'jwt-decoder': [
        'Decoded',
        'Paste a token',
        [
            'Paste the token in Input; “Bearer ” in front is fine',
            'Read the header, the claims and when it was issued and expires',
            'To check the signature, put the shared secret, public key (PEM) or JWK in Secret or public key',
        ],
        'decoding needs no key, so never put anything private in a token. The key you type is never saved, and shared or emailed only if you turn on Include secrets.',
    ],
    'token-inspector': [
        'Report',
        'Paste a token',
        [
            'Paste the token in Input; “Bearer ” in front is fine',
            'Read whether it still works, who issued it, who it is for and how long it lasts',
            'Go through the checks: they point out what makes a token risky',
        ],
        'it doesn’t check the signature. Use JWT decoder with the secret or public key for that.',
    ],
    'base64-encoder': [
        'Base64',
        'Paste or type text',
        ['Paste or type the text in Input', 'Turn on URL-safe for links and tokens', COPY],
        'Base64 is a way to write bytes, not encryption: anyone can read it back.',
    ],
    'base64-decoder': [
        'Text',
        'Paste Base64',
        [
            'Paste Base64 in Input: the usual kind, URL-safe, with or without = at the end, or a data: link',
            'Read the text; bytes that aren’t text show a message instead of garbled characters',
        ],
    ],
    'url-encoder': [
        'Encoded',
        'Paste or type text or a link',
        [
            'Paste or type the text in Input',
            'Pick Component for one value in a link, or Full URL to keep : / ? & and # working',
            COPY,
        ],
    ],
    'url-decoder': [
        'Decoded',
        'Paste text with % codes',
        [
            'Paste the text in Input',
            'Turn on Read + as a space for values that came from a form or a query string',
        ],
    ],
    'html-encoder': [
        'Encoded',
        'Paste or type text',
        [
            'Paste or type the text in Input',
            'Pick Named for &lt; and &copy;, or Decimal or Hex for number codes',
            COPY,
        ],
    ],
    'html-decoder': [
        'Text',
        'Paste text with HTML entities',
        ['Paste the text in Input', 'Named, decimal and hex entities all become characters'],
        'all 2,231 named entities of the HTML standard are known.',
    ],
    'hash-generator': [
        'Hashes',
        'Paste or type text',
        [
            'Paste or type the text in Input: MD5, SHA-1, SHA-256, SHA-384 and SHA-512 appear together',
            'Pick Hex or Base64 in Format, and Uppercase if you need it',
            'Paste a hash in Hash to compare with to see which one it matches',
            'Type an HMAC secret to sign the text instead of only hashing it',
        ],
        'the text is hashed as UTF-8, and the secret is never saved, and shared only if you turn on Include secrets. MD5 and SHA-1 are only for old checksums, and none of these is right for storing passwords.',
    ],
    'sql-checker': [
        'Check',
        'Paste SQL',
        [
            'Paste one or more statements in Input',
            'Pick your database in Dialect so its quotes and comments are read correctly',
            'Read the list: ✗ is a mistake, ⚠ is a likely one and • is a tip, each with its line and column',
            'Turn off Show tips to see only mistakes and warnings',
        ],
        'nothing is run and no database is asked, so it can’t tell whether a table or column exists.',
    ],
    'docker-checker': [
        'Problems',
        'Paste a Compose file or a Dockerfile',
        [
            'Paste your Compose file, or a Dockerfile alone. The Dockerfile and .env tabs take the other files',
            'Or drop the files one at a time: each one opens in its own tab by its name',
            'Read the list. Choose a line to jump to its place in the file',
            'Set View to Service map to see which service waits for which, and in what order they start',
            'Turn off Show tips to see only mistakes and risks',
        ],
        'Save to Library keeps the list, not your files, and a link holds the files only if you turn on Include secrets. Nothing is built or started.',
    ],
    'kubernetes-checker': [
        'Problems',
        'Paste Kubernetes YAML',
        [
            'Paste your YAML in Files, or open a file. Many objects can be in one, with --- between them',
            'Read the list, worst first. Choose a line to jump to its place',
            'Set View to Map to see which object starts, reaches or uses which, or to Resources to add up CPU and memory',
            'Paste the version that runs now in the Earlier version tab and set View to Changes to see what would change',
            'Turn off Show tips to see only mistakes and risks',
        ],
        'for a Helm chart, run helm template first and paste what it prints.',
    ],
    'database-studio': [
        'Rows',
        'Write SQL, or open a file',
        [
            'Pick SQLite or PostgreSQL in Database. Each one keeps its own tables',
            'Write SQL, or press Open or import for a SQLite, SQL, CSV, JSON or Excel file',
            'Press Run or Ctrl+Enter. A mistake is explained, with its line when the database knows it',
            'Choose a table in the side panel to see its rows and columns',
            'Download the rows as CSV, JSON or Excel, or the whole database',
        ],
        'the database lives in this tab. Download it before you reload or close the page.',
    ],
    'query-plan-viewer': [
        'Query plan',
        'Paste the output of EXPLAIN',
        [
            'Run EXPLAIN (ANALYZE, BUFFERS) in PostgreSQL, EXPLAIN ANALYZE in MySQL, ANALYZE FORMAT=JSON in MariaDB or EXPLAIN QUERY PLAN in SQLite, and paste what it prints in Input',
            'Each step shows its share of the whole query, and the heaviest one is marked. SQLite gives no times or costs, so its steps have no share',
            'Compare the rows found with the rows expected: a big gap means the database guessed wrong',
            'Read the hints at the top for what to try',
            'Set View to Report for plain text you can copy',
        ],
        'EXPLAIN ANALYZE really runs the query. Wrap an UPDATE or DELETE in BEGIN and ROLLBACK first.',
    ],
    'combine-tables': [
        'Combined table',
        'Drop CSV or Excel files, or paste a table in each tab',
        [
            'Drop two or more files, or paste a table in each tab. The plus button adds a tab, up to twelve',
            'Put the main table first: Join, Fill empty, Update and Similar names all start from table 1',
            'Pick the Mode: Stack puts rows under each other, and Join brings in columns like VLOOKUP',
            'Type the shared column in Key columns, or email=mail when the names differ',
            'Read the status line for the key it used and the rows without a match',
        ],
        'set Rows to keep to No match to list what is missing from the other tables.',
    ],
    'compare-tables': [
        'Changes',
        'Paste or open the original table and the changed one',
        [
            'Paste or open the old table in Original and the new one in Changed',
            'Type the column that names each row in Key columns, or leave it empty to have one picked',
            'Read the changes: red is the old value or a removed row, green is the new value or an added row',
            'Set a Number tolerance to skip rounding differences, or use Show to list one kind of change',
        ],
        'rows are matched by their key, so their order doesn’t matter.',
    ],
    'pivot-table': [
        'Summary',
        'Paste CSV or TSV, or open a file',
        [
            'Paste the rows in Input, or open a CSV or Excel file',
            'Pick the Mode and type the columns to group by in Rows',
            'For Pivot, type the column to spread over the top in Across',
            'Type the columns to work out in Values and pick what to Calculate',
            'Set Group dates by to Month to add up each month, and turn on Totals for a last row',
        ],
        'leave Values empty to count the rows in each group.',
    ],
    'schema-compare': [
        'Changes',
        'Paste the CREATE TABLE statements you have and the ones you want',
        [
            'Paste the CREATE TABLE statements of the database you have in Original, and the ones you want in Changed',
            'Pick your Database so the script is written for it',
            'Read the changes: green is added, red is removed. Steps that can fail or delete data are listed first',
            'Set View to Migration for the script that makes the changes, or to Way back for the one that undoes them',
            'Turn off Find renames if a column was really dropped and another one added',
        ],
        'try the migration on a copy first. The way back rebuilds tables and columns, but deleted data doesn’t come back.',
    ],
    'linked-test-data': [
        'Test data',
        'Paste CREATE TABLE statements',
        [
            'Paste your CREATE TABLE statements in Input. DBML and Mermaid ER diagrams work too',
            'Set Rows per table for tables with no parent, and Rows per parent for the ones that point at them',
            'Type a table name and a number in Own row counts to set one table yourself',
            'Look through the tables, or set View to Output to read the SQL, CSV or JSON',
            'Change Seed for other rows. The same seed always gives the same ones',
        ],
        'all names, emails and phone numbers are made up, and emails use example addresses that reach nobody.',
    ],
    'webhook-signature-checker': [
        'Webhook signature',
        'Paste the raw body of the webhook',
        [
            'Paste the raw body of the request in Input, exactly as it was received',
            'Paste its headers in Request headers. The sender is found from them, or pick it in Provider',
            'Type the endpoint’s Signing secret. When the signature doesn’t match, the likely cause is shown',
            'Set Action to Sign to make the headers and a cURL command for a test request',
        ],
        'the secret and any header that isn’t part of the signature are never saved, and shared or emailed only if you turn on Include secrets.',
    ],
    'sql-formatter': [
        'SQL',
        'Paste SQL',
        [
            'Paste one or more statements in Input',
            'Pick your database in Dialect so its quotes and comments are read correctly',
            'Choose upper, lower or preserve in Keywords, and set Indent or Use tabs',
            'Turn on No spaces around operators to write a=1',
        ],
        'only spaces, line breaks and the case of keywords change; names, strings and comments stay as typed.',
    ],
    'sql-minifier': [
        'SQL',
        'Paste SQL',
        ['Paste the SQL in Input', 'Pick your database in Dialect', COPY],
        'comments go, except hints such as /*+ … */; strings keep every space.',
    ],
    'yaml-formatter': [
        'Formatted',
        'Paste YAML or JSON',
        [
            'Paste YAML or JSON in Input',
            'Set the Indent, or pick JSON in Output to convert it',
            'Turn on Sort keys to put the keys in order',
        ],
        'comments and anchors stay when formatting; Sort keys and JSON write the plain values, so comments go.',
    ],
    'xml-formatter': [
        'XML',
        'Paste XML',
        ['Paste the XML in Input', 'Set Indent, or turn on Use tabs', COPY],
        'elements that mix words and tags stay on one line, because spaces there are part of the text.',
    ],
    'xml-validator': [
        'Report',
        'Paste XML',
        [
            'Paste the XML in Input',
            'A mistake is named with its line and column',
            'Well-formed XML shows its root, elements, attributes and depth',
        ],
        'this checks that XML is well formed. It doesn’t check it against a DTD or schema.',
    ],
    'user-agent-inspector': [
        'User agent',
        'Paste a User-Agent string',
        [
            'Paste the User-Agent line in Input',
            'Read the browser, engine, system and kind of device it claims',
        ],
        'a User-Agent is only what the program says about itself, and it can say anything.',
    ],
    'hex-encoder': [
        'Hex',
        'Paste or type text',
        [
            'Paste or type the text in Input',
            'Pick the Separator between bytes, and Uppercase or not',
        ],
    ],
    'hex-decoder': [
        'Text',
        'Paste hex',
        ['Paste the hex in Input; spaces, commas, colons, 0x and \\x are ignored', COPY],
    ],
    'text-to-binary': [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input', ENCODE, 'Pick the Separator between bytes'],
        'text is read as UTF-8, so é is two bytes and an emoji is four.',
    ],
    'text-to-ascii': [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input', ENCODE, 'Pick the Separator between codes'],
        'letters outside ASCII are written as their UTF-8 bytes, 128 to 255.',
    ],
    'text-to-octal': [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input', ENCODE, 'Pick the Separator between bytes'],
    ],
    'unicode-escape-converter': [
        'Result',
        'Paste or type text',
        [
            'Paste or type the text in Input: characters outside ASCII become \\u codes',
            ENCODE,
            'Decode reads \\u0041, \\u{1F600}, \\x41 and U+0041',
        ],
    ],
    'text-to-code-points': [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input: each character becomes its U+ number', ENCODE],
    ],
    base32: [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input', ENCODE],
        'this is the standard alphabet, A–Z and 2–7, that authenticator apps use.',
    ],
    rot13: [
        'Result',
        'Paste or type text',
        ['Paste or type the text in Input', 'Run the result through again to get the text back'],
        'ROT13 only hides a spoiler; it protects nothing.',
    ],
    'morse-code-translator': [
        'Result',
        'Paste or type text',
        [
            'Paste or type the text in Input',
            'Set Direction to Decode to read Morse: a space between letters, / between words',
        ],
    ],
    'url-parser': [
        'Parts',
        'Paste a URL',
        ['Paste the address in Input', 'Read its host, port, path, fragment and every parameter'],
        'a password inside the address is hidden in the result.',
    ],
    'url-cleaner': [
        'Clean URLs',
        'Paste one or more URLs',
        [
            'Paste one address on each line in Input',
            'Tracking parameters such as utm_source, gclid and fbclid are removed',
            'Turn on the settings to remove every parameter or the part after #',
        ],
    ],
    'utm-cleaner': [
        'Clean URLs',
        'Paste one or more URLs',
        ['Paste one address on each line in Input', 'Only the utm_ parameters are removed'],
    ],
    'query-string-parser': [
        'Parameters',
        'Paste a URL or a query string',
        ['Paste a whole address or only the part after ?', 'Pick Table or JSON in Format'],
        'a name that appears more than once becomes a list in JSON.',
    ],
    'curl-converter': [
        'Code',
        'Paste a cURL command',
        [
            'Paste the command in Input, such as one from “Copy as cURL” in a browser; several commands work too',
            'Pick the Language',
            'For Rust, turn on Async if your program uses it',
        ],
        'the command isn’t run. It may hold a cookie or token, and so will the code.',
    ],
    'github-url-parser': [
        'Parts',
        'Paste a GitHub URL',
        [
            'Paste a link to a repository, file, folder, issue or pull request',
            'If a branch name contains /, type it in Branch or tag override so the path is split correctly',
            'Copy the clone, raw file or ZIP address',
        ],
    ],
    'html-formatter': [
        'HTML',
        'Paste HTML',
        ['Paste the HTML in Input', 'Set Indent or Use tabs, and the Line width', COPY],
    ],
    'html-minifier': [
        'HTML',
        'Paste HTML',
        ['Paste the HTML in Input', 'Comments and extra spaces go; pre and textarea stay', COPY],
    ],
    'css-formatter': [
        'CSS',
        'Paste CSS',
        ['Paste the CSS in Input', 'Set Indent or Use tabs, and the Line width', COPY],
    ],
    'css-minifier': [
        'CSS',
        'Paste CSS',
        ['Paste the CSS in Input', 'Comments and extra spaces go; /*! licenses stay', COPY],
    ],
    'regex-escape': [
        'Result',
        'Paste or type text',
        [
            'Paste or type the text you want to match exactly',
            'Copy the result into your pattern',
            'Set the mode to Unescape to go back',
        ],
    ],
    'env-files': [
        'Check',
        'Paste a .env file',
        [
            'Paste the file in Input: names, repeated names and values that need quotes are checked',
            'Pick .env.example in Output to make a copy that is safe to commit',
            'Pick JSON for the names and values as data',
        ],
        'values are hidden in the .env.example until you turn on Include the values.',
    ],
    'http-headers': [
        'Headers',
        'Paste response headers',
        [
            'Paste the headers in Input, such as from curl -I or the Network tab',
            'Read what each one does, and which security headers are missing',
            'Pick JSON in Output to get them as data',
        ],
        'cookies and authorization values are hidden in the result.',
    ],
    'javascript-formatter': [
        'Code',
        'Paste JavaScript or TypeScript',
        [
            'Paste the code in Input; TypeScript and JSX work too',
            'Set Indent, Line width, Semicolons and Quotes',
            COPY,
        ],
        'the code is only laid out again, never run.',
    ],
    'msgpack-cbor-protobuf': [
        'Decoded',
        'Paste the bytes as hex or Base64',
        [
            'Paste the bytes in Input as hex or Base64',
            'Auto finds the format; pick MessagePack, CBOR or Protobuf to be sure',
        ],
        'Protobuf doesn’t carry field names, so fields show their numbers, and some values can be read in more than one way.',
    ],
    'docker-run-to-compose': [
        'compose.yaml',
        'Paste a docker run command',
        ['Paste the whole docker run command in Input', 'Copy or download the compose file'],
        'an option with no equivalent is listed in a comment at the top.',
    ],
    'graphql-formatter': [
        'GraphQL',
        'Paste a query or schema',
        ['Paste a query, mutation or schema in Input', 'Set the Indent', COPY],
    ],
    'email-header-analyzer': [
        'Report',
        'Paste the raw email headers',
        [
            'In your mail app open “Show original” or “View source” and copy the headers',
            'Paste them in Input',
            'Read who sent it, the SPF, DKIM and DMARC results, and how long each server took',
        ],
        'the results are the ones your mail server wrote. Nothing is looked up again.',
    ],
    'sql-insert-generator': [
        'SQL',
        'Paste CSV or JSON',
        [
            'Paste rows in Input and pick CSV or JSON in Input format',
            'Type the Table name and pick your database in SQL dialect',
            'Set Create table to Yes to add the table first, and Rows per statement for big lists',
        ],
        'quotes in the values are doubled, so the text can’t end a string early.',
    ],
    'sql-in-clause-generator': [
        'SQL',
        'Paste a list of values',
        [
            'Paste the values in Input, one on each line, or as CSV or JSON',
            'Pick Text, Number or Auto in Value type',
            'Type a column to get the whole condition, such as id IN (1, 2)',
        ],
    ],
};

export const DEV_LIVE_PAGES: Record<string, LiveTextSetup> = Object.fromEntries(
    Object.entries(ROWS).map(([toolId, [resultTitle, hint, steps, tip]]) => [
        toolId,
        {
            toolId,
            resultTitle,
            waiting: WAITING[resultTitle] ?? `The ${lower(resultTitle)} will appear here`,
            hint,
            work: 'Working on it',
            guide: { steps, ...(tip ? { tip } : {}) },
        },
    ]),
);

function lower(title: string) {
    const name = /^[A-Z][a-z]+( |$)/.test(title)
        ? title.charAt(0).toLowerCase() + title.slice(1)
        : title;
    return /ed$/.test(name) ? `${name} text` : name;
}

const REQUEST: Guide = {
    steps: [
        'Type the address in URL and pick the Method',
        'Write headers as Name: value, one on each line',
        'Type a Request body for POST, PUT or PATCH; JSON gets its Content-Type by itself',
        'Copy the code into your terminal or program',
    ],
    tip: 'the request isn’t sent. Quotes, spaces and $ in your values are escaped for you.',
};

export const DEV_BUILD_GUIDES: Record<string, Guide> = {
    'lorem-ipsum': {
        steps: [
            'Set how many paragraphs, sentences or words you need',
            'Pick a Format, and keep the Seed to get the same text again',
            'Copy the text, or download it from the task bar',
        ],
    },
    'cron-expression-helper': {
        steps: [
            'Pick a preset, or type a cron expression such as 0 9 * * 1-5',
            'Or fill in Minute, Hour, Day of month and Month, and choose the days',
            'Read it in words and check the next runs in your time zone or another',
            'Switch between Cron, systemd and GitHub Actions, then copy it',
        ],
        tip: 'GitHub Actions runs on UTC. When a day of the month and a weekday are both set, cron runs on either one.',
    },
    'form-builder': {
        steps: [
            'Drag a field from Add a field into the form, or press it to add it at the end',
            'Press a field to change its label, choices, help text and limits, and turn on Required',
            'Drag the dots beside a field to move it, or use the arrows, Duplicate and Delete on the chosen field',
            'Open Preview, fill the form in and press its button to see what it would send',
            'Open Code, pick HTML, React + Zod or JSON Schema, then copy or download it',
        ],
        tip: 'Send answers to is the address the HTML form posts to. DevTools doesn’t collect the answers.',
    },
    'query-string-builder': {
        steps: [
            'Type the Base URL, or leave it empty for only the query string',
            'Write one name=value on each line in Parameters; repeat a name to send several values',
            'Turn on Write spaces as + if the server expects form style',
        ],
    },
    'utm-link-builder': {
        steps: [
            'Type the page’s address in Website URL',
            'Fill in the source, medium and campaign; the rest are optional',
            'Copy the link',
        ],
        tip: 'analytics treats Email and email as two sources, so keep to lower case.',
    },
    'curl-generator': {
        ...REQUEST,
        steps: [
            ...REQUEST.steps.slice(0, -1),
            'Pick your Shell; turn on Follow redirects or set a Time limit if you need them',
            ...REQUEST.steps.slice(-1),
        ],
    },
    'fetch-code-generator': REQUEST,
    'axios-code-generator': REQUEST,
    'httpie-command-generator': REQUEST,
    'gitignore-generator': {
        steps: [
            'Type the languages, tools and systems you use in Templates, with commas between',
            'Add Your own lines if you need them',
            'Download the file and save it as .gitignore',
        ],
        tip: 'a file already committed stays tracked until you run git rm --cached on it.',
    },
    'conventional-commit': {
        steps: [
            'Pick the Type and describe the change in a few words',
            'Add a Scope, a longer Body and Footers if you need them',
            'Write what breaks in Breaking change: the ! and the footer are added',
        ],
    },
    'git-branch-name-generator': {
        steps: [
            'Type what the branch is for in Title',
            'Pick the Type and add a ticket ID if you have one',
            'Set the Longest name your team allows',
        ],
    },
    'mock-json-generator': {
        steps: [
            'Write one field on each line: email, or contact: email to name it yourself',
            'Set the Rows, and Empty values to leave some out',
            'Pick JSON, CSV or SQL in Format',
            'Keep the Seed to get the same rows again, or change it for others',
        ],
        tip: 'the people and addresses are made up.',
    },
    'jwt-generator': {
        steps: [
            'Pick the Algorithm: HS uses a shared secret, the others a private key',
            'Type the claims in Payload as JSON',
            'Type the secret, or paste a private key as PKCS #8 PEM or JWK',
            'Set how many seconds it lasts in Expires in; 0 leaves out the expiry',
        ],
        tip: 'signed on this device. The key and the token are never saved, and shared or emailed only if you turn on Include secrets.',
    },
    'html-head-generator': {
        steps: [
            'Type the Page title and Description',
            'Turn on Social tags and add the Canonical URL and Social image URL for link previews',
            'Copy the tags into the <head> of your page',
        ],
    },
};

export const DEV_REF_GUIDES: Record<string, Guide> = {
    'http-status-codes': {
        steps: [
            'Type in Search: a number such as 429, or words such as rate limit',
            'Pick a Category to narrow the codes',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Category 4xx lists the client errors, 5xx the server errors.',
    },
    'http-headers-reference': {
        steps: [
            'Type in Search: a header name or what it does',
            'Pick a Category to narrow the headers',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Each header says whether it goes with the request or the response.',
    },
    'git-command-reference': {
        steps: [
            'Type in Search: what you want to do, such as undo last commit',
            'Pick a Category to narrow the commands',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Commands that throw work away say so.',
    },
    'regex-patterns': {
        steps: [
            'Type in Search: what you want to match, such as email',
            'Pick a Category to narrow the patterns',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Copy a pattern into the Regex tester to try it on your own text.',
    },
    'mime-type-lookup': {
        steps: [
            'Type in Search: a file extension or a type',
            'Pick a Category to narrow the types',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Search works both ways: png finds image/png and image/png finds png.',
    },
    'content-types': {
        steps: [
            'Type in Search: a type or a use such as upload',
            'Pick a Category to narrow the types',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Common only leaves out the rare ones.',
    },
    'ascii-table': {
        steps: [
            'Type in Search: a character, its name or its number',
            'Pick a Category to narrow the characters',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Codes 0 to 31 are control characters and show as short names.',
    },
    'unicode-lookup': {
        steps: [
            'Type in Search: a name, a character or a code such as U+20AC',
            'Pick a Category to narrow the characters',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'The first 500 matches are listed. Add a word to narrow them.',
    },
    'browser-info': {
        steps: [
            'Type in Search: what you want to know, such as window',
            'Pick a Category to narrow the facts',
            'Choose an entry to see its details and copy them',
        ],
        tip: 'Everything is read on this device and nothing is sent.',
    },
    'keyboard-inspector': {
        steps: [
            'Click the page and press any key',
            'Choose an event to see its key, code and modifiers',
            'Copy the check for your own code',
        ],
        tip: 'On a phone, tap Type here on a phone to open the keyboard. The last 50 events are kept until you leave.',
    },
    'regex-tester': {
        steps: [
            'Paste or type the text',
            'Type a pattern and choose its flags',
            'Read the matches and groups, or fill Replace to see the changed text',
        ],
        tip: 'A pattern that runs longer than 2 seconds is stopped.',
    },
    'regex-splitter': {
        steps: [
            'Paste or type the text',
            'Type the pattern to split on',
            'Copy or download the pieces',
        ],
        tip: 'Put the separator in round brackets to keep it in the pieces.',
    },
    'regex-match-extractor': {
        steps: [
            'Paste or type the text',
            'Type the pattern to find',
            'Set Group to take only one bracketed part',
        ],
        tip: 'Group 0 is the whole match.',
    },
    'html-css-js-playground': {
        steps: [
            'Type in index.html, style.css and script.js',
            'Watch the preview, and read console.log output below',
            'Download the project as a ZIP or one HTML file',
        ],
        tip: 'Press Ctrl+Enter to run. The page has no network, except scripts and styles added under Libraries.',
    },
    'javascript-playground': {
        steps: [
            'Type JavaScript in script.js',
            'Read its output in the console',
            'Choose a line’s script.js link to jump to it',
        ],
        tip: 'Press Ctrl+Enter to run. A loop that doesn’t end is stopped after 5 seconds.',
    },
    'code-playground': {
        steps: [
            'Type one HTML page with its own style and script',
            'Watch the preview as you type',
            'Download the page',
        ],
        tip: 'Add outside scripts under Libraries: a script tag in the page can’t load from the network.',
    },
    'excel-viewer': {
        steps: [
            'Drop an Excel, OpenDocument or Numbers file, or choose it from this device',
            'Choose a tab to read another sheet',
            'Set Header row when the column names aren’t in the first row',
            'Choose a row to see its full values and copy them',
            'Download the sheet as CSV, JSON, SQL or Excel, or every sheet as a ZIP',
        ],
        tip: 'Formulas show the result Excel saved in the file. They aren’t calculated again.',
    },
    'parquet-viewer': {
        steps: [
            'Drop a .parquet file, or choose it from this device',
            'Read the column names, types and sizes in the side panel',
            'Move through the rows with Previous and Next, or type a row number in Go to row',
            'Choose a row to see its full values and copy them',
            'Download every row as CSV or JSON',
        ],
        tip: 'Dates and times are shown as ISO 8601. Numbers too long for JSON to hold exactly come out as text.',
    },
    'har-viewer': {
        steps: [
            'Export a HAR file from the browser’s Network panel and drop it here',
            'Filter by method, status, type or part of an address',
            'Choose a request to see its timings and headers',
        ],
        tip: 'Cookies, tokens and bodies are hidden. The timing-only download is safer to share.',
    },
};
