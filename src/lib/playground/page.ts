import { LOOP_SECONDS, PRELUDE } from '@/lib/playground/prelude';

export type PlaygroundCode = { html: string; css: string; js: string };

const PACKAGE = /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*(?:@[\w.^~-]+)?(?:\/[\w./-]+)?$/i;

export function libraryUrl(asked: string) {
    const text = asked.trim();
    if (/^https:\/\//i.test(text)) {
        try {
            const url = new URL(text);
            url.hash = '';
            return /[\s;,'"]/.test(url.href) || url.username ? undefined : url.href;
        } catch {
            return undefined;
        }
    }
    return PACKAGE.test(text) && !text.includes('..')
        ? `https://cdn.jsdelivr.net/npm/${text}`
        : undefined;
}

export const isStyle = (url: string) => /\.css(?:\?|$)/i.test(url) || /\/css2?\?/i.test(url);

export const libraryName = (url: string) =>
    url.replace(/^https:\/\/(?:cdn\.jsdelivr\.net\/npm\/|unpkg\.com\/)?/, '');

const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const libraryTag = (url: string) =>
    isStyle(url)
        ? `<link rel="stylesheet" href="${attribute(url)}">`
        : `<script src="${attribute(url)}"></script>`;

const inScript = (value: unknown) =>
    JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

const originsOf = (urls: string[]) => [...new Set(urls.map((url) => new URL(url).origin))];

export function policyFor(libraries: string[]) {
    const styles = libraries.filter(isStyle);
    const scripts = libraries.filter((url) => !isStyle(url));
    return [
        "default-src 'none'",
        ["script-src 'unsafe-inline' 'unsafe-eval'", ...scripts].join(' '),
        ["style-src 'unsafe-inline'", ...styles].join(' '),
        ['font-src data:', ...originsOf(styles)].join(' '),
        'img-src data: blob:',
        'media-src data: blob:',
        "connect-src 'none'",
        "frame-src 'none'",
        "worker-src 'none'",
        "form-action 'none'",
        "base-uri 'none'",
    ].join('; ');
}

const OWN_TAGS =
    /<script\b[^>]*\bsrc\s*=\s*["']?(?:\.\/)?script\.js["']?[^>]*>\s*<\/script\s*>|<link\b[^>]*\bhref\s*=\s*["']?(?:\.\/)?style\.css["']?[^>]*>/gi;

const keepLines = (text: string) => text.replace(/[^\n]/g, '');

export function playgroundPage(code: PlaygroundCode, libraries: string[], run: string) {
    const setup = { run, css: code.css, js: code.js, seconds: LOOP_SECONDS };
    const doctype = /^\s*<!doctype[^>]*>/i.exec(code.html)?.[0] ?? '<!doctype html>';
    const body = code.html.replace(/^\s*<!doctype[^>]*>/i, '').replace(OWN_TAGS, keepLines);
    const head = [
        '<meta charset="utf-8">',
        `<meta http-equiv="Content-Security-Policy" content="${attribute(policyFor(libraries))}">`,
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        `<script>${PRELUDE.replace('__SETUP__', () => inScript(setup)).replace(/\n/g, ' ')}</script>`,
        ...libraries.map(libraryTag),
    ].join('');
    return `${doctype}${head}${body}<script>__devtoolsRun()</script>`;
}

const closeTag = (text: string, tag: string) =>
    text.replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1');

export function exportedPage(code: PlaygroundCode, libraries: string[], inline: boolean) {
    const styles = [
        ...libraries.filter(isStyle).map(libraryTag),
        ...(code.css
            ? [
                  inline
                      ? `<style>\n${closeTag(code.css, 'style')}\n</style>`
                      : '<link rel="stylesheet" href="style.css">',
              ]
            : []),
    ];
    const scripts = [
        ...libraries.filter((url) => !isStyle(url)).map(libraryTag),
        ...(code.js
            ? [
                  inline
                      ? `<script>\n${closeTag(code.js, 'script')}\n</script>`
                      : '<script src="script.js"></script>',
              ]
            : []),
    ];
    const html = code.html.replace(OWN_TAGS, '').trim();
    const put = (page: string, tag: string, lines: string[]) =>
        !lines.length
            ? page
            : page.replace(
                  new RegExp(`</${tag}\\s*>`, 'i'),
                  (end) => `${lines.join('\n')}\n${end}`,
              );
    if (/<\/head\s*>/i.test(html) && /<\/body\s*>/i.test(html))
        return `${put(put(html, 'head', styles), 'body', scripts)}\n`;
    const isPage = /<html\b|<body\b|<head\b/i.test(html);
    if (isPage) return `${[...styles, html, ...scripts].join('\n')}\n`;
    return `${[
        '<!doctype html>',
        '<html lang="en">',
        '<head>',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<title>Playground</title>',
        ...styles,
        '</head>',
        '<body>',
        html,
        ...scripts,
        '</body>',
        '</html>',
    ].join('\n')}\n`;
}

const probe = playgroundPage(
    { html: '<!DOCTYPE html>\n<p>\n<script src="script.js"></script>', css: '', js: '"</script>"' },
    [],
    'r',
);
console.assert(
    probe.startsWith('<!DOCTYPE html>') &&
        probe.split('</script>').length === 3 &&
        probe.split('\n').length === 3,
    'the page keeps its own line numbers and its code can’t close the script',
);
console.assert(
    libraryUrl('lodash@4') === 'https://cdn.jsdelivr.net/npm/lodash@4' &&
        libraryUrl('http://example.com/a.js') === undefined &&
        libraryUrl('https://example.com/a.js; script-src *') === undefined &&
        libraryUrl('../x') === undefined,
    'libraries are https addresses or npm names',
);
