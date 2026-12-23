import { downloadText } from '@/lib/download';
import { extensionFor, fileNameFor } from '@/lib/shown-result';

const TYPES: Record<string, string> = {
    json: 'application/json',
    html: 'text/html',
    css: 'text/css',
    csv: 'text/csv',
    xml: 'application/xml',
    js: 'text/javascript',
};

const isJson = (text: string) => {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
};

export function resultFile(name: string, label: string, result: unknown, shown: string) {
    const extension = extensionFor(label);
    const text =
        extension === 'json' && !(typeof result === 'string' && isJson(result))
            ? JSON.stringify(result, null, 2)
            : shown;
    return {
        name: fileNameFor(name, extension),
        text: text.endsWith('\n') ? text : `${text}\n`,
        type: TYPES[extension] ?? 'text/plain',
    };
}

export function downloadResult(name: string, label: string, result: unknown, shown: string) {
    const file = resultFile(name, label, result, shown);
    downloadText(file.name, file.text, file.type);
}

console.assert(
    resultFile('SQL formatter', 'SQL', 'select 1', 'select 1').name === 'sql-formatter.sql' &&
        resultFile('x', 'JSON', '{"a":1}', '{"a":1}').text === '{"a":1}\n' &&
        resultFile('x', 'JSON', { a: 1 }, 'a').text === '{\n  "a": 1\n}\n',
    'a result that is already JSON is saved as it is',
);
