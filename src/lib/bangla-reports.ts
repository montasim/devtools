import { currentLanguage, t, tMeaning } from '@/lib/language';

const REPORTS = new Set([
    'certificate-decoder',
    'character-counter',
    'checksum',
    'duplicate-word-finder',
    'email-header-analyzer',
    'env-files',
    'github-url-parser',
    'http-headers',
    'json-validator',
    'jwt-decoder',
    'line-counter',
    'paragraph-counter',
    'reading-time',
    'repeated-phrase-finder',
    'sentence-counter',
    'spam-words',
    'text-analyzer',
    'token-inspector',
    'url-parser',
    'user-agent-inspector',
    'word-counter',
    'xml-validator',
]);
const OWN_LABELS = new Set([
    'duplicate-word-finder',
    'env-files',
    'repeated-phrase-finder',
    'spam-words',
]);
const OWN_VALUES = new Set(
    [
        'Subject,From,To,Name,Issuer,Audience,Longest word,Root,Decimal,Algorithm,Reflected',
        'Protocol,Host,Port,Path,Query,Fragment,Origin,Owner,Repository,Branch or tag',
        'Serial,Names,Signature algorithm,Key ID',
    ]
        .join()
        .split(','),
);
const OWN_ROWS = new Set(['Most used words', 'Parameters']);

const COLUMNS = /^(\s*(?:[⚠✓•]\s)?)(\S.*?)(\s{2,})(\S.*)$/;

export function reportLines(id: string | undefined, lines: string[]) {
    if (!id || !REPORTS.has(id) || currentLanguage() === 'en') return lines;
    let heading = '';
    return lines.map((line) => {
        const row = COLUMNS.exec(line);
        if (!row) {
            if (/^\s*[{}[\]"]/.test(line)) return line;
            if (line.trim()) heading = line;
            const bullet = /^(\s*• )(.*)$/.exec(line);
            return bullet ? bullet[1] + t(bullet[2]) : t(line);
        }
        const [, start, label, gap, value] = row;
        if (heading === 'Parameters') return line;
        const name = tMeaning(label, 'report');
        const own = OWN_LABELS.has(id) || OWN_ROWS.has(heading);
        const said = OWN_VALUES.has(label) ? value : t(value);
        return own ? `${start}${label}${gap}${said}` : `${start}${name}: ${said}`;
    });
}

const OWN_COLUMNS = new Set(['column', 'min', 'max', 'written as']);

export const reportCell = (column: string, value: string) =>
    OWN_COLUMNS.has(column) && value !== 'whole row' ? value : t(value);

console.assert(
    reportLines('text-analyzer', ['Words   19'])[0] === 'Words   19',
    'reports stay as they are in English',
);
