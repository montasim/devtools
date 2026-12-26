import { currentLanguage, t, tMeaning } from '@/lib/language';

const REPORTS = new Set([
    'certificate-decoder',
    'character-counter',
    'checksum',
    'docker-checker',
    'kubernetes-checker',
    'duplicate-word-finder',
    'email-header-analyzer',
    'env-files',
    'github-url-parser',
    'http-headers',
    'json-validator',
    'jwt-decoder',
    'line-counter',
    'paragraph-counter',
    'query-plan-viewer',
    'reading-time',
    'repeated-phrase-finder',
    'sentence-counter',
    'spam-words',
    'sql-checker',
    'text-analyzer',
    'token-inspector',
    'url-parser',
    'user-agent-inspector',
    'webhook-signature-checker',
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

const COLUMNS = /^(\s*(?:[⚠✓✗•]\s)?)(\S.*?)(\s{2,})(\S.*)$/;

export function reportLines(id: string | undefined, lines: string[]) {
    if (!id || !REPORTS.has(id) || currentLanguage() === 'en') return lines;
    let heading = '';
    return lines.map((line) => {
        if (id === 'query-plan-viewer' && !/^[⚠•]/.test(line)) return t(line);
        const row = COLUMNS.exec(line);
        if (!row) {
            if (/^\s*[{}[\]"]/.test(line)) return line;
            if (line.trim()) heading = line;
            const marked = /^(\s*[⚠✓✗•] )(.*)$/.exec(line);
            return marked ? marked[1] + t(marked[2]) : t(line);
        }
        const [, start, label, gap, value] = row;
        if (heading === 'Parameters') return line;
        const name = tMeaning(label, 'report');
        const own = OWN_LABELS.has(id) || OWN_ROWS.has(heading);
        const said = OWN_VALUES.has(label) ? value : t(value);
        return own ? `${start}${label}${gap}${said}` : `${start}${name}: ${said}`;
    });
}

const OWN_COLUMNS = new Set(['column', 'min', 'max', 'written as', 'Funding round']);
const OWN_WORDS = /^(?:whole row|Round \d+)$/;

export const reportCell = (column: string, value: string) =>
    OWN_COLUMNS.has(column) && !OWN_WORDS.test(value) ? value : t(value);

console.assert(
    reportLines('text-analyzer', ['Words   19'])[0] === 'Words   19',
    'reports stay as they are in English',
);
