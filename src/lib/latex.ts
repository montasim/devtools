const HEADING = /\\(?:part|chapter|section|subsection)\*?\s*\{([^}]*)\}/g;

export const latexHeadings = (source: string) =>
    [...source.replace(/(^|[^\\])%.*$/gm, '$1').matchAll(HEADING)].map((match) => match[1] ?? '');

export function engineError(lines: string[], fallback: string) {
    if (lines.some((line) => line.includes('cannot read font names')))
        return 'XeLaTeX couldn’t load its fonts in the browser. Switch Compiler to pdfLaTeX.';
    return fallback;
}

export function texError(log: string | undefined, fallback: string) {
    const lines = (log ?? '').split(/\r?\n/);
    const at = lines.findIndex((line) => line.startsWith('! '));
    if (at < 0) return fallback;
    const place = lines.slice(at + 1, at + 4).find((line) => /^l\.\d+/.test(line));
    return [lines[at]?.slice(2), place ? `Line ${place.slice(2).split(' ')[0]}` : '']
        .filter(Boolean)
        .join(' · ');
}

console.assert(
    texError('x\n! Undefined control sequence.\nl.3 \\sectoin\n', 'failed') ===
        'Undefined control sequence. · Line 3',
    'tex error with its line',
);
console.assert(texError(undefined, 'failed') === 'failed', 'tex error falls back');
console.assert(
    engineError(['[TeX ERR] internal error; cannot read font names'], 'x').startsWith('XeLaTeX'),
    'xelatex font failure explained',
);
console.assert(
    latexHeadings('\\section{Results}\n% \\section{Old}\n\\subsection*{Mean}').join('|') ===
        'Results|Mean',
    'latex headings skip comments',
);
