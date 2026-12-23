import { chatFiles, keepChatFiles, type KeptFile } from '@/lib/chat-files';

export type ChatResult = 'work' | (() => File[] | Promise<File[]>) | undefined;
export type ChatMedia = { reused: 'result' | 'sent'; files: KeptFile[] };
type Said = { id: string; files: KeptFile[]; reused?: ChatMedia['reused'] };

const RESULTS = new Map<string, { result: ChatResult; by: 'panel' | 'card' }>();

const ORIGINAL =
    /\b(originals?|the (?:photo|picture|image|file|pdf|document)s? i (?:sent|attached|added|uploaded)|start over|from scratch)\b/i;
const FIRST = /\b(?:first|1st) (?:photo|picture|image|file|pdf|document|one)\b/i;
const REDO = /\b(instead|actually|rather|redo)\b/i;

export function keepChatResult(message: string, result: ChatResult, by: 'panel' | 'card') {
    if (by === 'card' && RESULTS.get(message)?.by === 'panel') return;
    RESULTS.set(message, { result, by });
}

export const chatBusy = (message?: string) =>
    Boolean(message && RESULTS.get(message)?.result === 'work');

const isHere = (files: KeptFile[]) =>
    files.length > 0 && chatFiles(files.map((file) => file.id)).length === files.length;

const sentSets = (messages: Said[]) =>
    messages
        .filter((message) => !message.reused && isHere(message.files))
        .map((message) => message.files);

export const allSent = (messages: Said[]) => sentSets(messages).flat();

async function resultOf(message: Said) {
    const result = RESULTS.get(message.id)?.result;
    if (typeof result !== 'function') return [];
    return Promise.resolve(result()).catch(() => []);
}

type Source = () => Promise<ChatMedia | undefined>;

export function chatMedia(messages: Said[], ask: string, open?: string): Source[] {
    const newest = [...messages].reverse();
    const front = newest.find((message) => message.id === open);
    const ordered = front ? [front, ...newest.filter((message) => message !== front)] : newest;
    const sent = (files: KeptFile[]): Source => {
        return () => Promise.resolve(isHere(files) ? { reused: 'sent', files } : undefined);
    };
    const sets = sentSets(messages).map(sent);
    if (FIRST.test(ask)) return sets;
    if (ORIGINAL.test(ask)) return sets.reverse();
    const made = (message: Said): Source => {
        return async () => {
            const files = await resultOf(message);
            return files.length ? { reused: 'result', files: keepChatFiles(files) } : undefined;
        };
    };
    const latest = ordered.flatMap((message) => [made(message), sent(message.files)]);
    return REDO.test(ask) ? latest.slice(1) : latest;
}

const picked = async (ask: string) => {
    const photo = keepChatFiles([new File(['a'], 'photo.png', { type: 'image/png' })]);
    const first = { id: 'media-check-1', files: photo };
    keepChatResult(first.id, () => [new File(['b'], 'cut-out.png')], 'panel');
    keepChatResult(first.id, () => [new File(['c'], 'card.png')], 'card');
    const media = await chatMedia([first], ask)[0]?.();
    return media?.files[0]?.label;
};

void Promise.all(['add a border', 'use the original', 'make it blue instead'].map(picked)).then(
    (names) =>
        console.assert(
            names.join() === 'cut-out.png,photo.png,photo.png',
            'a follow-up uses the last result, or the original when asked for',
        ),
);
