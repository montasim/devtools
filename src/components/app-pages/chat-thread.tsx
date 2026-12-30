import { File01Icon, Image01Icon, LinkSquare02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment } from 'react';

import { AiDecision, type DecisionTrace } from '@/components/app-pages/ai-decision';
import { Button } from '@/components/ui/button';
import {
    ChatBubble,
    ChatCard,
    ChatFileChip,
    ChatLayout,
    ChatScrollAnchor,
    ChatText,
    ChatToolIcon,
    type ChatAttachment,
} from '@/components/ui/chat';
import { ChatToolResult } from '@/components/app-pages/chat-tool-result';
import { findTool, isUtilityTool, rankTools, toolDescription } from '@/lib/catalog';
import { imageToolSetup } from '@/components/page-types/image-tool-setups';
import { pdfToolSetup } from '@/components/page-types/pdf-tool-setups';
import {
    allFilms,
    allImages,
    allPdfs,
    allSounds,
    allTables,
    chatFiles,
    chatText,
    readChatText,
    toolsForFiles,
    withFileKind,
} from '@/lib/chat-files';
import { allSent, chatMedia } from '@/lib/chat-media';
import { messageRequest, splitRequest, tookTime, type ChatRequest } from '@/lib/chat-request';
import { calcAsked, calcWords } from '@/lib/calc-words';
import { devText, devWords, lacksWords, pastedTool } from '@/lib/dev-words';
import { emailWords, isEmailTool } from '@/lib/email-words';
import { missingFields } from '@/lib/calc-results';
import { handFiles } from '@/lib/hand-file';
import { opensWorkbooks } from '@/lib/open-workbook';
import { fillTool, headlineIn, takesHeadline } from '@/lib/fill-tool';
import { meaningLeads } from '@/lib/lead-tools';
import { askMeaning, wantsMeaning, type MeaningHit } from '@/lib/meaning-search';
import { askOnline } from '@/stores/online-ai';
import { MEANING_ENGINE, settingsByMeaning } from '@/lib/settings-by-meaning';
import {
    fieldOf,
    namedSettings,
    readSettings,
    specsOf,
    valuesOf,
    type WordSetting,
} from '@/lib/settings-from-words';
import { fieldShown, isSecretField, settingsFor } from '@/lib/tool-settings';
import { toolLook } from '@/lib/tool-look';
import { ChatFoundPhotos } from '@/components/app-pages/chat-found-photos';
import { handPhotos, PERSON } from '@/lib/person-photo';
import { PERSON_FINDER } from '@/tools/images/person-finder';
import { toolDefinition } from '@/tools';
import { calcTools } from '@/tools/calc';
import { isImageTool } from '@/tools/images/index';
import { isMediaTool, takesFilms, takesSounds } from '@/tools/media/index';
import { isPdfTool } from '@/tools/pdf/index';
import type { MessageTrace, StoredMessage } from '@/stores/chats';
import { learning, learntTool, putFirst, useLearntChoices } from '@/stores/learnt-choices';
import { useSearchMeaning } from '@/stores/search-meaning';
import { useChosenFiles } from '@/stores/chosen-files';
import { useSetting } from '@/stores/settings';
import { t } from '@/lib/language';
import { browserTranslates, type Language } from '@/lib/translate';

const OPEN_KEY = 'AI workspace: Open a tool from the chat';
const PRIVATE = ' · nothing you typed left this device';
const ENGINES: Record<MessageTrace['by'], string> = {
    words: 'Search by words · tool names, descriptions and phrases · nothing you typed left this device',
    meaning: 'Search by meaning · all-MiniLM-L6-v2 · nothing you typed left this device',
    chosen: 'You picked the tool with @ · nothing you typed left this device',
    online: 'Online AI through OpenRouter · only your request was sent, never files or pasted text',
};
const EMPTY_TRACE: DecisionTrace = {
    request: '',
    time: '',
    attached: '',
    scores: [],
    decided: { title: '', why: '' },
    settings: [],
};

const STRONG = 6;
const FILE_VERSIONS: Record<string, string> = {
    checksum: 'file-checksum',
    'hash-generator': 'file-checksum',
    'encrypt-text': 'encrypt-file',
};

type Led = { by: 'online' | 'meaning'; hits: MeaningHit[] };

const rankFor = (asked: string, names: string[]) =>
    rankTools(asked, 100).filter((item) => fitsFiles(item.hit.tool.id, names));

function rankForText(asked: string, names: string[]) {
    const plain = rankFor(asked, names);
    const [top] = plain;
    const named = top && top.score >= STRONG && !worksOnText(top.hit.tool.id);
    const ranked = named ? plain : rankFor(withFileKind(asked, names[0] ?? ''), names);
    return ranked.flatMap((item) => {
        const { id } = item.hit.tool;
        const hit = FILE_VERSIONS[id] ? findTool(FILE_VERSIONS[id]) : item.hit;
        return hit && (item.score > STRONG || !worksOnText(id)) ? [{ ...item, hit }] : [];
    });
}

export function chatMessage(
    text: string,
    files: ChatAttachment[],
    chosen?: string,
    led?: Led,
): StoredMessage & { trace: MessageTrace } {
    const began = performance.now();
    const asked = requestOf(text, chosen).ask || files.map((file) => file.label).join(' ');
    const learns = learning();
    const names = files.map((file) => file.label);
    const readable = chatText(files) !== undefined;
    const ranked = chosen
        ? []
        : files.length
          ? (readable
                ? rankForText(asked, names)
                : rankFor(allPdfs(names) && !/pdf/i.test(asked) ? `${asked} pdf` : asked, names)
            ).slice(0, 3)
          : rankTools(asked);
    const byKind = chosen ? [] : toolsForFiles(names);
    const understood = (led?.hits ?? [])
        .map((hit) => (files.length ? { ...hit, id: FILE_VERSIONS[hit.id] ?? hit.id } : hit))
        .filter(({ id }) => !files.length || fitsFiles(id, names))
        .slice(0, 3);
    const guessed =
        !chosen &&
        !understood.length &&
        (allImages(names) || allPdfs(names) || isMedia(names)) &&
        (!ranked.length || !requestOf(text, chosen).ask);
    const learnt =
        chosen || !learns ? undefined : learntTool(useLearntChoices.getState().choices, asked);
    const pasted = chosen || files.length ? undefined : (pastedTool(text) ?? calcAsked(text));
    const matched = files.length
        ? withFileTools(
              ranked.map((item) => item.hit.tool.id),
              byKind,
              Boolean(requestOf(text, chosen).ask),
              names,
              readable,
          )
        : ranked.map((item) => item.hit.tool.id);
    return {
        id: crypto.randomUUID(),
        text,
        files,
        time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        hits: chosen
            ? [chosen]
            : putFirst(
                  understood.length
                      ? [...new Set([...understood.map((hit) => hit.id), ...matched])].slice(0, 3)
                      : matched,
                  pasted ?? learnt,
              ),
        at: Date.now(),
        ...(chosen ? { chosen } : {}),
        ...(guessed ? { offer: true } : {}),
        trace: {
            ms: performance.now() - began,
            by: chosen ? 'chosen' : understood.length && led ? led.by : 'words',
            scores: understood.length
                ? led?.by === 'meaning'
                    ? understood
                    : []
                : ranked.map((item) => ({ id: item.hit.tool.id, score: item.score })),
            ...(learnt ? { learnt } : {}),
            learning: learns,
        },
    };
}

async function translatorEngine(
    said: ReturnType<typeof valuesOf>,
): Promise<WordSetting | undefined> {
    const from = (said.from ?? 'English') as Language;
    const to = (said.to ?? 'Spanish') as Language;
    if (said.engine || from === to || (await browserTranslates(from, to))) return undefined;
    const value = 'Downloaded model';
    const words = 'this browser can’t translate this pair';
    return { key: 'engine', label: 'Engine', words, value, shown: value };
}

function askWithKind(ask: string, names: string[]) {
    const kind = allPdfs(names)
        ? 'pdf'
        : allImages(names)
          ? 'image'
          : allFilms(names)
            ? 'video'
            : allSounds(names)
              ? 'audio'
              : '';
    return ask && kind && !ask.toLowerCase().includes(kind) ? `${ask} ${kind}` : ask;
}

async function leadFor(text: string, files: ChatAttachment[]): Promise<Led | undefined> {
    const { ask } = requestOf(text);
    const learnt = learning() && learntTool(useLearntChoices.getState().choices, ask);
    if (pastedTool(text) || calcAsked(text) || learnt) return undefined;
    const names = files.map((file) => file.label);
    if (useSearchMeaning.getState().status === 'ready') {
        const full = askWithKind(ask, names);
        if (meaningLeads(full))
            return { by: 'meaning', hits: await askMeaning(full, 40, 'AI workspace') };
    }
    const tools = await askOnline(text, names);
    return tools && { by: 'online', hits: tools.map((id) => ({ id, score: 0 })) };
}

export async function decideMessage(
    text: string,
    files: ChatAttachment[],
    chosen?: string,
    led?: Led,
) {
    const began = performance.now();
    await readChatText(files);
    const message = chatMessage(text, files, chosen, led);
    if (
        !chosen &&
        !message.hits.length &&
        useSearchMeaning.getState().status === 'ready' &&
        wantsMeaning(text)
    ) {
        const hits = await askMeaning(text, 3, 'AI workspace');
        message.hits = hits.map((hit) => hit.id);
        message.trace = { ...message.trace, by: 'meaning', scores: hits };
    }
    const id = chosen ?? message.hits[0];
    const tool = toolDefinition(id);
    const request = inputOf(message, id);
    if (id === 'translator') {
        const engine = await translatorEngine(valuesOf(wordsFor(id, request)));
        if (engine) message.trace = { ...message.trace, meant: [engine] };
    }
    if (id && tool && useSearchMeaning.getState().status === 'ready') {
        const meant = await settingsByMeaning(
            tool,
            request.ask === request.text && tool.input === 'text' ? '' : request.ask,
            nameOf(id),
            wordsFor(id, request),
        );
        if (meant.length)
            message.trace = {
                ...message.trace,
                meant: [...(message.trace.meant ?? []), ...meant],
            };
    }
    message.trace.ms = performance.now() - began;
    return message;
}

const POINTS =
    /\b(it|its|this|that|them|these|those|same|again|also|now|then|instead|result|originals?|(?:photo|picture|image|file|pdf)s?)\b/i;
const OTHER_MEDIA = /\b(videos?|audio|songs?|music|mp[34]|recordings?|csv|spreadsheets?)\b/i;
const ALL_OF_THEM = /\b(all|both|every|together|side by side)\b/i;

export async function decideInChat(
    text: string,
    files: ChatAttachment[],
    chosen: string | undefined,
    messages: StoredMessage[],
    open?: string,
) {
    const led = chosen ? undefined : await leadFor(text, files);
    const plain = await decideMessage(text, files, chosen, led);
    if (!messages.length) return plain;
    const [first] = plain.hits;
    if (files.length) {
        const joins =
            first &&
            files.length === 1 &&
            (JOINS_PDFS.has(first) || (isImageTool(first) && imageToolSetup(first).least > 1));
        if (!joins) return plain;
        for (const source of chatMedia(messages, text, open)) {
            const media = await source();
            if (
                media &&
                fitsFiles(
                    first,
                    media.files.map((file) => file.label),
                )
            )
                return decideMessage(text, [...media.files, ...files], chosen, led);
        }
        return plain;
    }
    if (chosen ? !takesFiles(chosen) : first && !takesFiles(first) && !POINTS.test(text))
        return plain;
    const comparing = /\bcompar/i.test(text);
    for (const source of chatMedia(messages, comparing ? '' : text, open)) {
        const media = await source();
        if (!media) continue;
        const names = media.files.map((file) => file.label);
        if (!chosen && /\b(?:pdfs|the pdf)\b/i.test(text) && allImages(names)) continue;
        const pages = allPdfs(names) && !PICTURE_WORDS.test(text);
        if (
            first &&
            isImageTool(first) &&
            !PDF_TOOLS.has(first) &&
            !allImages(names) &&
            !pages &&
            !isMedia(names)
        )
            continue;
        if (first && isPdfTool(first) && !fitsFiles(first, names)) continue;
        if (!chosen && OTHER_MEDIA.test(text) && (allImages(names) || allPdfs(names))) continue;
        await readChatText(media.files);
        const guess = chatMessage(text, media.files, chosen, led);
        const best = guess.hits[0];
        const reads = worksOnText(best) && chatText(media.files) !== undefined;
        if (reads && splitRequest(text).text) continue;
        const fits =
            best &&
            fitsFiles(best, names) &&
            (chosen ||
                guess.trace.by === 'online' ||
                guess.trace.by === 'meaning' ||
                guess.trace.scores.some((item) => item.id === best)) &&
            (chosen || reads || opensFiles(best, names));
        if (!fits) continue;
        const setup = isImageTool(best) ? imageToolSetup(best) : undefined;
        const sent = allSent(messages).filter((file) => file.image);
        const more =
            best === 'image-compare'
                ? [...sent.slice(-1), ...media.files.slice(0, 1)]
                : setup?.ordered && (setup.least > names.length || ALL_OF_THEM.test(text))
                  ? sent
                  : media.files;
        const pdfs = JOINS_PDFS.has(best)
            ? allSent(messages).filter((file) => allPdfs([file.label]))
            : [];
        const wider = pdfs.length > 1 && names.length < 2 ? pdfs : more;
        const used = wider.length > names.length ? wider : media.files;
        return { ...(await decideMessage(text, used, chosen, led)), reused: media.reused };
    }
    return plain;
}

const PICTURE_WORDS = /\b(?:photo|picture|image)s?\b/i;
const PICTURE_TOOLS = new Set([
    'qr-code-scanner',
    'social-image-maker',
    'social-image-resizer',
    'profile-picture-maker',
    'meme-generator',
    'add-caption-to-image',
]);
const PDF_TOOLS = new Set(['pdf-to-images', 'extract-pdf-images', 'compare-pdfs']);
const JOINS_PDFS = new Set(['merge-pdf', 'merge-front-and-back-scans', 'compare-pdfs']);

const worksOnText = (id?: string) => toolDefinition(id)?.input === 'text';

const opensFiles = (id: string, names: string[]) =>
    toolDefinition(id)?.input === 'files' ||
    (allImages(names) && PICTURE_TOOLS.has(id)) ||
    (allTables(names) && opensWorkbooks(id)) ||
    (allPdfs(names) && findTool(id)?.group.id === 'pdf');

const isMedia = (names: string[]) => allFilms(names) || allSounds(names);

function fitsFiles(id: string, names: string[]) {
    if (isMediaTool(id))
        return (takesFilms(id) && allFilms(names)) || (takesSounds(id) && allSounds(names));
    const pictures = allImages(names);
    if (PDF_TOOLS.has(id)) return allPdfs(names);
    if (isPdfTool(id)) {
        const { pdf, accept } = pdfToolSetup(id);
        const kinds = accept.split(',');
        return pdf
            ? allPdfs(names)
            : names.every((name) =>
                  kinds.some((kind) => kind.startsWith('.') && name.toLowerCase().endsWith(kind)),
              );
    }
    if (id === 'parquet-viewer' || id === 'excel-viewer') return toolsForFiles(names)[0] === id;
    if (id === 'file-compare' && pictures) return false;
    if (isImageTool(id)) return pictures;
    if (allPdfs(names)) return toolDefinition(id)?.input === 'files';
    return !pictures || PICTURE_TOOLS.has(id) || toolDefinition(id)?.input === 'files';
}

console.assert(
    fitsFiles('image-resizer', ['a.png']) &&
        !fitsFiles('image-resizer', ['a.pdf']) &&
        !fitsFiles('compress-pdf', ['a.png']) &&
        fitsFiles('file-checksum', ['a.png']) &&
        fitsFiles('pdf-to-images', ['a.pdf']) &&
        fitsFiles('merge-pdf', ['a.pdf', 'b.pdf']) &&
        fitsFiles('word-to-pdf', ['a.docx']) &&
        !fitsFiles('word-to-pdf', ['a.pdf']) &&
        fitsFiles('trim-video', ['a.mp4']) &&
        !fitsFiles('trim-video', ['a.wav']) &&
        !fitsFiles('audio-trimmer', ['a.png']) &&
        fitsFiles('speech-to-text', ['a.mp4']) &&
        !fitsFiles('unit-converter', ['a.pdf']) &&
        fitsFiles('parquet-viewer', ['a.parquet']) &&
        !fitsFiles('parquet-viewer', ['a.csv']),
    'attached files only go to tools that take their kind',
);

function withFileTools(
    ranked: string[],
    byKind: string[],
    typed = true,
    names: string[] = [],
    readable = false,
) {
    if (!typed && byKind.length) return byKind;
    const forFiles = ranked.filter((id) => opensFiles(id, names) || (readable && worksOnText(id)));
    const own =
        forFiles[0] === 'file-to-pdf' && byKind[0]?.endsWith('-to-pdf') ? byKind.slice(0, 1) : [];
    return [...new Set([...own, ...forFiles, ...byKind, ...ranked])].slice(0, 3);
}

console.assert(
    withFileTools(['hash-generator', 'file-checksum'], ['file-inspector']).join() ===
        'file-checksum,file-inspector,hash-generator' &&
        withFileTools(['file-to-pdf'], ['word-to-pdf'], true, ['a.docx'])[0] === 'word-to-pdf' &&
        withFileTools(['csv-to-json'], ['file-inspector'], true, ['a.csv'], true)[0] ===
            'csv-to-json',
    'with files attached, the tools that open files come first',
);

export const attachedFiles = (message: StoredMessage) => {
    const files = chatFiles(message.files.map((file) => file.id));
    return files.length && files.length === message.files.length ? files : undefined;
};

const namedText = (tool: { id: string }, text: string) => {
    const input = splitRequest(text).text;
    return Boolean(input && namedSettings(tool, text).rows.some((row) => row.value === input));
};

function requestOf(text: string, chosen?: string, id = chosen) {
    const input = toolDefinition(id)?.input;
    if (id && (input === 'none' || input === 'files' || isEmailTool(id)))
        return { ask: text.trim(), text: '' };
    if (id && !input && namedText({ id }, text)) return { ask: text.trim(), text: '' };
    const tool = chosen ? toolDefinition(chosen) : undefined;
    const request = messageRequest(
        text,
        chosen,
        (ask) => !tool || readSettings(tool, ask).length > 0,
    );
    if (!id || chosen || (request.text && pastedTool(text) !== id)) return request;
    const pasted = devText(id, text);
    return pasted ? { ask: text.replace(pasted, ' ').trim(), text: pasted } : request;
}

function inputOf(message: Pick<StoredMessage, 'text' | 'files' | 'chosen'>, id?: string) {
    const attached = worksOnText(id) ? chatText(message.files) : undefined;
    return attached !== undefined && !splitRequest(message.text).text
        ? { ask: message.text.trim(), text: attached }
        : requestOf(message.text, message.chosen, id);
}

const bare = (label = '') => label.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function saidByName(ask: string, id: string, row: WordSetting) {
    const name = bare(fieldOf(id, row.key)?.l);
    if (!name) return false;
    const end =
        typeof row.value === 'number'
            ? '(?=\\s*(?:$|[,;!?\\n]|(?:and|with|at|for|over)\\b))'
            : '(?!\\w)';
    const values = [String(row.value), row.shown].map(literal).join('|');
    return new RegExp(
        `(?<!\\w)${literal(name)}\\s*(?:is|are|=|:)?\\s*["“']?(?:${values})["”']?${end}`,
        'i',
    ).test(ask);
}

function wordsFor(id: string, request: ChatRequest): WordSetting[] {
    if (isEmailTool(id)) {
        const { rows, rest } = namedSettings({ id }, request.ask, false);
        const said = emailWords(id, rest);
        return [...rows, ...said.filter((row) => !rows.some((other) => other.key === row.key))];
    }
    const tool = toolDefinition(id);
    if (!tool) return namedSettings({ id }, request.ask).rows;
    if (request.ask === request.text && tool.input === 'text') return [];
    const numbers = calcWords(id, request.ask);
    if (numbers.length) {
        const rows = readSettings(tool, request.ask);
        const named = rows.filter((row) => saidByName(request.ask, id, row));
        const read = [
            ...named,
            ...numbers.filter((row) => !named.some((other) => other.key === row.key)),
        ];
        const more = rows.filter((row) => {
            const field = fieldOf(id, row.key);
            return (
                !read.some((other) => other.key === row.key) &&
                (['choice', 'switch'].includes(field?.k ?? '') ||
                    request.ask.toLowerCase().includes(bare(field?.l) || '\n\n'))
            );
        });
        return [...read, ...more];
    }
    const named = namedSettings(tool, request.ask);
    const own = devWords(id, named.rest).filter(
        (row) => !named.rows.some((other) => other.key === row.key),
    );
    return [
        ...own,
        ...readSettings(tool, request.ask).filter(
            (row) => !own.some((other) => other.key === row.key),
        ),
    ];
}

export function decidedTool(message: StoredMessage) {
    const id = message.chosen ?? message.hits[0];
    const request = inputOf(message, id);
    const definition = id ? toolDefinition(id) : undefined;
    const opens = Boolean(id && (isEmailTool(id) || (isUtilityTool(id) && settingsFor(id, ''))));
    const input = definition?.input;
    const words = id ? wordsFor(id, request) : [];
    const attached = id === PERSON_FINDER ? (attachedFiles(message)?.length ?? 0) : 0;
    const lacks =
        id === PERSON_FINDER ? personLacks(attached) : id ? stillNeeds(id, valuesOf(words)) : [];
    const runs = Boolean(
        id &&
        !message.offer &&
        !LIVE_ONLY.has(id) &&
        !lacksWords(id, valuesOf(words)) &&
        !lacks.length &&
        ((input === 'none' && !needsSecret(id)) ||
            (input === 'text' && request.text) ||
            (input === 'files' && !needsSecret(id) && attachedFiles(message))),
    );
    const meant = (message.trace?.meant ?? []).filter(
        (row) => !words.some((word) => word.key === row.key),
    );
    const settings = [...words, ...meant];
    const asks =
        lacks.length && (request.text || words.length || message.chosen || attached) ? lacks : [];
    return {
        id: message.chosen || runs || opens || asks.length ? id : undefined,
        request,
        runs,
        asks,
        settings,
        values: valuesOf(settings),
    };
}

const CALCS = new Set(calcTools.map((tool) => tool.id));

const NEEDS_MORE = new Set([
    'jsonpath-tester',
    'jq-playground',
    'regex-tester',
    'find-and-replace',
    'encrypt-text',
    'decrypt-text',
    'webhook-signature-checker',
]);

const STARTS_BLANK: Record<string, string[]> = {
    'resume-builder': ['Your name'],
    'form-builder': ['Fields'],
};

const PHOTOS_NEEDED = 'Photos';
const PERSON_NEEDED = 'A photo of the person';

const personLacks = (attached: number) =>
    attached > 1 ? [PERSON_NEEDED] : attached ? [PHOTOS_NEEDED] : [PHOTOS_NEEDED, PERSON_NEEDED];

console.assert(
    personLacks(1).join() === PHOTOS_NEEDED && personLacks(5).join() === PERSON_NEEDED,
    'one attached photo is the person, several are the photos to search',
);

function stillNeeds(id: string, values: ReturnType<typeof valuesOf>) {
    const fields = settingsFor(id, '')?.f ?? [];
    if (STARTS_BLANK[id]) return STARTS_BLANK[id];
    if (CALCS.has(id)) return missingFields(fields, values);
    return NEEDS_MORE.has(id)
        ? fields
              .filter(
                  (field) => field.req && !values[field.key] && fieldShown(field, fields, values),
              )
              .map((field) => field.l)
        : [];
}

const LIVE_ONLY = new Set([
    'share-text',
    'websocket-tester',
    'webhook-inbox',
    'stun-turn-tester',
    PERSON_FINDER,
]);
const SECRET_OPTIONAL = new Set(['http-client']);

const needsSecret = (id: string) => {
    const tool = toolDefinition(id);
    return Boolean(
        tool &&
        !SECRET_OPTIONAL.has(id) &&
        Object.entries(specsOf(tool.options)).some(
            ([key, spec]) =>
                !spec.default && isSecretField({ key, l: key, k: fieldOf(id, key)?.k ?? '' }),
        ),
    );
};

console.assert(
    needsSecret('totp-generator') &&
        needsSecret('jwt-generator') &&
        !needsSecret('http-client') &&
        !needsSecret('password-generator'),
    'a tool that needs a secret to run is found',
);

const takesFiles = (id: string) =>
    toolDefinition(id)?.input === 'files' ||
    Boolean(settingsFor(id, '')?.f.some((field) => field.k === 'file'));

console.assert(
    takesFiles('meme-generator') && takesFiles('file-checksum') && !takesFiles('thread-splitter'),
    'attached files go to tools that open files, photo tools included',
);

export async function handToTool(id: string, files?: File[]) {
    if (!files) return;
    if (id === PERSON_FINDER) return handPhotos(files);
    if (opensWorkbooks(id)) return handFiles(id, files);
    if (!worksOnText(id)) useChosenFiles.getState().hand(id, files);
}

const nameOf = (id: string) => findTool(id)?.tool.name ?? id;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function traceOf(
    message: StoredMessage,
    trace: MessageTrace,
    request: ChatRequest,
    runs: boolean,
    rows: WordSetting[],
    asks: string[],
): DecisionTrace {
    const best = message.hits[0];
    const top = trace.scores[0]?.score ?? 0;
    const next = trace.scores[1]?.score;
    const words = trace.by === 'words';
    const points = (score: number) => (words ? plural(score, 'point') : score.toFixed(2));
    const lead = next === undefined ? '' : `, leads the next by ${points(top - next)}`;
    const placed =
        trace.by === 'online'
            ? 'The online AI read your request and put it first'
            : `It scores ${points(top)}, the most of ${plural(trace.scores.length, 'matching tool')}${lead}`;
    const ranText =
        best && toolDefinition(best)?.input === 'files'
            ? 'and you attached files for it, so it ran on them on this device. Nothing was uploaded.'
            : best && toolDefinition(best)?.input === 'none'
              ? toolDefinition(best)?.effects === 'secret'
                  ? 'and it needs no input, so it ran with the settings your message names. What it makes is never kept in this chat: reopening the chat makes new ones.'
                  : 'and it needs no input, so it ran with the settings your message names.'
              : message.files.length && request.text === chatText(message.files)
                ? 'and you attached a text file, so it ran on what’s in it on this device. Nothing was uploaded.'
                : 'and your message has text for it, so it ran on that text.';
    const decided = !best
        ? {
              title: 'No tool fits',
              why: 'Nothing scored high enough to propose. Name what to do, such as compress, merge or convert.',
          }
        : trace.by === 'chosen'
          ? {
                title: t('You chose {{a}}', { a: nameOf(best) }),
                why: runs
                    ? `You picked it with @, so it ran ${request.text ? 'on your text ' : ''}without guessing.`
                    : 'You picked it with @, so it opens without guessing.',
            }
          : runs
            ? {
                  title: t('Decided: {{a}}', { a: nameOf(best) }),
                  why:
                      trace.learnt === best
                          ? `You picked it for a request like this before, so it goes first, ${ranText}`
                          : `${placed}, ${ranText}`,
              }
            : asks.length
              ? {
                    title: t('Decided: {{a}}', { a: nameOf(best) }),
                    why: `${placed}, so it opens with what your message gave it. It still needs ${asks.join(', ')}.`,
                }
              : best && isEmailTool(best)
                ? {
                      title: t('Decided: {{a}}', { a: nameOf(best) }),
                      why: `${placed}, so it opens with any details your message names filled in.`,
                  }
                : {
                      title: t('Offered {{a}}', { a: plural(message.hits.length, 'tool') }),
                      why:
                          best === 'share-text'
                              ? `${nameOf(best)} makes a public link, so it opens on its own page with your text. Choose Create link there when you’re ready.`
                              : best === PERSON_FINDER
                                ? `${nameOf(best)} needs your photos and one photo of the person, so it opens on its own page. Everything stays on this device.`
                                : LIVE_ONLY.has(best)
                                  ? `${nameOf(best)} keeps a connection open, so it runs on its own page.`
                                  : needsSecret(best)
                                    ? `${nameOf(best)} needs your secret, so it opens on its own page. Type the secret there: it’s never kept in this chat.`
                                    : toolDefinition(best)?.input === 'files'
                                      ? message.offer
                                          ? 'Your message doesn’t name what to do with the file, so the common choices are offered.'
                                          : message.files.length
                                            ? 'Attached files stay on this device only while this page is open. Open the tool and choose them again.'
                                            : `${nameOf(best)} works on files. Attach them with the paperclip, or open the tool and choose them there.`
                                      : toolDefinition(best)?.input === 'none'
                                        ? `Your message doesn’t say what ${nameOf(best)} should work on, so it’s offered to open. Add it to the message to run it here.`
                                        : request.text
                                          ? `${nameOf(best)} doesn’t work on pasted text, so the tools that fit are offered to open.`
                                          : message.files.length
                                            ? 'An attached text file is read only while this page is open, up to 5 MB. Open the tool and choose it again.'
                                            : 'There’s no text in the message to run on, so the tools that fit are offered to open.',
                  };
    return {
        request: request.ask || message.text,
        time: tookTime(trace.ms),
        attached: message.files.length
            ? `${message.reused === 'result' ? 'The last result in this chat, ' : message.reused ? 'Attached earlier in this chat, ' : ''}${plural(message.files.length, 'file')}: ${message.files.map((file) => file.label).join(', ')}.`
            : request.text
              ? `No files. The ${plural(request.text.length, 'character')} of text in your message are the input.`
              : 'No files and no text, so every tool is in the running.',
        scores: trace.scores.map(({ id, score }) => ({
            name: nameOf(id),
            score: top ? (words ? score / top : score) : 0,
            ...(words ? { shown: `${score} pt` } : {}),
        })),
        matched: words ? 'Matched it by words' : 'Matched it by meaning',
        ...(trace.by === 'chosen'
            ? {}
            : {
                  past: !trace.learning
                      ? 'Learn from my choices is off, so past picks don’t count.'
                      : trace.learnt
                        ? `You picked ${nameOf(trace.learnt)} for a request like this before, so it goes first.`
                        : 'No past choices for a request like this.',
              }),
        decided,
        settings:
            runs || asks.length || trace.by === 'chosen' || (best && isEmailTool(best))
                ? rows.map((row) => ({
                      words: `“${row.words}”`,
                      value: `${row.label} · ${row.shown}${row.score === undefined ? '' : ` · ${row.score.toFixed(2)}`}`,
                  }))
                : [],
        ...(trace.by === 'online' ? { online: true } : {}),
        engine: rows.some((row) => row.score !== undefined)
            ? `${ENGINES[trace.by].replace(PRIVATE, '')} · ${MEANING_ENGINE}`
            : ENGINES[trace.by],
    };
}

export function ChatThread({
    messages,
    beside,
    onOpen,
}: {
    messages: StoredMessage[];
    beside?: string;
    onOpen?: (toolId: string, messageId?: string) => void;
}) {
    const navigate = useNavigate();
    const besideChat = useSetting<string>(OPEN_KEY, 'Beside the chat') !== 'Full page';
    const openTool = (toolId: string, messageId: string) =>
        besideChat && onOpen
            ? onOpen(toolId, messageId)
            : void navigate({ to: '/tools/$toolId', params: { toolId } });
    const last = messages.at(-1);
    const hasPhotos = useChosenFiles((store) => Boolean(store.files[PERSON_FINDER]?.length));
    const hasPerson = useChosenFiles((store) => Boolean(store.files[PERSON]?.length));
    return messages.map((message) => {
        const hits = message.hits.flatMap((id) => findTool(id) ?? []);
        const best = hits[0];
        const { id, request, runs, asks: lacks, settings, values } = decidedTool(message);
        const searching = best?.tool.id === PERSON_FINDER && message === last;
        const foundPhotos =
            searching && beside !== PERSON_FINDER && hasPhotos && hasPerson ? (
                <ChatFoundPhotos />
            ) : null;
        const asks = searching
            ? lacks.filter((label) => !(label === PHOTOS_NEEDED ? hasPhotos : hasPerson))
            : lacks;
        const { ask, text } = request;
        const given = text || (chatText(message.files) ?? '');
        const runnable = runs && id ? toolDefinition(id) : undefined;
        const files = attachedFiles(message);
        const openWithFiles = (toolId: string) => {
            void handToTool(toolId, files).then(() => openTool(toolId, message.id));
        };
        const compact = Boolean(beside && id === beside && message === last);
        const look = best ? toolLook(best.tool, best.group.id, best.section.name) : undefined;
        const answer =
            runnable && best ? (
                <ChatCard>
                    <ChatToolResult
                        tool={runnable}
                        name={best.tool.name}
                        text={text}
                        files={runnable.input === 'files' ? files : undefined}
                        source={
                            message.files.length && text === chatText(message.files)
                                ? message.files[0]?.label
                                : undefined
                        }
                        values={values}
                        compact={compact}
                        message={message.id}
                        onOpen={openWithFiles}
                    />
                </ChatCard>
            ) : best && look && (message.chosen || lacks.length || isEmailTool(best.tool.id)) ? (
                <ChatCard>
                    <ChatLayout kind="row-wide">
                        <ChatToolIcon icon={look.icon} hue={look.hue} />
                        <ChatLayout kind="detail">
                            <ChatText kind="strong">{t(best.tool.name)}</ChatText>
                            <ChatText kind="muted-sm">
                                {(settings.length
                                    ? t('Filled in: {{a}}', {
                                          a: settings.map((row) => row.label).join(', '),
                                      })
                                    : toolDescription(best.tool.id)) ||
                                    `${best.group.label} · ${best.section.name}`}
                            </ChatText>
                            {asks.length ? (
                                <ChatText kind="muted-sm">
                                    {t('Still needed in the tool: {{a}}', {
                                        a: asks.map((label) => t(label)).join(', '),
                                    })}
                                </ChatText>
                            ) : null}
                        </ChatLayout>
                    </ChatLayout>
                    {foundPhotos}
                    {compact ? null : (
                        <ChatLayout kind="actions">
                            <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                    fillTool(best.tool.id, text, values);
                                    openWithFiles(best.tool.id);
                                }}
                            >
                                <HugeiconsIcon icon={LinkSquare02Icon} />
                                {t('Open in')} {t(best.tool.name)}
                            </Button>
                        </ChatLayout>
                    )}
                </ChatCard>
            ) : (
                <ChatCard>
                    {foundPhotos}
                    {hits.length ? (
                        <>
                            <ChatText kind="muted">{t('Tools that fit this request:')}</ChatText>
                            <ChatLayout kind="actions">
                                {hits.map((hit) => (
                                    <Button
                                        key={hit.tool.id}
                                        size="sm"
                                        onClick={() => {
                                            if (hit.tool.id !== best?.tool.id)
                                                useLearntChoices
                                                    .getState()
                                                    .learn(
                                                        ask ||
                                                            message.files
                                                                .map((file) => file.label)
                                                                .join(' '),
                                                        hit.tool.id,
                                                    );
                                            const said = headlineIn(ask);
                                            if (isEmailTool(hit.tool.id))
                                                fillTool(
                                                    hit.tool.id,
                                                    '',
                                                    valuesOf(emailWords(hit.tool.id, message.text)),
                                                );
                                            else if (said && takesHeadline(hit.tool.id))
                                                fillTool(hit.tool.id, said, {});
                                            else if (
                                                given &&
                                                (toolDefinition(hit.tool.id)?.input === 'text' ||
                                                    !toolDefinition(hit.tool.id))
                                            )
                                                fillTool(
                                                    hit.tool.id,
                                                    given,
                                                    valuesOf(wordsFor(hit.tool.id, request)),
                                                );
                                            openWithFiles(hit.tool.id);
                                        }}
                                    >
                                        <HugeiconsIcon icon={LinkSquare02Icon} />
                                        {t(hit.tool.name)}
                                    </Button>
                                ))}
                            </ChatLayout>
                        </>
                    ) : (
                        <ChatText kind="muted">
                            {t(
                                'No tool matches that yet. Say what to do with it, such as compress, merge or convert.',
                            )}
                        </ChatText>
                    )}
                </ChatCard>
            );
        return (
            <Fragment key={message.id}>
                <ChatBubble text={message.text} time={message.time}>
                    {message.files.length || message.chosen ? (
                        <ChatLayout kind="actions">
                            {message.chosen ? (
                                <ChatFileChip icon={look?.icon ?? LinkSquare02Icon}>
                                    {`@${nameOf(message.chosen)}`}
                                </ChatFileChip>
                            ) : null}
                            {message.files.map((file) => (
                                <ChatFileChip
                                    key={file.id}
                                    icon={file.image ? Image01Icon : File01Icon}
                                >
                                    {t(file.label)}
                                </ChatFileChip>
                            ))}
                        </ChatLayout>
                    ) : null}
                </ChatBubble>
                <AiDecision
                    trace={
                        message.trace
                            ? traceOf(message, message.trace, request, runs, settings, asks)
                            : EMPTY_TRACE
                    }
                    hidden={!message.trace}
                    message={message.text}
                >
                    {answer}
                </AiDecision>
                <ChatScrollAnchor />
            </Fragment>
        );
    });
}
