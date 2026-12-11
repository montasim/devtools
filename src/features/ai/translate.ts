/**
 * Translation on this device: the browser's built-in Translator API when it has the language pair,
 * else the downloaded M2M100 model (models.ts `translate`). The page and the AI Workspace both run
 * this. Nothing is sent anywhere.
 */
import { checkModel, onDevice, runModel, useModels } from './models';

/** Languages both engines know (BCP 47 for the browser, the same codes for M2M100). */
export const LANGUAGES = {
    ar: 'Arabic',
    bg: 'Bulgarian',
    bn: 'Bengali',
    cs: 'Czech',
    da: 'Danish',
    de: 'German',
    el: 'Greek',
    en: 'English',
    es: 'Spanish',
    fi: 'Finnish',
    fr: 'French',
    he: 'Hebrew',
    hi: 'Hindi',
    hr: 'Croatian',
    hu: 'Hungarian',
    id: 'Indonesian',
    it: 'Italian',
    ja: 'Japanese',
    ko: 'Korean',
    lt: 'Lithuanian',
    nl: 'Dutch',
    no: 'Norwegian',
    pl: 'Polish',
    pt: 'Portuguese',
    ro: 'Romanian',
    ru: 'Russian',
    sk: 'Slovak',
    sv: 'Swedish',
    ta: 'Tamil',
    th: 'Thai',
    tr: 'Turkish',
    uk: 'Ukrainian',
    vi: 'Vietnamese',
    zh: 'Chinese',
} as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];
const isLanguage = (code: string): code is Language => Object.hasOwn(LANGUAGES, code);

export const ENGINES = ['Automatic', 'Browser', 'Downloaded model'] as const;
export type Engine = (typeof ENGINES)[number];
export const TRANSLATE_MAX = 20_000;

// The built-in APIs (Chrome 138+); not in TypeScript's DOM types yet
interface Availability {
    availability(o: Record<string, string>): Promise<string>;
}
interface BrowserTranslator {
    translate(text: string): Promise<string>;
    destroy?(): void;
}
interface BrowserDetector {
    detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]>;
}
type Api<T> = Availability & { create(o?: Record<string, unknown>): Promise<T> };
const api = <T>(name: string) =>
    (globalThis as Record<string, unknown>)[name] as Api<T> | undefined;

/** A promise that gives up: the browser's availability check can hang when its parts are missing. */
const within = <T>(promise: Promise<T>, ms: number, fallback: T) =>
    Promise.race([promise, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]).catch(
        () => fallback,
    );

/** Can the browser translate this pair on the device (perhaps after it fetches a language pack)? */
export async function browserCan(from: Language, to: Language) {
    const T = api<BrowserTranslator>('Translator');
    if (!T) return false;
    const a = await within(
        T.availability({ sourceLanguage: from, targetLanguage: to }),
        4000,
        'unavailable',
    );
    return a !== 'unavailable';
}

/** The language the text is in, when the browser can tell (null otherwise). */
export async function detectLanguage(text: string): Promise<Language | null> {
    const D = api<BrowserDetector>('LanguageDetector');
    if (!D) return null;
    const detector = await within(D.create(), 4000, null);
    const best = (
        await within(detector?.detect(text.slice(0, 2000)) ?? Promise.resolve([]), 4000, [])
    )[0];
    const code = best?.detectedLanguage.split('-')[0] ?? '';
    return best && best.confidence > 0.5 && isLanguage(code) ? code : null;
}

/** Pieces the model translates one at a time: lines, and long lines by sentence. Blank lines stay. */
export function translationPieces(text: string) {
    return text
        .split('\n')
        .map((line) =>
            line.length <= 400 ? [line] : (line.match(/[^.!?。！？]+[.!?。！？]*\s*/g) ?? [line]),
        );
}
console.assert(
    JSON.stringify(translationPieces('Hi.\n\nYes')) === '[["Hi."],[""],["Yes"]]' &&
        translationPieces(`${'a'.repeat(300)}. ${'b'.repeat(300)}.`)[0].length === 2,
    'translationPieces',
);

export interface Translation {
    text: string;
    from: Language;
    to: Language;
    /** Which engine translated it. */
    by: 'browser' | 'model';
    /** From was Detect, the browser couldn't detect, and English was taken. */
    assumed?: boolean;
}

/** "English → German, by M2M100", for the page and the chat. */
export const translationSummary = (done: Translation) =>
    `${LANGUAGES[done.from]}${done.assumed ? ' (assumed)' : ''} → ${LANGUAGES[done.to]}, by ${
        done.by === 'browser' ? 'the browser’s translator' : 'M2M100 on this device'
    }`;

/** Why the text can't be translated as it is ('' when it can). */
export function translateIssue(text: string, from: Language | 'auto', to: Language) {
    if (text.length > TRANSLATE_MAX)
        return `Use at most ${TRANSLATE_MAX.toLocaleString()} characters (this text has ${text.length.toLocaleString()}).`;
    if (from === to) return 'From and To are the same language: pick another To.';
    return '';
}

/**
 * @param allowDownload false when nobody pressed a button that named the model's size (the chat):
 *   then a model that isn't on the device is an error, never a download.
 */
export async function translate(
    text: string,
    { from, to, engine }: { from: Language | 'auto'; to: Language; engine: Engine },
    { allowDownload = true } = {},
): Promise<Translation> {
    const issue = translateIssue(text, from, to);
    if (issue) throw new Error(issue);
    const detected = from === 'auto' ? await detectLanguage(text) : from;
    // Without a detector, Latin-script text going into another language is most often English
    const assumed = !detected && to !== 'en' && /^[\p{Script=Latin}\P{L}]*$/u.test(text);
    const source = detected ?? (assumed ? 'en' : null);
    if (!source)
        throw new Error(
            'This browser can’t tell which language the text is in: pick it under From.',
        );
    if (source === to) return { text, from: source, to, by: 'browser' }; // already in that language

    if (engine !== 'Downloaded model' && (await browserCan(source, to))) {
        const translator = await api<BrowserTranslator>('Translator')!.create({
            sourceLanguage: source,
            targetLanguage: to,
        });
        try {
            const lines = await Promise.all(
                text.split('\n').map((line) => (line.trim() ? translator.translate(line) : line)),
            );
            return { text: lines.join('\n'), from: source, to, by: 'browser', assumed };
        } finally {
            translator.destroy?.();
        }
    }
    if (engine === 'Browser')
        throw new Error(
            `This browser can’t translate ${LANGUAGES[source]} to ${LANGUAGES[to]} on the device. Set Engine to Automatic or Downloaded model.`,
        );
    if (!allowDownload) await checkModel('translate'); // a fresh page hasn't looked in the cache yet
    if (!allowDownload && !onDevice(useModels.getState().models.translate.status))
        throw new Error(
            'This needs the translation model (M2M100), which isn’t on this device yet. Download it with Open in tool, or in Settings → On-device AI models.',
        );
    const out: string[] = [];
    for (const pieces of translationPieces(text)) {
        let line = '';
        for (const piece of pieces) {
            if (!piece.trim()) {
                line += piece;
                continue;
            }
            const [r] = await runModel<{ translation_text: string }[]>('translate', piece, {
                src_lang: source,
                tgt_lang: to,
            });
            line += (line && !/\s$/.test(line) ? ' ' : '') + r.translation_text;
        }
        out.push(line);
    }
    return { text: out.join('\n'), from: source, to, by: 'model', assumed };
}
