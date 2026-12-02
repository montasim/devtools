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

export const tasks: Partial<Record<TaskId, Guide>> = {
    'json-api': {
        intro: 'Everything the JSON page does, from your own code: one REST endpoint per task, with the same settings.',
        steps: [
            {
                target: 'japi-task',
                title: 'Pick a task',
                body: 'Task switches between the endpoints: Format, Minify, Validate, Compare, Schema, Tree view, Inspect, TypeScript, YAML, CSV, XML, TOON and the string tasks. Copy copies its address.',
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
                body: 'Paste your API key and press Send request (or Ctrl+Enter in the body). The key is used for this request only: it is not saved, shared or kept after you leave.',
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
                about: 'Which endpoint both cards are for. Each lives at /api/v1/tools/json/<task>.',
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
        ],
        tips: [
            'Add ?raw=1 to get the output itself (formatted JSON, YAML, CSV…) instead of JSON. Raw asks the API a second time, which counts as a call.',
            'Validate answers bad JSON with 200 and valid: false, plus where the mistake is. Other tasks answer it with 422.',
            'Each key can make 300 calls a minute. Nothing you send is stored.',
            'The OpenAPI spec at /api/v1/openapi.json imports into Postman, Insomnia or a code generator.',
        ],
    },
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
