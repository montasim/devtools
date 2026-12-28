import type { ProgressInfo, TranslationPipeline } from '@huggingface/transformers';

import { keepLargeFiles } from '@/lib/model-cache';
import { inModelCache, type ModelNeed } from '@/lib/model-consent';
import { noteRun } from '@/lib/model-runs';
import { markModelUsed } from '@/lib/model-storage';

export const LANGUAGES = {
    Arabic: 'ar',
    Bengali: 'bn',
    Bulgarian: 'bg',
    Chinese: 'zh',
    Croatian: 'hr',
    Czech: 'cs',
    Danish: 'da',
    Dutch: 'nl',
    English: 'en',
    Finnish: 'fi',
    French: 'fr',
    German: 'de',
    Greek: 'el',
    Hebrew: 'he',
    Hindi: 'hi',
    Hungarian: 'hu',
    Indonesian: 'id',
    Italian: 'it',
    Japanese: 'ja',
    Korean: 'ko',
    Lithuanian: 'lt',
    Norwegian: 'no',
    Polish: 'pl',
    Portuguese: 'pt',
    Romanian: 'ro',
    Russian: 'ru',
    Slovak: 'sk',
    Spanish: 'es',
    Swedish: 'sv',
    Tamil: 'ta',
    Thai: 'th',
    Turkish: 'tr',
    Ukrainian: 'uk',
    Vietnamese: 'vi',
} as const;

export type Language = keyof typeof LANGUAGES;

export const TRANSLATION_MODEL = 'Xenova/m2m100_418M';

export const TRANSLATION_NEED: ModelNeed = {
    id: TRANSLATION_MODEL,
    name: 'translation model (M2M100 418M, 34 languages)',
    size: 'about 632 MB',
    languages: Object.keys(LANGUAGES),
    present: async () => Boolean(model) || inModelCache(`/${TRANSLATION_MODEL}/`),
};

type Pair = { sourceLanguage: string; targetLanguage: string };

const answers = new Map<string, Promise<string>>();

function availabilityOf(api: TranslatorApi, pair: Pair) {
    const key = `${pair.sourceLanguage}-${pair.targetLanguage}`;
    const known = answers.get(key);
    if (known) return known;
    const asked = Promise.race([
        api.availability(pair),
        new Promise<string>((done) => setTimeout(() => done('unavailable'), 8000)),
    ]);
    answers.set(key, asked);
    void asked.then((answer) => {
        if (answer !== 'available') setTimeout(() => answers.delete(key), 30_000);
    });
    return asked;
}

export async function browserPackNeeds(from: Language, to: Language): Promise<ModelNeed[]> {
    const api = browserTranslator();
    if (!api) return [];
    const pair = { sourceLanguage: LANGUAGES[from], targetLanguage: LANGUAGES[to] };
    const answer = await availabilityOf(api, pair);
    if (answer === 'available' || answer === 'unavailable') return [];
    return [
        {
            id: `browser-pack-${pair.sourceLanguage}-${pair.targetLanguage}`,
            name: `browser’s ${from} → ${to} language pack`,
            size: 'size set by the browser',
            present: async () => (await availabilityOf(api, pair)) === 'available',
        },
    ];
}

export async function browserTranslates(from: Language, to: Language) {
    const api = browserTranslator();
    if (!api) return false;
    const pair = { sourceLanguage: LANGUAGES[from], targetLanguage: LANGUAGES[to] };
    return (await availabilityOf(api, pair).catch(() => 'unavailable')) !== 'unavailable';
}

let model: Promise<TranslationPipeline> | undefined;
let report: (done: number, total: number) => void = () => undefined;

export const loadTranslationModel = (progress?: (done: number, total: number) => void) => {
    if (progress) report = progress;
    const ready = (model ??= import('@huggingface/transformers')
        .then(({ env, pipeline }) => {
            env.allowLocalModels = false;
            keepLargeFiles(env);
            return pipeline('translation', TRANSLATION_MODEL, {
                dtype: 'q8',
                device: 'wasm',
                progress_callback: (info: ProgressInfo) => {
                    if (info.status === 'progress_total') report(info.loaded, info.total);
                },
            });
        })
        .catch((cause: unknown) => {
            model = undefined;
            throw cause;
        }));
    void ready.then(
        () => markModelUsed(TRANSLATION_MODEL),
        () => undefined,
    );
    return ready;
};

type Reporter = {
    progress: (done: number, total: number) => void;
    stage?: (label: string) => void;
};

const linesLabel = (count: number) => `Translating ${count} ${count === 1 ? 'line' : 'lines'}`;

export async function translateWithModel(
    lines: string[],
    from: Language,
    to: Language,
    tell: Reporter,
) {
    const fresh = !(await TRANSLATION_NEED.present());
    tell.stage?.(fresh ? 'Downloading the translation model' : 'Loading the translation model');
    const translate = await loadTranslationModel(fresh ? tell.progress : () => undefined);
    tell.stage?.(linesLabel(lines.length));
    const started = performance.now();
    const out: string[] = [];
    for (let i = 0; i < lines.length; i += 8) {
        const done = (await translate(lines.slice(i, i + 8), {
            src_lang: LANGUAGES[from],
            tgt_lang: LANGUAGES[to],
            max_new_tokens: 512,
        } as never)) as { translation_text: string }[];
        out.push(...done.map((item) => item.translation_text));
        tell.progress(out.length, lines.length);
    }
    void noteRun({
        model: TRANSLATION_MODEL,
        place: 'translator',
        ms: performance.now() - started,
        tokens: lines.reduce((sum, line) => sum + translate.tokenizer.encode(line).length, 0),
    });
    return out;
}

type BrowserTranslator = { translate: (text: string) => Promise<string>; destroy?: () => void };
type TranslatorApi = {
    availability: (pair: { sourceLanguage: string; targetLanguage: string }) => Promise<string>;
    create: (pair: {
        sourceLanguage: string;
        targetLanguage: string;
        monitor?: (target: EventTarget) => void;
    }) => Promise<BrowserTranslator>;
};

export const browserTranslator = () => (globalThis as { Translator?: TranslatorApi }).Translator;

export async function translateInBrowser(
    api: TranslatorApi,
    lines: string[],
    from: Language,
    to: Language,
    tell: Reporter,
) {
    const pair = { sourceLanguage: LANGUAGES[from], targetLanguage: LANGUAGES[to] };
    const answer = await availabilityOf(api, pair);
    if (answer === 'unavailable') return undefined;
    const fetching = answer !== 'available';
    if (fetching) tell.stage?.(`Downloading the browser’s ${from} → ${to} language pack`);
    const translator = await api.create({
        ...pair,
        ...(fetching
            ? {
                  monitor: (target: EventTarget) =>
                      target.addEventListener('downloadprogress', (event) =>
                          tell.progress(Math.round((event as ProgressEvent).loaded * 100), 100),
                      ),
              }
            : {}),
    });
    try {
        tell.stage?.(linesLabel(lines.length));
        const out: string[] = [];
        for (const line of lines) {
            out.push(await translator.translate(line));
            tell.progress(out.length, lines.length);
        }
        return out;
    } finally {
        translator.destroy?.();
    }
}
