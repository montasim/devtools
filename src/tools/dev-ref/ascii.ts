import latinNames from '@/data/latin1-names.json' with { type: 'json' };
import { matchEntries, referenceTool, type RefEntry } from '@/tools/dev-ref/reference';

const CATEGORIES = ['control', 'printable', 'extended'] as const;

const LATIN_ENTITIES =
    'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(
        ' ',
    );
const ENTITIES: Record<number, string> = { 34: 'quot', 38: 'amp', 60: 'lt', 62: 'gt' };
const ESCAPES: Record<number, string> = {
    0: '\\0',
    8: '\\b',
    9: '\\t',
    10: '\\n',
    11: '\\v',
    12: '\\f',
    13: '\\r',
    39: "\\'",
    34: '\\"',
    92: '\\\\',
};
const COMMON_NAMES: Record<number, string> = {
    7: 'Bell',
    9: 'Horizontal tab',
    11: 'Vertical tab',
    28: 'File separator',
    29: 'Group separator',
    30: 'Record separator',
    31: 'Unit separator',
};
const ABOUT: Record<number, string> = {
    0: 'Ends a string in C and pads fixed-width fields.',
    7: 'Makes a terminal beep.',
    8: 'Moves back one place.',
    9: 'The Tab key; the separator in TSV files.',
    10: 'Moves to the next line. Unix line endings use LF alone; Windows uses CR LF.',
    12: 'Starts a new page on a printer.',
    13: 'Moves to the start of the line. Windows line endings are CR LF.',
    27: 'Starts terminal colour and cursor codes, such as ESC [ 31 m.',
    28: 'Separates files. The largest of the four separators.',
    127: 'Was all seven holes punched on paper tape, to blot out a mistake.',
    160: 'Looks like a space but doesn’t break the line. Often the reason two texts that look the same differ.',
    173: 'Shows a hyphen only where the word breaks at the end of a line.',
};

export const hexOf = (code: number, width: number) =>
    code.toString(16).toUpperCase().padStart(width, '0');

const categoryOf = (code: number) =>
    code > 127 ? 'extended' : code < 32 || code === 127 ? 'control' : 'printable';

const sentence = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();

const named = (code: number, name: string) =>
    COMMON_NAMES[code] ??
    sentence(name).replace(
        /\b(letter) ([a-z])\b/i,
        (_, word: string, letter: string) =>
            `${word} ${name.includes('CAPITAL') ? letter.toUpperCase() : letter}`,
    );

const isShown = (code: number) => (code > 32 && code < 127) || (code > 160 && code !== 173);

export const ASCII_ENTRIES: RefEntry[] = (latinNames as [string, string][]).map(
    ([name, short], code) => {
        const char = String.fromCharCode(code);
        const shown = isShown(code) ? char : code === 10 ? 'LF' : code === 32 ? 'Space' : short;
        const entity = code >= 160 ? LATIN_ENTITIES[code - 160] : ENTITIES[code];
        return {
            value: String(code),
            name: shown,
            detail: `${named(code, name)} · 0x${hexOf(code, 2)}`,
            category: categoryOf(code),
            ...(ABOUT[code] ? { about: ABOUT[code] } : {}),
            facts: {
                Decimal: String(code),
                Hex: `0x${hexOf(code, 2)}`,
                Octal: code.toString(8).padStart(3, '0'),
                Binary: code.toString(2).padStart(8, '0'),
                ...(code < 32 ? { Caret: `^${String.fromCharCode(code + 64)}` } : {}),
                Escape: ESCAPES[code] ?? `\\x${hexOf(code, 2)}`,
                HTML: entity ? `&${entity};` : `&#${code};`,
                URL: encodeURIComponent(char),
                'UTF-8':
                    code < 128
                        ? hexOf(code, 2)
                        : `C${code < 192 ? 2 : 3} ${hexOf((code & 63) | 128, 2)}`,
            },
            ...(isShown(code) ? { example: [char] } : {}),
        };
    },
);

function findCharacters(entries: RefEntry[], query: string) {
    const asked = query === ' ' ? query : query.trim();
    const digits = /^\d{1,3}$/.test(asked);
    const hex = /^(?:0x|\\x|%|U\+(?:00)?)([0-9a-f]{1,2})$/i.exec(asked)?.[1];
    const binary = /^(?:0b)?([01]{7,8})$/i.exec(asked)?.[1];
    const code = hex ? parseInt(hex, 16) : binary ? parseInt(binary, 2) : undefined;
    if (code !== undefined) return entries.filter((entry) => entry.value === String(code));
    if (asked.length === 1 || digits)
        return entries.filter(
            (entry) =>
                (digits && entry.value === String(Number(asked))) ||
                (asked.length === 1 && String.fromCharCode(Number(entry.value)) === asked),
        );
    const escaped = entries.filter(
        (entry) => entry.facts.Escape === asked || entry.facts.HTML === asked,
    );
    return escaped.length ? escaped : matchEntries(entries, query);
}

export const asciiTable = referenceTool({
    id: 'ascii-table',
    description:
        'Look up ASCII and Latin-1 characters by character, code or name: decimal, hex, octal, binary, escape, HTML entity and URL encoding.',
    noun: { one: 'character', many: 'characters' },
    help: 'A character (A), its decimal code (65), hex (0x41), binary, escape (\\n) or name (line feed). Empty lists all 256',
    categories: CATEGORIES,
    entries: ASCII_ENTRIES,
    find: findCharacters,
    api: { group: 'ascii-table', slug: 'search' },
    examples: [
        {
            input: null,
            options: { query: '0x0A' },
            result: {
                count: 1,
                total: 256,
                entries: [
                    {
                        value: '10',
                        name: 'LF',
                        detail: 'Line feed · 0x0A',
                        category: 'control',
                        about: 'Moves to the next line. Unix line endings use LF alone; Windows uses CR LF.',
                        facts: {
                            Decimal: '10',
                            Hex: '0x0A',
                            Octal: '012',
                            Binary: '00001010',
                            Caret: '^J',
                            Escape: '\\n',
                            HTML: '&#10;',
                            URL: '%0A',
                            'UTF-8': '0A',
                        },
                    },
                ],
            },
        },
    ],
});

console.assert(
    LATIN_ENTITIES.length === 96 && ASCII_ENTRIES.length === 256,
    'Latin-1 has 256 characters, 96 of them with an entity name',
);
console.assert(
    findCharacters(ASCII_ENTRIES, 'a')[0]?.value === '97' &&
        findCharacters(ASCII_ENTRIES, '7').length === 2 &&
        findCharacters(ASCII_ENTRIES, '\\n')[0]?.name === 'LF',
    'characters are found by glyph, code and escape',
);
