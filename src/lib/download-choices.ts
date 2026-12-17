export type DownloadChoice = { label: string; raw: string };

const FORMATS: [RegExp, string][] = [
    [/^word( document)?\b/i, 'Word'],
    [/^png\b/i, 'PNG image'],
    [/^(jpeg|jpg)\b/i, 'JPEG image'],
    [/^webp\b/i, 'WebP image'],
    [/^avif\b/i, 'AVIF image'],
    [/^svg\b/i, 'SVG image'],
    [/^(txt|text file)\b/i, 'Text'],
    [/^json\b/i, 'JSON'],
    [/^csv\b/i, 'CSV'],
    [/^pdf\b/i, 'PDF'],
    [/^zip(?=\s|$)/i, 'ZIP'],
    [/^(md|markdown)\b/i, 'Markdown'],
    [/^html\b/i, 'HTML'],
    [/^css\b/i, 'CSS'],
    [/^srt\b/i, 'Subtitles'],
    [/^vtt\b/i, 'Subtitles'],
];

const NAMED: [RegExp, string, string?][] = [
    [/no download|copy only|live readout|via downloadaction/i, ''],
    [/print/i, 'Print or save as PDF', ''],
    [/^<archive name>/i, 'Archive', 'zip'],
    [/^<name>\.enc/i, 'Encrypted file', 'enc'],
    [/^each file/i, 'Each file on its own'],
    [/^attachments/i, 'Attachments', 'zip'],
    [/^one entry/i, 'Selected file'],
    [/^several entries/i, 'Selected files', 'zip'],
    [/^original file/i, 'Original file'],
    [/^cleaned video/i, 'Cleaned video'],
    [/^without metadata/i, 'Without metadata'],
    [/^clean copy/i, 'Clean copy'],
    [/^all clean images/i, 'All clean images', 'zip'],
    [/^tags/i, 'Tags', 'json'],
    [/^tailwind/i, 'Tailwind colours', 'js'],
    [/^css variables/i, 'CSS variables', 'css'],
];

const FILE = /(?:^|[\s"(])([\w<>{}-]+(?:\.[\w<>-]+)*\.([a-z0-9]{2,5}))(?=$|[\s,)":])/i;

const words = (file: string) => {
    const base = file
        .replace(/\.[^.]+$/, '')
        .replace(/<[^>]*>-?/g, '')
        .replace(/[-_.]+/g, ' ')
        .trim();
    return base ? base[0]?.toUpperCase() + base.slice(1) : '';
};

export function downloadChoice(raw: string): DownloadChoice | null {
    const file = FILE.exec(raw);
    const extension = file?.[2]?.toLowerCase();
    const named = NAMED.find(([pattern]) => pattern.test(raw));
    if (named) {
        if (!named[1]) return null;
        const ext =
            named[2] === ''
                ? undefined
                : (named[2] ?? (extension && extension !== 'ext' ? extension : undefined));
        return { raw, label: ext ? `${named[1]} (.${ext})` : named[1] };
    }
    const format = FORMATS.find(([pattern]) => pattern.test(raw.trim()))?.[1];
    const found = /\(([^)]+)\)/.exec(raw)?.[1]?.split(/[;,]/)[0]?.trim();
    const note = found ? `${found[0]?.toUpperCase() ?? ''}${found.slice(1)}` : undefined;
    const name =
        format ??
        ((file?.[1] ? words(file[1]) : '') || note || raw.replace(/\s*[(:].*$/, '').trim());
    return { raw, label: extension ? `${name} (.${extension})` : name };
}

export function downloadChoices(raws: string[]) {
    const seen = new Set<string>();
    return raws
        .map(downloadChoice)
        .filter((choice): choice is DownloadChoice => choice !== null)
        .filter((choice) => !seen.has(choice.label) && Boolean(seen.add(choice.label)));
}

console.assert(downloadChoice('PDF pages.pdf')?.label === 'PDF (.pdf)', 'format then file');
console.assert(
    downloadChoice('<name>.txt (Plain text)')?.label === 'Plain text (.txt)',
    'a placeholder name uses its note',
);
console.assert(
    downloadChoice('<name>-headers.txt (Headers)')?.label === 'Headers (.txt)',
    'a named placeholder keeps its words',
);
console.assert(
    downloadChoice('console output text (copy only; no download)') === null,
    'no download is dropped',
);
console.assert(
    downloadChoice('contact-sheet.png')?.label === 'Contact sheet (.png)',
    'a file name becomes words',
);
console.assert(
    downloadChoice('Print / Save as PDF (browser print dialog)')?.label === 'Print or save as PDF',
    'print',
);
console.assert(downloadChoice('favicon.ico (16, 32, 48 px)')?.label === 'Favicon (.ico)', 'ico');
console.assert(
    downloadChoice('Word document document.docx (default)')?.label === 'Word (.docx)',
    'word',
);
console.assert(
    downloadChoice('zip-entries.tsv (Path)')?.label === 'Zip entries (.tsv)',
    'zip as a word is not a format',
);
console.assert(
    downloadChoice('Print / Save as PDF (document.pdf)')?.label === 'Print or save as PDF',
    'print has no file',
);
