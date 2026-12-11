/**
 * The text-by-meaning tasks end to end: embed with the search model, decide (meaning-text.ts) and
 * build the report. The page and the AI Workspace both run this.
 */
import type { Report } from '@/features/security/components/security-workspace';

import {
    type Closeness,
    DIM,
    groupByMeaning,
    keyPhrases,
    MEANING_MAX_LINES,
    meaningLines,
    phraseCandidates,
    similarPairs,
    textChunks,
} from './meaning-text';
import { embedTexts } from './semantic-search';

export type MeaningTask = 'text-meaning-group' | 'text-meaning-similar' | 'text-meaning-phrases';

export const MEANING_TITLES: Record<MeaningTask, string> = {
    'text-meaning-group': 'Groups',
    'text-meaning-similar': 'Similar lines',
    'text-meaning-phrases': 'Key phrases',
};

/** Why the text can't run as it is ('' when it can). */
export function meaningIssue(task: MeaningTask, text: string) {
    const lines = meaningLines(text);
    if (task === 'text-meaning-phrases')
        return text.length > 100_000 ? 'Use at most 100,000 characters.' : '';
    return lines.length > MEANING_MAX_LINES
        ? `Use at most ${MEANING_MAX_LINES.toLocaleString()} lines (this text has ${lines.length.toLocaleString()}).`
        : '';
}

export async function meaningReport(
    task: MeaningTask,
    text: string,
    { closeness, count }: { closeness: Closeness; count: number },
): Promise<Report> {
    const title = MEANING_TITLES[task];
    if (task === 'text-meaning-phrases') {
        const candidates = phraseCandidates(text);
        const chunks = textChunks(text);
        if (!candidates.length) return { title, cards: [] };
        const vectors = await embedTexts([...chunks, ...candidates]);
        const split = chunks.length * DIM;
        const found = keyPhrases(
            candidates,
            vectors.subarray(split),
            vectors.subarray(0, split),
            chunks.length,
            count,
        );
        return {
            title,
            text: found.map((k) => k.phrase).join('\n'),
            cards: found.map((k) => ({
                label: k.phrase,
                text: '',
                detail: `${k.score}% match with the text`,
            })),
        };
    }
    const lines = meaningLines(text);
    const vectors = await embedTexts(lines);
    if (task === 'text-meaning-group') {
        const groups = groupByMeaning(lines, vectors, closeness);
        return {
            title,
            summary: `${groups.length} groups from ${lines.length} lines`,
            text: groups.map((g) => g.lines.join('\n')).join('\n\n'),
            cards: groups.map((g, i) => ({
                label: `Group ${i + 1} · ${g.lines.length} ${g.lines.length === 1 ? 'line' : 'lines'}`,
                detail: `Like “${g.label}”`,
                text: g.lines.join('\n'),
            })),
        };
    }
    const pairs = similarPairs(lines, vectors, closeness);
    return {
        title,
        text: pairs.map((p) => `${p.score}%\t${p.a}\t${p.b}`).join('\n'),
        cards: pairs.slice(0, 200).map((p) => ({
            label: `${p.score}% alike`,
            text: `${p.a}\n${p.b}`,
        })),
    };
}
