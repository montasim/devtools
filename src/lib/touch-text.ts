const DROPPED_LINES = /^Drop (?!(?:shadow|empty|duplicates|line)\b)/;

export function touchText(text: string): string;
export function touchText<T>(text: T): T;
export function touchText(text: unknown) {
    if (typeof text !== 'string') return text;
    return text
        .replace(/^Click\b/, 'Tap')
        .replace(/\bDrop or choose\b/g, 'Choose')
        .replace(/^Drop (.+?), or (?:use|choose) .*$/, 'Choose $1')
        .replace(DROPPED_LINES, 'Choose ')
        .replace(/\bopen or drop\b/g, 'open')
        .replace(/\bor drop\b/g, 'or open')
        .replace(
            /Press Ctrl\+V (?:in|on) [^.]+\./,
            'Touch and hold in a text box, then choose Paste.',
        );
}

console.assert(
    touchText('Drop a PDF, or choose one from your device') === 'Choose a PDF' &&
        touchText('Type or paste JSON, or drop a file') === 'Type or paste JSON, or open a file' &&
        touchText('Drop a file, or paste anything') === 'Choose a file, or paste anything' &&
        touchText('a.txt is open. Drop or choose the file to compare.') ===
            'a.txt is open. Choose the file to compare.' &&
        touchText('Click pages, or type them like 1-3, 5.') ===
            'Tap pages, or type them like 1-3, 5.' &&
        touchText('Drop empty lines') === 'Drop empty lines',
    'phones have no drag and drop and no Ctrl key',
);
