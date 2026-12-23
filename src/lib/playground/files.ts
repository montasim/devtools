import type { PlaygroundCode } from '@/lib/playground/page';

export type FileKey = keyof PlaygroundCode;
export type PlaygroundFile = { key: FileKey; name: string; color: string; language: string };
export type FoundLine = { key: FileKey; name: string; line: number; text: string };

const FILES: Record<FileKey, PlaygroundFile> = {
    html: { key: 'html', name: 'index.html', color: '#e34c26', language: 'HTML' },
    css: { key: 'css', name: 'style.css', color: '#2965f1', language: 'CSS' },
    js: { key: 'js', name: 'script.js', color: '#d4a72c', language: 'JavaScript' },
};

export type Playground = { files: PlaygroundFile[]; preview: boolean };

const ALL: Playground = { files: [FILES.html, FILES.css, FILES.js], preview: true };

const PLAYGROUNDS: Record<string, Playground> = {
    'javascript-playground': { files: [FILES.js], preview: false },
    'code-playground': { files: [FILES.html], preview: true },
};

export const playgroundOf = (id: string) => PLAYGROUNDS[id] ?? ALL;

const SYMBOLS: Record<FileKey, RegExp[]> = {
    js: [
        /^\s*(?:export\s+)?(?:async\s+)?function\s*\*?\s*([\w$]+)/,
        /^\s*(?:export\s+)?class\s+([\w$]+)/,
        /^(?:export\s+)?(?:const|let|var)\s+([\w$]+)/,
    ],
    css: [/^\s*([^{}@/][^{}]*?)\s*\{/, /^\s*(@[\w-]+[^{;]*?)\s*\{/],
    html: [
        /<([a-z][\w-]*\b[^>]*?\bid\s*=\s*["']?[\w-]+)/i,
        /<h[1-6]\b[^>]*>\s*([^<]+)/i,
        /<(header|nav|main|section|article|aside|footer|form|style|script)\b/i,
    ],
};

const symbolName = (text: string) => {
    const id = /^([a-z][\w-]*)\b.*\bid\s*=\s*["']?([\w-]+)/i.exec(text);
    return id ? `${id[1]}#${id[2]}` : text.trim();
};

export const outlineOf = (key: FileKey, code: string) =>
    code.split('\n').flatMap((line, at) => {
        const found = SYMBOLS[key].map((symbol) => symbol.exec(line)?.[1]).find(Boolean);
        return found ? [{ name: symbolName(found), line: at + 1 }] : [];
    });

export function searchFiles(files: PlaygroundFile[], code: PlaygroundCode, query: string) {
    const word = query.trim().toLowerCase();
    if (!word) return [];
    return files.flatMap(({ key, name }): FoundLine[] =>
        code[key]
            .split('\n')
            .flatMap((text, at) =>
                text.toLowerCase().includes(word)
                    ? [{ key, name, line: at + 1, text: text.trim() }]
                    : [],
            ),
    );
}

console.assert(
    outlineOf('js', 'const a = 1;\n  const inner = 2;\nasync function go() {}')
        .map(({ name, line }) => `${name}:${line}`)
        .join() === 'a:1,go:3' &&
        outlineOf('css', '.card > p {\n  color: red;\n}\n@media print {')
            .map(({ name }) => name)
            .join() === '.card > p,@media print' &&
        outlineOf('html', '<button class="x" id="go">')[0]?.name === 'button#go',
    'the outline lists what each file defines',
);
