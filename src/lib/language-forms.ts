export const LANGUAGES = {
    en: 'English',
    bn: 'বাংলা',
    es: 'Español',
    hi: 'हिन्दी',
    ar: 'العربية',
    fr: 'Français',
};
export type Language = keyof typeof LANGUAGES;

const RIGHT_TO_LEFT = new Set(['ar', 'ur', 'fa']);
export const directionOf = (language: Language) => (RIGHT_TO_LEFT.has(language) ? 'rtl' : 'ltr');

const FULL_STOPS: Partial<Record<Language, string>> = { bn: '।', hi: '।' };
export const fullStop = (language: Language) => FULL_STOPS[language] ?? '.';

export function listOf(language: Language, words: string[], joined: boolean) {
    if (language === 'bn')
        return joined
            ? `${words.slice(0, -1).join(', ')} ও ${words.at(-1) ?? ''}`
            : words.join(', ');
    if (joined) return new Intl.ListFormat(language, { type: 'conjunction' }).format(words);
    return words.join(directionOf(language) === 'rtl' ? '، ' : ', ');
}

export type DateParts = { weekday?: number; day: number; month: number; year?: number };

const BANGLA_MONTHS =
    'জানুয়ারি ফেব্রুয়ারি মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টেম্বর অক্টোবর নভেম্বর ডিসেম্বর'.split(' ');
const BANGLA_WEEKDAYS = 'রবিবার সোমবার মঙ্গলবার বুধবার বৃহস্পতিবার শুক্রবার শনিবার'.split(' ');

export function dateIn(language: Language, { weekday, day, month, year }: DateParts) {
    if (language === 'bn')
        return [
            weekday === undefined ? '' : `${BANGLA_WEEKDAYS[weekday]},`,
            day,
            BANGLA_MONTHS[month],
            year,
        ]
            .filter(Boolean)
            .join(' ');
    const written = (date: Date, options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(language, {
            ...options,
            timeZone: 'UTC',
            calendar: 'gregory',
            numberingSystem: 'latn',
        }).format(date);
    const date = new Date(Date.UTC(year ?? 2024, month, day));
    const plain: Intl.DateTimeFormatOptions = {
        day: 'numeric',
        month: 'long',
        year: year ? 'numeric' : undefined,
    };
    if (weekday === undefined) return written(date, plain);
    if (year && date.getUTCDay() === weekday) return written(date, { ...plain, weekday: 'long' });
    const named = written(new Date(Date.UTC(2023, 0, 1 + weekday)), { weekday: 'long' });
    return listOf(language, [named, written(date, plain)], false);
}

const TECHNICAL = /[A-Za-z_\\={}#@^*]|\d\.\d+\.\d|\d{4}-\d\d-\d\d/;

export function banglaDigits(text: string) {
    let after = '';
    return text.replace(/যেমন[^।?]*|“[^”]*”|\S+/g, (word) => {
        const before = after;
        after = word;
        return /^(?:যেমন|“)/.test(word) ||
            TECHNICAL.test(word) ||
            /^[(“]?[A-Z][A-Za-z.-]*$/.test(before)
            ? word
            : word.replace(/\d/g, (digit) => String.fromCharCode(0x9e6 + Number(digit)));
    });
}

const LATIN_RUN =
    /(?<![\p{L}\d.,:/-])\d[\d.,]*(?:%| ?[A-Za-z°µ×][\w./°²³-]*(?: [A-Za-z][\w-]*)*(?: \d[\d.,]*)?)/gu;
const THOUSANDS = /(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g;
const FROM_RIGHT = /[\u0590-\u08ff]/;

function rightToLeft(text: string) {
    if (!FROM_RIGHT.test(text))
        return /[A-Za-z]/.test(text) && /[^A-Za-z ]/.test(text) ? `\u2066${text}\u2069` : text;
    const kept = text.replace(LATIN_RUN, (run) => `\u2066${run}\u2069`);
    return /[A-Za-z0-9]$/.test(kept) ? `${kept}\u200f` : kept;
}

export function digitsIn(language: Language, text: string) {
    if (language === 'bn') return banglaDigits(text);
    if (language === 'fr' || language === 'es')
        return text.replace(THOUSANDS, (number) => number.replaceAll(',', '\u202f'));
    return directionOf(language) === 'rtl' ? rightToLeft(text) : text;
}

console.assert(
    dateIn('bn', { weekday: 4, day: 7, month: 2, year: 2075 }) === 'বৃহস্পতিবার, 7 মার্চ 2075' &&
        dateIn('es', { day: 24, month: 5, year: 2068 }) === '24 de junio de 2068' &&
        dateIn('ar', { day: 5, month: 4 }) === '5 مايو',
    'a date is written the way each language writes it',
);
console.assert(
    listOf('bn', ['ক', 'খ', 'গ'], true) === 'ক, খ ও গ' &&
        listOf('es', ['a', 'b'], true) === 'a y b' &&
        listOf('ar', ['أ', 'ب'], false) === 'أ، ب',
    'a list is joined with the language’s own “and” and comma',
);
console.assert(
    banglaDigits('12টি ফাইল, SHA-256, ISO 8601, 192.168.0.1, যেমন 0 9 * * 1') ===
        '১২টি ফাইল, SHA-256, ISO 8601, 192.168.0.1, যেমন 0 9 * * 1',
    'counts get Bangla digits; standards, addresses and samples to type keep theirs',
);
console.assert(
    digitsIn('ar', 'الحجم 68 KB') === 'الحجم \u206668 KB\u2069' &&
        digitsIn('ar', 'مثل 10 to 20') === 'مثل \u206610 to 20\u2069' &&
        digitsIn('ar', 'صورة 4 × 6') === 'صورة \u20664 × 6\u2069' &&
        digitsIn('ar', 'شجرة JSON') === 'شجرة JSON\u200f' &&
        digitsIn('ar', '100 KB') === '\u2066100 KB\u2069' &&
        digitsIn('es', '100 KB') === '100 KB',
    'a size or a name in Latin letters keeps its order inside right-to-left text',
);
console.assert(
    digitsIn('fr', '17,537 jours') === '17\u202f537 jours' &&
        digitsIn('es', '1,234,567.5') === '1\u202f234\u202f567.5' &&
        digitsIn('hi', '17,537') === '17,537',
    'thousands are spaced where a comma means a decimal',
);

export const folded = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f\u064b-\u0655\u093c\u2066-\u2069\u200e\u200f]/g, '')
        .toLowerCase();

console.assert(
    folded('Imágenes') === 'imagenes' && folded('أداة') === folded('اداة'),
    'a search finds a word typed without its accents',
);
