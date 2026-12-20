import emojiGroups from 'unicode-emoji-json/data-by-group.json' with { type: 'json' };
export interface UnicodeEntry {
    char: string;
    codepoint: number;
    name: string;
    category: UnicodeCategory;
    block: string;
    htmlDecimal: string;
    htmlHex: string;
    css: string;
    js: string;
    utf8Bytes: string;
}
export type UnicodeCategory =
    | 'Control'
    | 'Format'
    | 'Punctuation'
    | 'Symbol'
    | 'Letter'
    | 'Number'
    | 'Mark'
    | 'Separator'
    | 'Other';
export const CATEGORY_META: Record<
    UnicodeCategory,
    {
        label: string;
        color: string;
    }
> = {
    Letter: {
        label: 'Letter',
        color: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    },
    Number: {
        label: 'Number',
        color: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    },
    Punctuation: {
        label: 'Punctuation',
        color: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
    },
    Symbol: {
        label: 'Symbol',
        color: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
    },
    Mark: { label: 'Mark', color: 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300' },
    Separator: {
        label: 'Separator',
        color: 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300',
    },
    Control: {
        label: 'Control',
        color: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
    },
    Format: {
        label: 'Format',
        color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
    },
    Other: { label: 'Other', color: 'bg-muted text-muted-foreground' },
};
const COMMON_CHARS: {
    cp: number;
    name: string;
    cat: UnicodeCategory;
    block: string;
}[] = [
    { cp: 0x0000, name: 'Null', cat: 'Control', block: 'Basic Latin' },
    { cp: 0x0009, name: 'Tab', cat: 'Control', block: 'Basic Latin' },
    { cp: 0x000a, name: 'Line Feed', cat: 'Control', block: 'Basic Latin' },
    { cp: 0x000d, name: 'Carriage Return', cat: 'Control', block: 'Basic Latin' },
    { cp: 0x001b, name: 'Escape', cat: 'Control', block: 'Basic Latin' },
    { cp: 0x0020, name: 'Space', cat: 'Separator', block: 'Basic Latin' },
    { cp: 0x0021, name: 'Exclamation Mark', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0022, name: 'Quotation Mark', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0023, name: 'Number Sign', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0024, name: 'Dollar Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x0025, name: 'Percent Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x0026, name: 'Ampersand', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0027, name: 'Apostrophe', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0028, name: 'Left Parenthesis', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0029, name: 'Right Parenthesis', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x002a, name: 'Asterisk', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x002b, name: 'Plus Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x002c, name: 'Comma', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x002d, name: 'Hyphen-Minus', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x002e, name: 'Full Stop', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x002f, name: 'Solidus', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x003a, name: 'Colon', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x003b, name: 'Semicolon', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x003c, name: 'Less-Than Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x003d, name: 'Equals Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x003e, name: 'Greater-Than Sign', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x003f, name: 'Question Mark', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0040, name: 'Commercial At', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x005b, name: 'Left Square Bracket', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x005c, name: 'Reverse Solidus', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x005d, name: 'Right Square Bracket', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x005e, name: 'Circumflex Accent', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x005f, name: 'Low Line', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x0060, name: 'Grave Accent', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x007b, name: 'Left Curly Bracket', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x007c, name: 'Vertical Line', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x007d, name: 'Right Curly Bracket', cat: 'Punctuation', block: 'Basic Latin' },
    { cp: 0x007e, name: 'Tilde', cat: 'Symbol', block: 'Basic Latin' },
    { cp: 0x00a0, name: 'No-Break Space', cat: 'Separator', block: 'Latin-1 Supplement' },
    {
        cp: 0x00a1,
        name: 'Inverted Exclamation Mark',
        cat: 'Punctuation',
        block: 'Latin-1 Supplement',
    },
    { cp: 0x00a2, name: 'Cent Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00a3, name: 'Pound Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00a5, name: 'Yen Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00a9, name: 'Copyright Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00ae, name: 'Registered Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00b0, name: 'Degree Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00b1, name: 'Plus-Minus Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00b6, name: 'Pilcrow Sign', cat: 'Punctuation', block: 'Latin-1 Supplement' },
    { cp: 0x00d7, name: 'Multiplication Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x00f7, name: 'Division Sign', cat: 'Symbol', block: 'Latin-1 Supplement' },
    { cp: 0x2013, name: 'En Dash', cat: 'Punctuation', block: 'General Punctuation' },
    { cp: 0x2014, name: 'Em Dash', cat: 'Punctuation', block: 'General Punctuation' },
    {
        cp: 0x2018,
        name: 'Left Single Quotation Mark',
        cat: 'Punctuation',
        block: 'General Punctuation',
    },
    {
        cp: 0x2019,
        name: 'Right Single Quotation Mark',
        cat: 'Punctuation',
        block: 'General Punctuation',
    },
    {
        cp: 0x201c,
        name: 'Left Double Quotation Mark',
        cat: 'Punctuation',
        block: 'General Punctuation',
    },
    {
        cp: 0x201d,
        name: 'Right Double Quotation Mark',
        cat: 'Punctuation',
        block: 'General Punctuation',
    },
    { cp: 0x2026, name: 'Horizontal Ellipsis', cat: 'Punctuation', block: 'General Punctuation' },
    { cp: 0x2032, name: 'Prime', cat: 'Symbol', block: 'General Punctuation' },
    { cp: 0x2033, name: 'Double Prime', cat: 'Symbol', block: 'General Punctuation' },
    { cp: 0x20ac, name: 'Euro Sign', cat: 'Symbol', block: 'Currency Symbols' },
    { cp: 0x2122, name: 'Trade Mark Sign', cat: 'Symbol', block: 'Letterlike Symbols' },
    { cp: 0x2190, name: 'Leftwards Arrow', cat: 'Symbol', block: 'Arrows' },
    { cp: 0x2191, name: 'Upwards Arrow', cat: 'Symbol', block: 'Arrows' },
    { cp: 0x2192, name: 'Rightwards Arrow', cat: 'Symbol', block: 'Arrows' },
    { cp: 0x2193, name: 'Downwards Arrow', cat: 'Symbol', block: 'Arrows' },
    { cp: 0x21d2, name: 'Rightwards Double Arrow', cat: 'Symbol', block: 'Arrows' },
    { cp: 0x221e, name: 'Infinity', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2248, name: 'Almost Equal To', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2260, name: 'Not Equal To', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2264, name: 'Less-Than or Equal To', cat: 'Symbol', block: 'Mathematical Operators' },
    {
        cp: 0x2265,
        name: 'Greater-Than or Equal To',
        cat: 'Symbol',
        block: 'Mathematical Operators',
    },
    { cp: 0x2308, name: 'Left Ceiling', cat: 'Symbol', block: 'Miscellaneous Technical' },
    { cp: 0x2309, name: 'Right Ceiling', cat: 'Symbol', block: 'Miscellaneous Technical' },
    { cp: 0x230a, name: 'Left Floor', cat: 'Symbol', block: 'Miscellaneous Technical' },
    { cp: 0x230b, name: 'Right Floor', cat: 'Symbol', block: 'Miscellaneous Technical' },
    { cp: 0x25ca, name: 'Lozenge', cat: 'Symbol', block: 'Geometric Shapes' },
    { cp: 0x2605, name: 'Black Star', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2606, name: 'White Star', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2610, name: 'Ballot Box', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2611, name: 'Ballot Box with Check', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2612, name: 'Ballot Box with X', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2660, name: 'Black Spade Suit', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2663, name: 'Black Club Suit', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2665, name: 'Black Heart Suit', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2666, name: 'Black Diamond Suit', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x266a, name: 'Eighth Note', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x266b, name: 'Beamed Eighth Notes', cat: 'Symbol', block: 'Miscellaneous Symbols' },
    { cp: 0x2702, name: 'Black Scissors', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x2708, name: 'Airplane', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x270f, name: 'Pencil', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x2714, name: 'Heavy Check Mark', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x2716, name: 'Heavy Multiplication X', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x271d, name: 'Latin Cross', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x2764, name: 'Heavy Black Heart', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x27a4, name: 'Heavy Rightwards Arrow', cat: 'Symbol', block: 'Dingbats' },
    { cp: 0x00b2, name: 'Superscript Two', cat: 'Number', block: 'Latin-1 Supplement' },
    { cp: 0x00b3, name: 'Superscript Three', cat: 'Number', block: 'Latin-1 Supplement' },
    { cp: 0x00bc, name: 'Vulgar Fraction One Quarter', cat: 'Number', block: 'Latin-1 Supplement' },
    { cp: 0x00bd, name: 'Vulgar Fraction One Half', cat: 'Number', block: 'Latin-1 Supplement' },
    {
        cp: 0x00be,
        name: 'Vulgar Fraction Three Quarters',
        cat: 'Number',
        block: 'Latin-1 Supplement',
    },
    { cp: 0x200b, name: 'Zero Width Space', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x200c, name: 'Zero Width Non-Joiner', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x200d, name: 'Zero Width Joiner', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x200e, name: 'Left-To-Right Mark', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x200f, name: 'Right-To-Left Mark', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x2028, name: 'Line Separator', cat: 'Separator', block: 'General Punctuation' },
    { cp: 0x2029, name: 'Paragraph Separator', cat: 'Separator', block: 'General Punctuation' },
    { cp: 0x202a, name: 'Left-To-Right Embedding', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x202b, name: 'Right-To-Left Embedding', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x202c, name: 'Pop Directional Formatting', cat: 'Format', block: 'General Punctuation' },
    { cp: 0x202e, name: 'Right-To-Left Override', cat: 'Format', block: 'General Punctuation' },
    { cp: 0xfeff, name: 'Byte Order Mark', cat: 'Format', block: 'Arabic Presentation Forms-B' },
    { cp: 0xfffd, name: 'Replacement Character', cat: 'Other', block: 'Specials' },
    { cp: 0x0391, name: 'Greek Capital Letter Alpha', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x0392, name: 'Greek Capital Letter Beta', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x0393, name: 'Greek Capital Letter Gamma', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03a9, name: 'Greek Capital Letter Omega', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03b1, name: 'Greek Small Letter Alpha', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03b2, name: 'Greek Small Letter Beta', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03b3, name: 'Greek Small Letter Gamma', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03c0, name: 'Greek Small Letter Pi', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x03c9, name: 'Greek Small Letter Omega', cat: 'Letter', block: 'Greek and Coptic' },
    { cp: 0x2200, name: 'For All', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2202, name: 'Partial Differential', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2203, name: 'There Exists', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2205, name: 'Empty Set', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2207, name: 'Nabla', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2208, name: 'Element Of', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2209, name: 'Not An Element Of', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2211, name: 'N-Ary Summation', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2212, name: 'Minus Sign', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x221a, name: 'Square Root', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x222b, name: 'Integral', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2282, name: 'Subset Of', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x2283, name: 'Superset Of', cat: 'Symbol', block: 'Mathematical Operators' },
    { cp: 0x22a5, name: 'Up Tack', cat: 'Symbol', block: 'Mathematical Operators' },
    {
        cp: 0x27e8,
        name: 'Mathematical Left Angle Bracket',
        cat: 'Symbol',
        block: 'Miscellaneous Mathematical Symbols-A',
    },
    {
        cp: 0x27e9,
        name: 'Mathematical Right Angle Bracket',
        cat: 'Symbol',
        block: 'Miscellaneous Mathematical Symbols-A',
    },
];
function toUtf8Hex(codepoint: number): string {
    const bytes: number[] = [];
    if (codepoint <= 0x7f) {
        bytes.push(codepoint);
    } else if (codepoint <= 0x7ff) {
        bytes.push(0xc0 | (codepoint >> 6));
        bytes.push(0x80 | (codepoint & 0x3f));
    } else if (codepoint <= 0xffff) {
        bytes.push(0xe0 | (codepoint >> 12));
        bytes.push(0x80 | ((codepoint >> 6) & 0x3f));
        bytes.push(0x80 | (codepoint & 0x3f));
    } else {
        bytes.push(0xf0 | (codepoint >> 18));
        bytes.push(0x80 | ((codepoint >> 12) & 0x3f));
        bytes.push(0x80 | ((codepoint >> 6) & 0x3f));
        bytes.push(0x80 | (codepoint & 0x3f));
    }
    return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}
function buildEntry(data: {
    cp: number;
    name: string;
    cat: UnicodeCategory;
    block: string;
}): UnicodeEntry {
    const cp = data.cp;
    const hex = cp.toString(16).toUpperCase().padStart(4, '0');
    const jsHex = cp.toString(16).toUpperCase();
    return {
        char: cp <= 0xffff ? String.fromCodePoint(cp) : String.fromCodePoint(cp),
        codepoint: cp,
        name: data.name,
        category: data.cat,
        block: data.block,
        htmlDecimal: `&#${cp};`,
        htmlHex: `&#x${hex};`,
        css: cp <= 0xffff ? `\\${hex}` : `\\${hex}`,
        js: cp > 0xffff ? `\\u{${jsHex}}` : `\\u${jsHex.padStart(4, '0')}`,
        utf8Bytes: toUtf8Hex(cp),
    };
}
let cachedEntries: UnicodeEntry[] | null = null;
export function getAllEntries(): UnicodeEntry[] {
    if (cachedEntries) return cachedEntries;
    cachedEntries = COMMON_CHARS.map(buildEntry);
    return cachedEntries;
}
export function searchUnicode(query: string): UnicodeEntry[] {
    const q = query.trim().toLowerCase();
    if (!q) return getAllEntries();
    const entries = getAllEntries();
    const codepointMatch = q.match(/^(?:u\+|0x|&#x?|\\u\{?)([0-9a-f]+)\}?;?$/i);
    if (codepointMatch) {
        const cp = parseInt(codepointMatch[1], 16);
        const found = entries.find((e) => e.codepoint === cp);
        if (found) return [found];
        if (!isNaN(cp) && cp >= 0 && cp <= 0x10ffff) {
            return [
                buildEntry({
                    cp,
                    name: `Unicode Character U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
                    cat: 'Other',
                    block: 'Unknown',
                }),
            ];
        }
    }
    const decimalMatch = q.match(/^&#([0-9]+);?$/);
    if (decimalMatch) {
        const cp = parseInt(decimalMatch[1], 10);
        const found = entries.find((e) => e.codepoint === cp);
        if (found) return [found];
        if (!isNaN(cp) && cp >= 0 && cp <= 0x10ffff) {
            return [
                buildEntry({
                    cp,
                    name: `Unicode Character U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
                    cat: 'Other',
                    block: 'Unknown',
                }),
            ];
        }
    }
    const results: UnicodeEntry[] = [];
    for (const entry of entries) {
        if (entry.name.toLowerCase().includes(q)) {
            results.push(entry);
            continue;
        }
        if (entry.char === q) {
            results.push(entry);
            continue;
        }
        const hex = entry.codepoint.toString(16).toLowerCase();
        if (hex.includes(q) || `u+${hex}`.includes(q)) {
            results.push(entry);
            continue;
        }
        if (entry.block.toLowerCase().includes(q)) {
            results.push(entry);
            continue;
        }
    }
    if (q.length === 1 && !results.length) {
        const cp = q.codePointAt(0) ?? 0;
        if (cp >= 0x20) {
            results.push(
                buildEntry({
                    cp,
                    name: `Unicode Character U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
                    cat: 'Other',
                    block: 'Unknown',
                }),
            );
        }
    }
    return results;
}
export const ALL_CATEGORIES: (UnicodeCategory | 'all')[] = [
    'all',
    'Symbol',
    'Punctuation',
    'Letter',
    'Number',
    'Control',
    'Format',
    'Separator',
    'Mark',
    'Other',
];
function categoryOf(ch: string): UnicodeCategory {
    if (/\p{L}/u.test(ch)) return 'Letter';
    if (/\p{N}/u.test(ch)) return 'Number';
    if (/\p{P}/u.test(ch)) return 'Punctuation';
    if (/\p{S}/u.test(ch)) return 'Symbol';
    if (/\p{M}/u.test(ch)) return 'Mark';
    if (/\p{Z}/u.test(ch)) return 'Separator';
    if (/\p{Cc}/u.test(ch)) return 'Control';
    if (/\p{Cf}/u.test(ch)) return 'Format';
    return 'Other';
}
const BLOCKS: [start: number, name: string][] = [
    [0x0000, 'Basic Latin'],
    [0x0080, 'Latin-1 Supplement'],
    [0x0100, 'Latin Extended-A'],
    [0x0180, 'Latin Extended-B'],
    [0x0250, 'IPA Extensions'],
    [0x02b0, 'Spacing Modifier Letters'],
    [0x0300, 'Combining Diacritical Marks'],
    [0x0370, 'Greek and Coptic'],
    [0x0400, 'Cyrillic'],
    [0x0530, 'Armenian'],
    [0x0590, 'Hebrew'],
    [0x0600, 'Arabic'],
    [0x0700, 'Syriac'],
    [0x0780, 'Thaana'],
    [0x07c0, 'NKo'],
    [0x0800, 'Samaritan'],
    [0x0900, 'Devanagari'],
    [0x0980, 'Bengali'],
    [0x0a00, 'Gurmukhi'],
    [0x0a80, 'Gujarati'],
    [0x0b00, 'Oriya'],
    [0x0b80, 'Tamil'],
    [0x0c00, 'Telugu'],
    [0x0c80, 'Kannada'],
    [0x0d00, 'Malayalam'],
    [0x0d80, 'Sinhala'],
    [0x0e00, 'Thai'],
    [0x0e80, 'Lao'],
    [0x0f00, 'Tibetan'],
    [0x1000, 'Myanmar'],
    [0x10a0, 'Georgian'],
    [0x1100, 'Hangul Jamo'],
    [0x1200, 'Ethiopic'],
    [0x13a0, 'Cherokee'],
    [0x1400, 'Unified Canadian Aboriginal Syllabics'],
    [0x1680, 'Ogham'],
    [0x16a0, 'Runic'],
    [0x1700, 'Tagalog'],
    [0x1780, 'Khmer'],
    [0x1800, 'Mongolian'],
    [0x1d00, 'Phonetic Extensions'],
    [0x1e00, 'Latin Extended Additional'],
    [0x1f00, 'Greek Extended'],
    [0x2000, 'General Punctuation'],
    [0x2070, 'Superscripts and Subscripts'],
    [0x20a0, 'Currency Symbols'],
    [0x20d0, 'Combining Diacritical Marks for Symbols'],
    [0x2100, 'Letterlike Symbols'],
    [0x2150, 'Number Forms'],
    [0x2190, 'Arrows'],
    [0x2200, 'Mathematical Operators'],
    [0x2300, 'Miscellaneous Technical'],
    [0x2400, 'Control Pictures'],
    [0x2460, 'Enclosed Alphanumerics'],
    [0x2500, 'Box Drawing'],
    [0x2580, 'Block Elements'],
    [0x25a0, 'Geometric Shapes'],
    [0x2600, 'Miscellaneous Symbols'],
    [0x2700, 'Dingbats'],
    [0x27c0, 'Miscellaneous Mathematical Symbols-A'],
    [0x2800, 'Braille Patterns'],
    [0x2900, 'Supplemental Arrows-B'],
    [0x2c00, 'Glagolitic'],
    [0x2e80, 'CJK Radicals Supplement'],
    [0x3000, 'CJK Symbols and Punctuation'],
    [0x3040, 'Hiragana'],
    [0x30a0, 'Katakana'],
    [0x3100, 'Bopomofo'],
    [0x3130, 'Hangul Compatibility Jamo'],
    [0x3200, 'Enclosed CJK Letters and Months'],
    [0x3400, 'CJK Unified Ideographs Extension A'],
    [0x4dc0, 'Yijing Hexagram Symbols'],
    [0x4e00, 'CJK Unified Ideographs'],
    [0xa000, 'Yi Syllables'],
    [0xac00, 'Hangul Syllables'],
    [0xd800, 'Surrogates'],
    [0xe000, 'Private Use Area'],
    [0xf900, 'CJK Compatibility Ideographs'],
    [0xfb00, 'Alphabetic Presentation Forms'],
    [0xfe00, 'Variation Selectors'],
    [0xfe10, 'Vertical Forms'],
    [0xfe20, 'Combining Half Marks'],
    [0xfe30, 'CJK Compatibility Forms'],
    [0xfe70, 'Arabic Presentation Forms-B'],
    [0xff00, 'Halfwidth and Fullwidth Forms'],
    [0xfff0, 'Specials'],
    [0x10000, 'Supplementary planes'],
    [0x1d400, 'Mathematical Alphanumeric Symbols'],
    [0x1d800, 'Supplementary planes'],
    [0x1f000, 'Mahjong and game symbols'],
    [0x1f100, 'Enclosed Alphanumeric Supplement'],
    [0x1f200, 'Enclosed Ideographic Supplement'],
    [0x1f300, 'Miscellaneous Symbols and Pictographs'],
    [0x1f600, 'Emoticons'],
    [0x1f650, 'Ornamental Dingbats'],
    [0x1f680, 'Transport and Map Symbols'],
    [0x1f700, 'Alchemical and geometric symbols'],
    [0x1f900, 'Supplemental Symbols and Pictographs'],
    [0x1fa00, 'Chess Symbols'],
    [0x1fa70, 'Symbols and Pictographs Extended-A'],
    [0x1fb00, 'Symbols for Legacy Computing'],
    [0x20000, 'CJK Unified Ideographs Extension B and later'],
    [0x30000, 'CJK Unified Ideographs Extension G and later'],
    [0xe0000, 'Tags'],
    [0xe0100, 'Variation Selectors Supplement'],
    [0xf0000, 'Supplementary Private Use Area'],
];

export const blockOf = (cp: number) => BLOCKS.findLast(([start]) => start <= cp)?.[1] ?? 'Unknown';

const MARK_NAMES: Record<string, string> = {
    '\u0300': 'Grave',
    '\u0301': 'Acute',
    '\u0302': 'Circumflex',
    '\u0303': 'Tilde',
    '\u0304': 'Macron',
    '\u0306': 'Breve',
    '\u0307': 'Dot Above',
    '\u0308': 'Diaeresis',
    '\u030a': 'Ring Above',
    '\u030b': 'Double Acute',
    '\u030c': 'Caron',
    '\u0323': 'Dot Below',
    '\u0327': 'Cedilla',
    '\u0328': 'Ogonek',
    '\u0309': 'Hook Above',
    '\u031b': 'Horn',
    '\u0326': 'Comma Below',
    '\u0331': 'Line Below',
};

const NAMED: Record<number, string> = Object.fromEntries(
    `A0 No-Break Space|A1 Inverted Exclamation Mark|A2 Cent Sign|A3 Pound Sign|A4 Currency Sign|A5 Yen Sign|A6 Broken Bar|A7 Section Sign|A8 Diaeresis|A9 Copyright Sign|AA Feminine Ordinal Indicator|AB Left-Pointing Double Angle Quotation Mark|AC Not Sign|AD Soft Hyphen|AE Registered Sign|AF Macron|B0 Degree Sign|B1 Plus-Minus Sign|B2 Superscript Two|B3 Superscript Three|B4 Acute Accent|B5 Micro Sign|B6 Pilcrow Sign|B7 Middle Dot|B8 Cedilla|B9 Superscript One|BA Masculine Ordinal Indicator|BB Right-Pointing Double Angle Quotation Mark|BC Vulgar Fraction One Quarter|BD Vulgar Fraction One Half|BE Vulgar Fraction Three Quarters|BF Inverted Question Mark|C6 Latin Capital Letter Ae|D0 Latin Capital Letter Eth|D7 Multiplication Sign|D8 Latin Capital Letter O With Stroke|DE Latin Capital Letter Thorn|DF Latin Small Letter Sharp S|E6 Latin Small Letter Ae|F0 Latin Small Letter Eth|F7 Division Sign|F8 Latin Small Letter O With Stroke|FE Latin Small Letter Thorn|110 Latin Capital Letter D With Stroke|111 Latin Small Letter D With Stroke|126 Latin Capital Letter H With Stroke|127 Latin Small Letter H With Stroke|131 Latin Small Letter Dotless I|132 Latin Capital Ligature Ij|133 Latin Small Ligature Ij|138 Latin Small Letter Kra|13F Latin Capital Letter L With Middle Dot|140 Latin Small Letter L With Middle Dot|141 Latin Capital Letter L With Stroke|142 Latin Small Letter L With Stroke|149 Latin Small Letter N Preceded By Apostrophe|14A Latin Capital Letter Eng|14B Latin Small Letter Eng|152 Latin Capital Ligature Oe|153 Latin Small Ligature Oe|166 Latin Capital Letter T With Stroke|167 Latin Small Letter T With Stroke|17F Latin Small Letter Long S|1E9E Latin Capital Letter Sharp S|401 Cyrillic Capital Letter Io|451 Cyrillic Small Letter Io|3C2 Greek Small Letter Final Sigma|2002 En Space|2003 Em Space|2009 Thin Space|200B Zero Width Space|200C Zero Width Non-Joiner|200D Zero Width Joiner|200E Left-To-Right Mark|200F Right-To-Left Mark|2010 Hyphen|2011 Non-Breaking Hyphen|2013 En Dash|2014 Em Dash|2018 Left Single Quotation Mark|2019 Right Single Quotation Mark|201A Single Low-9 Quotation Mark|201C Left Double Quotation Mark|201D Right Double Quotation Mark|201E Double Low-9 Quotation Mark|2020 Dagger|2021 Double Dagger|2022 Bullet|2026 Horizontal Ellipsis|2028 Line Separator|2029 Paragraph Separator|202F Narrow No-Break Space|2030 Per Mille Sign|2032 Prime|2033 Double Prime|2039 Single Left-Pointing Angle Quotation Mark|203A Single Right-Pointing Angle Quotation Mark|2060 Word Joiner|20A6 Naira Sign|20A9 Won Sign|20AA New Sheqel Sign|20AC Euro Sign|20B1 Peso Sign|20B9 Indian Rupee Sign|20BA Turkish Lira Sign|20BD Ruble Sign|20BF Bitcoin Sign|9F3 Bengali Rupee Sign|E3F Thai Currency Symbol Baht|2103 Degree Celsius|2109 Degree Fahrenheit|2116 Numero Sign|2122 Trade Mark Sign|2190 Leftwards Arrow|2191 Upwards Arrow|2192 Rightwards Arrow|2193 Downwards Arrow|2194 Left Right Arrow|21D2 Rightwards Double Arrow|21D4 Left Right Double Arrow|2202 Partial Differential|2206 Increment|220F N-Ary Product|2211 N-Ary Summation|2212 Minus Sign|221A Square Root|221E Infinity|222B Integral|2248 Almost Equal To|2260 Not Equal To|2264 Less-Than Or Equal To|2265 Greater-Than Or Equal To|FEFF Zero Width No-Break Space|FFFD Replacement Character`
        .split('|')
        .map((entry) => [
            parseInt(entry.slice(0, entry.indexOf(' ')), 16),
            entry.slice(entry.indexOf(' ') + 1),
        ]),
);

const GREEK =
    'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lamda Mu Nu Xi Omicron Pi Rho - Sigma Tau Upsilon Phi Chi Psi Omega'.split(
        ' ',
    );
const CYRILLIC =
    'A,Be,Ve,Ghe,De,Ie,Zhe,Ze,I,Short I,Ka,El,Em,En,O,Pe,Er,Es,Te,U,Ef,Ha,Tse,Che,Sha,Shcha,Hard Sign,Yeru,Soft Sign,E,Yu,Ya'.split(
        ',',
    );
const HANGUL_LEAD = 'G,Gg,N,D,Dd,R,M,B,Bb,S,Ss,,J,Jj,C,K,T,P,H'.split(',');
const HANGUL_VOWEL = 'a,ae,ya,yae,eo,e,yeo,ye,o,wa,wae,oe,yo,u,weo,we,wi,yu,eu,yi,i'.split(',');
const HANGUL_TAIL = ',g,gg,gs,n,nj,nh,d,l,lg,lm,lb,ls,lt,lp,lh,m,b,bs,s,ss,ng,j,c,k,t,p,h'.split(
    ',',
);

const titled = (name: string) =>
    name.replace(
        /(^|[\s-])(\p{L})/gu,
        (_, gap: string, letter: string) => gap + letter.toUpperCase(),
    );

const EMOJI_NAMES = new Map(
    emojiGroups.flatMap(({ emojis }) =>
        emojis.map(({ emoji, name }) => [emoji.replace(/\uFE0F/g, ''), titled(name)] as const),
    ),
);

function scriptName(cp: number): string | undefined {
    if (NAMED[cp]) return NAMED[cp];
    const greek =
        cp >= 0x391 && cp <= 0x3a9 ? cp - 0x391 : cp >= 0x3b1 && cp <= 0x3c9 ? cp - 0x3b1 : -1;
    if (greek >= 0 && GREEK[greek] !== '-')
        return `Greek ${cp < 0x3b1 ? 'Capital' : 'Small'} Letter ${GREEK[greek]}`;
    if (cp >= 0x410 && cp <= 0x44f)
        return `Cyrillic ${cp < 0x430 ? 'Capital' : 'Small'} Letter ${CYRILLIC[(cp - 0x410) % 32]}`;
    if (cp >= 0xac00 && cp <= 0xd7a3) {
        const at = cp - 0xac00;
        const syllable =
            HANGUL_LEAD[Math.floor(at / 588)] +
            HANGUL_VOWEL[Math.floor((at % 588) / 28)] +
            HANGUL_TAIL[at % 28];
        return `Hangul Syllable ${syllable.charAt(0).toUpperCase()}${syllable.slice(1)}`;
    }
    return EMOJI_NAMES.get(String.fromCodePoint(cp));
}

const GREEK_MARKS: Record<string, string> = { '\u0301': 'Tonos', '\u0308': 'Dialytika' };

const DIGITS = 'Zero One Two Three Four Five Six Seven Eight Nine'.split(' ');

function nameOf(ch: string, cp: number): string | undefined {
    if (/^[0-9]$/.test(ch)) return `Digit ${DIGITS[cp - 48]}`;
    if (/^[A-Za-z]$/.test(ch))
        return `Latin ${ch === ch.toUpperCase() ? 'Capital' : 'Small'} Letter ${ch.toUpperCase()}`;
    if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || cp >= 0x20000)
        if (/\p{L}/u.test(ch)) return `CJK Unified Ideograph-${cp.toString(16).toUpperCase()}`;
    const own = scriptName(cp);
    if (own) return own;
    const [base, ...marks] = ch.normalize('NFD');
    const baseCode = base?.codePointAt(0) ?? 0;
    const baseName =
        base && base !== ch ? (nameOf(base, baseCode) ?? scriptName(baseCode)) : undefined;
    if (
        baseName &&
        /Letter/.test(baseName) &&
        marks.length &&
        marks.every((mark) => MARK_NAMES[mark])
    )
        return `${baseName} With ${marks
            .map((mark) => (baseName.startsWith('Greek') && GREEK_MARKS[mark]) || MARK_NAMES[mark])
            .join(' And ')}`;
    return scriptName(cp);
}

export function describeChar(ch: string): UnicodeEntry {
    const cp = ch.codePointAt(0) ?? 0;
    const known = getAllEntries().find((e) => e.codepoint === cp);
    if (known) return known;
    const cat = categoryOf(ch);
    const hex = cp.toString(16).toUpperCase().padStart(4, '0');
    return buildEntry({ cp, name: nameOf(ch, cp) ?? `${cat} U+${hex}`, cat, block: blockOf(cp) });
}

console.assert(
    describeChar('A').name === 'Latin Capital Letter A' &&
        describeChar('é').name === 'Latin Small Letter E With Acute' &&
        describeChar('é').block === 'Latin-1 Supplement' &&
        describeChar('日').block === 'CJK Unified Ideographs' &&
        describeChar('😀').block === 'Emoticons' &&
        describeChar('ß').name === 'Latin Small Letter Sharp S' &&
        describeChar('😀').name === 'Grinning Face' &&
        describeChar('❤').name === 'Heavy Black Heart' &&
        describeChar('Ё').name === 'Cyrillic Capital Letter Io' &&
        describeChar('й').name === 'Cyrillic Small Letter Short I' &&
        describeChar('ω').name === 'Greek Small Letter Omega' &&
        describeChar('Ж').name === 'Cyrillic Capital Letter Zhe' &&
        describeChar('한').name === 'Hangul Syllable Han' &&
        describeChar('ș').name === 'Latin Small Letter S With Comma Below' &&
        describeChar('ệ').name === 'Latin Small Letter E With Dot Below And Circumflex' &&
        describeChar('ώ').name === 'Greek Small Letter Omega With Tonos' &&
        describeChar('—').name === 'Em Dash',
    'characters get a name and a block',
);
