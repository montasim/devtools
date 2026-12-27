import { pickMeanings } from '@/lib/meaning-match';
import { embedSentences, MEANING_NEED } from '@/lib/sentence-model';
import { DIM } from '@/lib/meaning';
import {
    choiceLabel,
    enumValues,
    fieldOf,
    labelOf,
    sharedEnum,
    specsOf,
    type ToolShape,
    type WordSetting,
} from '@/lib/settings-from-words';

export const MEANING_ENGINE =
    'Settings by meaning · all-MiniLM-L6-v2 · nothing you typed left this device';

type Candidate = { key: string; value: string | boolean; shown: string; texts: string[] };

const MOST_CHOICES = 15;
const WAIT_MS = 4000;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function leftoverPhrases(ask: string, toolName: string, used: string[]) {
    const cleared = used
        .filter(Boolean)
        .reduce((text, words) => text.replace(new RegExp(escape(words), 'iu'), ' , '), ask);
    const names = toolName
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length > 2);
    return cleared
        .split(/[,;.!?:()]|(?<![\p{L}])(?:then|but|also|plus)(?![\p{L}])/iu)
        .map((part) =>
            part
                .split(/\s+/)
                .filter((word) => !names.includes(word.toLowerCase().replace(/s$/, '')))
                .filter((word) => !names.includes(word.toLowerCase()))
                .join(' ')
                .replace(/^(?:and|with|please|make\s+it)\s+/iu, '')
                .trim(),
        )
        .filter((part) => (part.match(/\p{L}+/gu) ?? []).length >= 2);
}

console.assert(
    JSON.stringify(
        leftoverPhrases('sort these lines biggest first, by length', 'Sort lines', ['length']),
    ) === '["these biggest first"]',
    'the tool name and the words already read are left out',
);

const clausesOf = (text: string) => [
    ...new Set(
        [text, ...text.split(/[,;]|\s+or\s+|\s+and\s+/)]
            .map((part) => part.trim())
            .filter((part) => part.split(/\s+/).length >= 2),
    ),
];

export function meaningCandidates(tool: ToolShape, skip: Set<string>): Candidate[] {
    const specs = specsOf(tool.options);
    return Object.entries(specs).flatMap(([key, spec]): Candidate[] => {
        if (skip.has(key)) return [];
        const label = labelOf(tool.id, key);
        const values = enumValues(spec);
        if (spec.type === 'boolean')
            return [
                {
                    key,
                    value: true,
                    shown: 'On',
                    texts: [label, ...clausesOf(spec.description ?? '')],
                },
            ];
        if (
            spec.type !== 'string' ||
            !values.length ||
            values.length > MOST_CHOICES ||
            values.every((value) => /^\d+$/.test(value)) ||
            sharedEnum(specs, spec)
        )
            return [];
        return values
            .filter((value) => value !== spec.default)
            .map((value) => {
                const shown = choiceLabel(fieldOf(tool.id, key), values, value);
                const plain = shown.replace(/[-_]/g, ' ');
                return { key, value, shown, texts: [`${label}: ${plain}`, plain] };
            });
    });
}

const rowsOf = (vectors: Float32Array, count: number, from: number) =>
    Array.from({ length: count }, (_, i) =>
        vectors.subarray((from + i) * DIM, (from + i + 1) * DIM),
    );

export async function settingsByMeaning(
    tool: ToolShape,
    ask: string,
    toolName: string,
    words: WordSetting[],
): Promise<WordSetting[]> {
    const candidates = meaningCandidates(tool, new Set(words.map((row) => row.key)));
    const phrases = leftoverPhrases(
        ask,
        toolName,
        words.map((row) => row.words),
    );
    const texts = candidates.flatMap((candidate, at) =>
        candidate.texts.map((text) => ({ text, at })),
    );
    if (!texts.length || !phrases.length || !(await MEANING_NEED.present())) return [];
    const vectors = await Promise.race([
        embedSentences(
            [...phrases, ...texts.map((item) => item.text)],
            () => undefined,
            'AI workspace',
        ),
        new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), WAIT_MS)),
    ]).catch(() => undefined);
    if (!vectors) return [];
    return pickMeanings(
        rowsOf(vectors, phrases.length, 0),
        rowsOf(vectors, texts.length, phrases.length),
        texts.map((item) => String(item.at)),
        texts.map((item) => candidates[item.at]?.key ?? ''),
    ).flatMap((pick) => {
        const candidate = candidates[texts[pick.candidate]?.at ?? -1];
        const phrase = phrases[pick.phrase];
        return candidate && phrase
            ? [
                  {
                      key: candidate.key,
                      label: labelOf(tool.id, candidate.key),
                      words: phrase,
                      value: candidate.value,
                      shown: candidate.shown,
                      score: Math.round(pick.score * 100) / 100,
                  },
              ]
            : [];
    });
}
