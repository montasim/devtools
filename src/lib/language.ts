import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import i18next from 'i18next';

import COUNTS from '@/i18n/counts.json' with { type: 'json' };
import {
    dateIn,
    digitsIn,
    directionOf,
    folded,
    fullStop,
    LANGUAGES,
    listOf,
    type Language,
} from '@/lib/language-forms';

const COOKIE = 'devtools-language';

const languageNamed = (name = ''): Language =>
    Object.hasOwn(LANGUAGES, name) ? (name as Language) : 'en';

export const languageFor = (cookie: string) =>
    languageNamed(/(?:^|;\s*)devtools-language=([\w-]+)(?:;|$)/.exec(cookie)?.[1]);

const WORDS: Record<Exclude<Language, 'en'>, () => Promise<{ default: Words }>> = {
    bn: () => import('@/i18n/bn.json'),
    es: () => import('@/i18n/es.json'),
    hi: () => import('@/i18n/hi.json'),
    ar: () => import('@/i18n/ar.json'),
    fr: () => import('@/i18n/fr.json'),
};

type Words = Record<string, string>;
type Values = Record<string, unknown>;
type Sentence = { key: string; names: string[]; clue: string; pattern: RegExp };

type Pack = {
    language: Language;
    i18n: typeof i18next;
    lowercase: Map<string, string>;
    sentences: Sentence[];
    matched: Map<string, string | undefined>;
};

const packs = new Map<Language, Pack>();

const SLOT = /\{\{(\w+)\}\}/g;
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function sentenceOf(key: string): Sentence | undefined {
    const names = [...key.matchAll(SLOT)].map((match) => match[1]);
    const parts = key.split(/\{\{\w+\}\}/);
    if (!names.length || (parts.join('').match(/[A-Za-z]/g)?.length ?? 0) < 6) return undefined;
    return {
        key,
        names,
        clue: parts.reduce((best, part) => (part.length > best.length ? part : best), ''),
        pattern: new RegExp(`^${parts.map(escaped).join('(.+?)')}$`, 's'),
    };
}

function packOf(language: Language, words: Words): Pack {
    const i18n = i18next.createInstance();
    void i18n.init({
        lng: language,
        fallbackLng: false,
        initAsync: false,
        keySeparator: false,
        nsSeparator: false,
        contextSeparator: '\u0000',
        pluralSeparator: '\u0000',
        interpolation: { escapeValue: false },
        resources: { [language]: { translation: words } },
    });
    const keys = Object.keys(words);
    return {
        language,
        i18n,
        lowercase: new Map(keys.map((key) => [key.toLowerCase(), key])),
        sentences: keys
            .map(sentenceOf)
            .filter((sentence) => sentence !== undefined)
            .sort((one, other) => other.clue.length - one.clue.length),
        matched: new Map(),
    };
}

export const currentLanguage = createIsomorphicFn()
    .server((): Language => {
        try {
            return languageFor(getRequest().headers.get('cookie') ?? '');
        } catch {
            return 'en';
        }
    })
    .client((): Language =>
        typeof document === 'undefined' ? 'en' : languageNamed(document.documentElement.lang),
    );

export const currentDirection = () => directionOf(currentLanguage());

export async function loadLanguage(language = currentLanguage()) {
    if (language === 'en' || packs.has(language)) return;
    packs.set(language, packOf(language, (await WORDS[language]()).default));
}

const currentPack = () => packs.get(currentLanguage());

export function chooseLanguage(language: Language) {
    document.cookie = `${COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
}

const NUMBER = /\d(?:[\d,.]*\d)?/g;
const SIGNED =
    /(?<![\w.,)–-])[-−+]?\d+(?::\d\d)+|(?<![\w.,)–-])[-−+]?\d(?:[\d,.]*\d)?(?: × 10\^-?\d+)?|—(?=[%\s])|—$/g;
const slot = (index: number) => String.fromCharCode(97 + index);

export function numbersApart(text: string, numbers = NUMBER) {
    const values: Values = {};
    const key = text.replace(numbers, (number) => {
        const name = slot(Object.keys(values).length);
        values[name] = number;
        return `{{${name}}}`;
    });
    return { key, values };
}

const MONTHS = [
    'Jan(?:uary)?',
    'Feb(?:ruary)?',
    'Mar(?:ch)?',
    'Apr(?:il)?',
    'May',
    'June?',
    'July?',
    'Aug(?:ust)?',
    'Sept?(?:ember)?',
    'Oct(?:ober)?',
    'Nov(?:ember)?',
    'Dec(?:ember)?',
];
const WEEKDAYS = [
    'Sun(?:day)?',
    'Mon(?:day)?',
    'Tue(?:sday)?',
    'Wed(?:nesday)?',
    'Thu(?:rsday)?',
    'Fri(?:day)?',
    'Sat(?:urday)?',
];
const month = MONTHS.join('|');
const DATE = new RegExp(
    `\\b(?:(?<weekday>${WEEKDAYS.join('|')}),? )?(?:(?<day>\\d{1,2}) (?<month>${month})|(?<first>${month}) (?<second>\\d{1,2})(?![\\d:]))(?:,? (?<year>\\d{4}))?\\b(?:(?<clock> at (?=\\d))|, (?<time>[\\d:]+) in (?<place>\\S+)$)?`,
    'g',
);
const at = (names: string[], name = '') =>
    names.findIndex((one) => one.slice(0, 3) === name.slice(0, 3));

const localDates = (language: Language, text: string) =>
    text.replace(DATE, (...found) => {
        const part = found.at(-1) as Record<string, string | undefined>;
        return dateIn(language, {
            weekday: part.weekday ? at(WEEKDAYS, part.weekday) : undefined,
            day: Number(part.day ?? part.second),
            month: at(MONTHS, part.month ?? part.first),
            year: part.year ? Number(part.year) : undefined,
        })
            .concat(part.clock ? ', ' : '')
            .concat(part.place ? `, ${part.time} (${part.place})` : '');
    });

const isUnknown = (pack: Pack, value: string) =>
    !value.startsWith('-') &&
    /[a-z]{2,}\W+[a-z]{2,}/.test(value) &&
    translated(pack, value) === undefined;

const COUNTED = new Map(Object.entries(COUNTS));

function bySentence(pack: Pack, text: string) {
    const { i18n, matched, sentences } = pack;
    if (matched.has(text)) return matched.get(text);
    let found: string | undefined;
    if (text.length < 600)
        for (const { key, names, clue, pattern } of sentences) {
            const parts = text.includes(clue) ? pattern.exec(text) : null;
            if (
                !parts ||
                (text.includes(' · ') && !key.includes(' · ')) ||
                (key.length < 40 &&
                    names.some(
                        (name, at) => !quotes(key, name) && isUnknown(pack, parts[at + 1] ?? ''),
                    )) ||
                names.some(
                    (name, at) =>
                        !/^[\d,.]+$/.test(parts[at + 1]) && COUNTED.get(key)?.includes(name),
                )
            )
                continue;
            found = i18n.t(
                key,
                valuesFor(
                    pack,
                    key,
                    Object.fromEntries(names.map((name, at) => [name, parts[at + 1]])),
                ),
            );
            break;
        }
    if (matched.size > 4000) matched.clear();
    matched.set(text, found);
    return found;
}

const casedLike = (text: string, key: string, words: string) =>
    /^[a-z]/.test(text) && /^[A-Z][a-z]/.test(key) && !/^.\p{Lu}/u.test(words)
        ? words.charAt(0).toLowerCase() + words.slice(1)
        : words;

function translated(pack: Pack, text: string, values?: Values): string | undefined {
    const { i18n, language, lowercase } = pack;
    if (i18n.exists(text)) return i18n.t(text, values ?? {});
    if (values) return undefined;
    const apart = numbersApart(text);
    if (i18n.exists(apart.key)) return i18n.t(apart.key, apart.values);
    const cased = lowercase.get(apart.key.toLowerCase());
    if (cased) return casedLike(text, cased, i18n.t(cased, apart.values));
    const signed = numbersApart(text, SIGNED);
    const same = signed.key === apart.key ? undefined : lowercase.get(signed.key.toLowerCase());
    if (same) return casedLike(text, same, i18n.t(same, signed.values));
    const dated = localDates(language, text);
    if (dated !== text)
        return /[A-Za-z]{2}/.test(text.replace(DATE, ''))
            ? (translated(pack, dated) ?? dated)
            : dated;
    return byAllParts(pack, text) ?? bySentence(pack, text) ?? byPart(pack, text);
}

function byAllParts(pack: Pack, text: string) {
    if (!text.includes(' · ')) return undefined;
    const words = text.split(' · ').map((part) => translated(pack, part));
    return words.every((word) => word !== undefined) ? words.join(' · ') : undefined;
}

function byList(pack: Pack, text: string) {
    const parts = text.split(/, and |, | and /);
    if (parts.length < 2 || !parts.every((part) => /^\d/.test(part))) return undefined;
    const words = parts.map((part) => translated(pack, part));
    return words.every((word) => word !== undefined)
        ? listOf(pack.language, words, text.includes(' and '))
        : undefined;
}

function byPart(pack: Pack, text: string): string | undefined {
    const whole = /^(\s*)(.*\S)(\s*)$/s.exec(text);
    if (whole && (whole[1] || whole[3])) {
        const words = translated(pack, whole[2]);
        return words && `${whole[1]}${words}${whole[3]}`;
    }
    if (/[^.]\.$/.test(text)) {
        const words = translated(pack, text.slice(0, -1));
        if (words) return `${words}${fullStop(pack.language)}`;
    }
    if (!text.includes(' · ')) return byList(pack, text);
    return text
        .split(' · ')
        .map((part) => translated(pack, part) ?? part)
        .join(' · ');
}

function inside(pack: Pack, value: unknown) {
    if (typeof value !== 'string') return value;
    const { i18n, lowercase } = pack;
    const key = i18n.exists(value) ? value : lowercase.get(value.toLowerCase());
    if (key) return casedLike(value, key, i18n.t(key));
    return value.includes(' ') ? (translated(pack, value) ?? value) : value;
}

const quotes = (key: string, name: string) =>
    new RegExp(`[“"‘']\\{\\{${name}\\}\\}[”"’']`).test(key);

const ENDINGS = new Set(['s', 'es']);

const valuesFor = (pack: Pack, key: string, values: Values): Values =>
    Object.fromEntries(
        Object.entries(values).map(([name, value]) => [
            name,
            ENDINGS.has(String(value)) && new RegExp(`[a-z]\\{\\{${name}\\}\\}`).test(key)
                ? ''
                : quotes(key, name)
                  ? value
                  : inside(pack, value),
        ]),
    );

const filled = (text: string, values?: Values) =>
    text.replace(SLOT, (whole, name: string) =>
        values && name in values ? String(values[name]) : whole,
    );

const PLAIN =
    /^(?:[−+-]?\d{1,3}(?:,\d{3})*(?:\.\d+)?%?(?: \(\d+(?:\.\d+)?%\))?|\d{1,2}(?::\d\d){1,2})$/;

const isWords = (value: unknown): value is (string | number)[] =>
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((part) => typeof part === 'string' || typeof part === 'number');

export function t(text: string, values?: Values): string;
export function t<Content>(text: Content): Content;
export function t(text: unknown, values?: Values): unknown {
    const pack = currentPack();
    if (pack && isWords(text)) return t(text.join(''));
    if (typeof text !== 'string' || !text) return text;
    if (!pack) return values ? filled(text, values) : text;
    if (PLAIN.test(text)) return digitsIn(pack.language, text);
    const known = values
        ? translated(pack, text, valuesFor(pack, text, values))
        : translated(pack, text);
    if (known !== undefined) return digitsIn(pack.language, known);
    const same = values ? filled(text, values) : text;
    return pack.language === 'bn' ? same : digitsIn(pack.language, same);
}

export function tMeaning(text: string, meaning: string) {
    const key = `${text} (${meaning})`;
    const pack = currentPack();
    return pack?.i18n.exists(key) ? pack.i18n.t(key) : t(text);
}

export const dateLocale = () => (currentLanguage() === 'en' ? undefined : 'en-GB');

export function foundIn(wanted: string, texts: string[]) {
    const words = folded(wanted.trim());
    return !words || texts.some((text) => folded(`${text} ${t(text)}`).includes(words));
}

const SPOKEN = ['children', 'aria-label', 'placeholder', 'title'];

export function said<Props extends object>(props: Props): Props {
    if (!currentPack()) return props;
    return Object.fromEntries(
        Object.entries(props).map(([name, value]) => [
            name,
            SPOKEN.includes(name) &&
            !(name === 'placeholder' && /^[\d.,:+-]+$|\n/.test(String(value)))
                ? t(value)
                : value,
        ]),
    ) as Props;
}

console.assert(
    languageFor('a=1; devtools-language=bn') === 'bn' &&
        languageFor('devtools-language=<b>') === 'en' &&
        languageFor('devtools-language=toString') === 'en',
    'the chosen language is read from its cookie',
);
console.assert(
    numbersApart('1,200 of 3.5 done').key === '{{a}} of {{b}} done' &&
        filled('Pick {{a}}', { a: 'one' }) === 'Pick one',
    'numbers are kept apart from the words',
);
console.assert(
    sentenceOf('“{{a}}” is not a PDF')?.pattern.exec('“a (1).pdf” is not a PDF')?.[1] ===
        'a (1).pdf' && !sentenceOf('{{a}} of {{b}}'),
    'a sentence finds the words put into it, unless it is only joining words',
);
const SPANISH = packOf('es', { '{{a}} link{{b}}': '{{a}} enlaces{{b}}', Compact: 'Compacto' });
console.assert(
    valuesFor(SPANISH, '{{a}} link{{b}}', { a: 2, b: 's' }).b === '' &&
        valuesFor(SPANISH, '{{a}} {{b}}', { a: 2, b: 's' }).b === 's',
    'an English plural ending is left out, a unit is kept',
);
console.assert(
    translated(SPANISH, 'compact') === 'compacto' && translated(SPANISH, 'COMPACT') === 'Compacto',
    'a word in lower case stays in lower case',
);
console.assert(
    quotes('No column “{{a}}” here', 'a') && !quotes('{{a}} in “{{b}}”', 'a'),
    'a quoted name is the user’s own and stays as typed',
);
console.assert(
    localDates('bn', 'Thu, 7 Mar 2075') === 'বৃহস্পতিবার, 7 মার্চ 2075' &&
        localDates('bn', 'Mark 5 files') === 'Mark 5 files',
    'an English date is written in the chosen language',
);
