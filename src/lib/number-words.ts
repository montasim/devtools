import { banglaNumberWords } from '@/lib/bangla-words';
import { cased } from '@/lib/calc-results';
import type { Language } from '@/lib/language-forms';

type Coin = [one: string, many: string];
type Money = Record<string, [Coin, Coin] | undefined>;
type Speaker = {
    whole: (value: bigint) => string;
    amount: (value: bigint, coin: Coin) => string;
    minus: string;
    point: string;
    and: string;
    money: Money;
};

const split = (value: bigint, size: bigint) => [value / size, value % size] as const;
const joined = (...words: string[]) => words.filter(Boolean).join(' ');

const SPANISH_ONES =
    'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(
        ' ',
    );
const SPANISH_TENS = 'treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ');
const SPANISH_HUNDREDS =
    'ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(
        ' ',
    );

const beforeNoun = (words: string) =>
    words.replace(/veintiuno$/, 'veintiún').replace(/\buno$/, 'un');

function spanish(value: bigint): string {
    const number = Number(value % 1000n);
    if (value < 30n) return SPANISH_ONES[number];
    if (value < 100n)
        return joined(
            SPANISH_TENS[Math.floor(number / 10) - 3],
            number % 10 ? `y ${SPANISH_ONES[number % 10]}` : '',
        );
    if (value === 100n) return 'cien';
    if (value < 1000n)
        return joined(
            SPANISH_HUNDREDS[Math.floor(number / 100) - 1],
            number % 100 ? spanish(value % 100n) : '',
        );
    for (const [size, one, many] of [
        [1_000_000_000_000_000_000n, 'un trillón', 'trillones'],
        [1_000_000_000_000n, 'un billón', 'billones'],
        [1_000_000n, 'un millón', 'millones'],
        [1000n, 'mil', 'mil'],
    ] as const) {
        const [count, rest] = split(value, size);
        if (count)
            return joined(
                count === 1n ? one : `${beforeNoun(spanish(count))} ${many}`,
                rest ? spanish(rest) : '',
            );
    }
    return '';
}

const FRENCH_ONES =
    'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(
        ' ',
    );
const FRENCH_TENS =
    'vingt trente quarante cinquante soixante soixante quatre-vingt quatre-vingt'.split(' ');

function french(value: bigint, last = true): string {
    const number = Number(value % 1000n);
    if (value < 20n) return FRENCH_ONES[number];
    if (value < 100n) {
        const ten = Math.floor(number / 10);
        const rest = ten === 7 || ten === 9 ? (number % 10) + 10 : number % 10;
        const word = FRENCH_TENS[ten - 2];
        if (!rest) return ten === 8 && last ? 'quatre-vingts' : word;
        return (rest === 1 || rest === 11) && ten < 8
            ? `${word} et ${FRENCH_ONES[rest]}`
            : `${word}-${FRENCH_ONES[rest]}`;
    }
    if (value < 1000n) {
        const [hundreds, rest] = split(value, 100n);
        const cent = hundreds > 1n && !rest && last ? 'cents' : 'cent';
        return joined(hundreds > 1n ? french(hundreds) : '', cent, rest ? french(rest, last) : '');
    }
    for (const [size, one] of [
        [1_000_000_000_000_000_000n, 'trillion'],
        [1_000_000_000_000n, 'billion'],
        [1_000_000_000n, 'milliard'],
        [1_000_000n, 'million'],
    ] as const) {
        const [count, rest] = split(value, size);
        if (count)
            return joined(
                french(count),
                count > 1n ? `${one}s` : one,
                rest ? french(rest, last) : '',
            );
    }
    const [count, rest] = split(value, 1000n);
    return joined(count > 1n ? french(count, false) : '', 'mille', rest ? french(rest, last) : '');
}

const HINDI_UNDER_HUNDRED =
    'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(
        ' ',
    );

function hindi(value: bigint): string {
    for (const [size, name] of [
        [10_000_000n, 'करोड़'],
        [100_000n, 'लाख'],
        [1000n, 'हज़ार'],
        [100n, 'सौ'],
    ] as const) {
        const [count, rest] = split(value, size);
        if (count) return joined(hindi(count), name, rest ? hindi(rest) : '');
    }
    return HINDI_UNDER_HUNDRED[Number(value)];
}

const ARABIC_ONES = 'صفر واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة'.split(' ');
const ARABIC_FEMININE = 'صفر واحدة اثنتان ثلاث أربع خمس ست سبع ثمان تسع عشر'.split(' ');
const ARABIC_TENS = 'عشرون ثلاثون أربعون خمسون ستون سبعون ثمانون تسعون'.split(' ');
const ARABIC_HUNDREDS = 'مئة مئتان ثلاثمئة أربعمئة خمسمئة ستمئة سبعمئة ثمانمئة تسعمئة'.split(' ');
const ARABIC_SCALES = [
    [1_000_000_000_000n, 'تريليون', 'تريليونان', 'تريليونات', 'تريليونًا'],
    [1_000_000_000n, 'مليار', 'ملياران', 'مليارات', 'مليارًا'],
    [1_000_000n, 'مليون', 'مليونان', 'ملايين', 'مليونًا'],
    [1000n, 'ألف', 'ألفان', 'آلاف', 'ألفًا'],
] as const;

function arabicSmall(number: number, feminine: boolean): string {
    const ones = feminine ? ARABIC_FEMININE : ARABIC_ONES;
    if (number <= 10) return ones[number];
    if (number === 11) return feminine ? 'إحدى عشرة' : 'أحد عشر';
    if (number === 12) return feminine ? 'اثنتا عشرة' : 'اثنا عشر';
    if (number === 18 && feminine) return 'ثماني عشرة';
    if (number < 20) return `${ones[number - 10]} ${feminine ? 'عشرة' : 'عشر'}`;
    const one = number % 10 === 1 && feminine ? 'إحدى' : ones[number % 10];
    return [number % 10 ? one : '', ARABIC_TENS[Math.floor(number / 10) - 2]]
        .filter(Boolean)
        .join(' و');
}

const arabicBefore = (words: string) =>
    words
        .replace(/مئتان$/, 'مئتا')
        .replace(/(ألف|مليون|مليار|تريليون)ان$/, '$1ا')
        .replace(/(ألف|مليون|مليار|تريليون)ًا$/, '$1');

function arabic(value: bigint, feminine = false): string {
    if (!value) return ARABIC_ONES[0];
    const words: string[] = [];
    let rest = value;
    for (const [size, one, two, few, many] of ARABIC_SCALES) {
        const [count, left] = split(rest, size);
        rest = left;
        if (!count) continue;
        const end = count % 100n;
        words.push(
            count === 1n
                ? one
                : count === 2n
                  ? two
                  : `${arabicBefore(arabic(count))} ${end >= 3n && end <= 10n ? few : end > 10n ? many : one}`,
        );
    }
    const [hundreds, small] = split(rest, 100n);
    if (hundreds) words.push(ARABIC_HUNDREDS[Number(hundreds) - 1]);
    if (small) words.push(arabicSmall(Number(small), feminine));
    return words.join(' و');
}

function arabicAmount(value: bigint, [one, forms]: Coin): string {
    const [two, few, many, gender] = forms.split('|');
    if (value === 1n) return `${one} ${gender ? 'واحدة' : 'واحد'}`;
    if (value === 2n) return two;
    const end = value % 100n;
    if (value > 100n && (end === 1n || end === 2n))
        return `${arabic(value - end)} و${end === 1n ? one : two}`;
    const noun = end >= 3n && end <= 10n ? few : end > 10n ? many : one;
    return `${arabicBefore(arabic(value, !!gender))} ${noun}`;
}

const spoken =
    (whole: (value: bigint) => string, single: (value: bigint) => boolean) =>
    (value: bigint, [one, many]: Coin) =>
        joined(
            beforeNoun(whole(value)),
            value >= 1_000_000n && value % 1_000_000n === 0n
                ? /^[aeiou]/.test(many) && whole === (french as typeof whole)
                    ? `d’${many}`
                    : `de ${many}`
                : single(value)
                  ? one
                  : many,
        );

const SPEAKERS: Record<Exclude<Language, 'en' | 'bn'>, Speaker> = {
    es: {
        whole: spanish,
        amount: spoken(spanish, (value) => value === 1n),
        minus: 'menos',
        point: 'coma',
        and: ' con ',
        money: {
            USD: [
                ['dólar', 'dólares'],
                ['centavo', 'centavos'],
            ],
            EUR: [
                ['euro', 'euros'],
                ['céntimo', 'céntimos'],
            ],
            GBP: [
                ['libra', 'libras'],
                ['penique', 'peniques'],
            ],
            BDT: [
                ['taka', 'takas'],
                ['paisa', 'paisas'],
            ],
            INR: [
                ['rupia', 'rupias'],
                ['paisa', 'paisas'],
            ],
        },
    },
    fr: {
        whole: (value) => french(value),
        amount: spoken(french as (value: bigint) => string, (value) => value < 2n),
        minus: 'moins',
        point: 'virgule',
        and: ' et ',
        money: {
            USD: [
                ['dollar', 'dollars'],
                ['cent', 'cents'],
            ],
            EUR: [
                ['euro', 'euros'],
                ['centime', 'centimes'],
            ],
            GBP: [
                ['livre', 'livres'],
                ['penny', 'pence'],
            ],
            BDT: [
                ['taka', 'takas'],
                ['paisa', 'paisas'],
            ],
            INR: [
                ['roupie', 'roupies'],
                ['paisa', 'paisas'],
            ],
        },
    },
    hi: {
        whole: hindi,
        amount: (value, [one, many]) => joined(hindi(value), value === 1n ? one : many),
        minus: 'माइनस',
        point: 'दशमलव',
        and: ' ',
        money: {
            USD: [
                ['डॉलर', 'डॉलर'],
                ['सेंट', 'सेंट'],
            ],
            EUR: [
                ['यूरो', 'यूरो'],
                ['सेंट', 'सेंट'],
            ],
            GBP: [
                ['पाउंड', 'पाउंड'],
                ['पेनी', 'पेंस'],
            ],
            BDT: [
                ['टका', 'टका'],
                ['पैसा', 'पैसे'],
            ],
            INR: [
                ['रुपया', 'रुपये'],
                ['पैसा', 'पैसे'],
            ],
        },
    },
    ar: {
        whole: (value) => arabic(value),
        amount: arabicAmount,
        minus: 'سالب',
        point: 'فاصلة',
        and: ' و',
        money: {
            USD: [
                ['دولار', 'دولاران|دولارات|دولارًا'],
                ['سنت', 'سنتان|سنتات|سنتًا'],
            ],
            EUR: [
                ['يورو', 'اثنان يورو|يورو|يورو'],
                ['سنت', 'سنتان|سنتات|سنتًا'],
            ],
            GBP: [
                ['جنيه', 'جنيهان|جنيهات|جنيهًا'],
                ['بنس', 'بنسان|بنسات|بنسًا'],
            ],
            BDT: [
                ['تاكا', 'اثنان تاكا|تاكا|تاكا'],
                ['بيسة', 'بيستان|بيسات|بيسة|f'],
            ],
            INR: [
                ['روبية', 'روبيتان|روبيات|روبية|f'],
                ['بيسة', 'بيستان|بيسات|بيسة|f'],
            ],
        },
    },
};

const FEMININE = /^(?:libra|rupia|paisa|livre|roupie)/;

function gendered(words: string, noun: string, language: Language) {
    if (!FEMININE.test(noun)) return words;
    if (language === 'fr') return words.replace(/\bun(?= \S+$)/, 'une');
    return words
        .replace(/veintiún(?= \S+$)/, 'veintiuna')
        .replace(/\bun(?= \S+$)/, 'una')
        .replace(/cientos\b(?!.* (?:m|b|tr)ill(?:ón|ones))/g, 'cientas')
        .replace(/quinientos\b(?!.* (?:m|b|tr)ill(?:ón|ones))/g, 'quinientas');
}

export function numberWords(language: Language, written: string) {
    if (language === 'en') return undefined;
    if (language === 'bn') return banglaNumberWords(written);
    const read = /^(?:([A-Z]{3}) )?([-−]?)([\d,]+)(?:\.(\d+))?/.exec(written);
    if (!read) return undefined;
    const [, currency = '', minus, digits = '0', part = ''] = read;
    const { amount, whole, money, ...words } = SPEAKERS[language];
    const value = BigInt(digits.replaceAll(',', ''));
    const start = minus ? `${words.minus} ` : '';
    const coins = money[currency];
    if (coins) {
        const said = coins.map((coin, at) => {
            const count = at ? BigInt(part || 0) : value;
            return at && !count ? '' : gendered(amount(count, coin), coin[0], language);
        });
        return start + said.filter(Boolean).join(words.and);
    }
    const decimals = [...part].map((digit) => whole(BigInt(digit)));
    return start + joined(whole(value), ...(part ? [words.point, ...decimals] : []));
}

const ONLY: Partial<Record<Language, string>> = {
    ar: 'فقط',
    bn: 'মাত্র',
    es: 'solamente',
    fr: 'seulement',
    hi: 'मात्र',
};

export function chosenWords(
    language: Language,
    written: string,
    { ordinal, only, letters }: Record<string, string | number | boolean | undefined>,
) {
    const said = ordinal === true ? undefined : numberWords(language, written);
    return said && cased(only === true ? `${said} ${ONLY[language]}` : said, letters);
}

const LAKH_LANGUAGES = ['bn', 'hi'];

export function wordsNote(
    language: Language,
    { ordinal, scale, currency }: Record<string, string | number | boolean | undefined>,
) {
    if (language === 'en') return '';
    if (ordinal === true) return 'Ordinals are written in English';
    const lakhs = LAKH_LANGUAGES.includes(language);
    const unused = lakhs
        ? scale === 'Million and billion' && currency !== undefined
        : scale === 'Lakh and crore';
    return unused ? 'Large numbers changes English words only' : '';
}

const says = (language: Language, written: string, words: string) =>
    console.assert(
        numberWords(language, written) === words,
        `${language} ${written}: ${numberWords(language, written) ?? ''}`,
    );
says('es', '21,021', 'veintiún mil veintiuno');
says('es', 'USD 1,000,000.50', 'un millón de dólares con cincuenta centavos');
says('es', 'INR 221', 'doscientas veintiuna rupias');
says('es', 'GBP 200,200,200', 'doscientos millones doscientas mil doscientas libras');
says('es', '1,000,000,000,000,000,000', 'un trillón');
says('fr', '80,091', 'quatre-vingt mille quatre-vingt-onze');
says('fr', '271.80', 'deux cent soixante et onze virgule huit zéro');
says('fr', 'EUR 2,000,000', 'deux millions d’euros');
says('fr', 'GBP 1.01', 'une livre et un penny');
says('hi', 'INR 12,345,678.50', 'एक करोड़ तेईस लाख पैंतालीस हज़ार छह सौ अठहत्तर रुपये पचास पैसे');
says('ar', '3,125', 'ثلاثة آلاف ومئة وخمسة وعشرون');
says('ar', 'USD 11,003.25', 'أحد عشر ألفًا وثلاثة دولارات وخمسة وعشرون سنتًا');
says('ar', 'GBP 200,000', 'مئتا ألف جنيه');
says('ar', 'GBP 21,000', 'واحد وعشرون ألف جنيه');
says('ar', 'INR 4', 'أربع روبيات');
