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
import { chatFiles, toolsForFiles } from '@/lib/chat-files';
import { messageRequest, tookTime, type ChatRequest } from '@/lib/chat-request';
import { fillTool } from '@/lib/fill-tool';
import { askMeaning, wantsMeaning } from '@/lib/meaning-search';
import { MEANING_ENGINE, settingsByMeaning } from '@/lib/settings-by-meaning';
import { readSettings, specsOf, valuesOf, type WordSetting } from '@/lib/settings-from-words';
import { isSecretField, settingsFor } from '@/lib/tool-settings';
import { toolLook } from '@/lib/tool-look';
import { toolDefinition } from '@/tools';
import type { MessageTrace, StoredMessage } from '@/stores/chats';
import { learning, learntTool, putFirst, useLearntChoices } from '@/stores/learnt-choices';
import { useSearchMeaning } from '@/stores/search-meaning';
import { useChosenFiles } from '@/stores/chosen-files';
import { useSetting } from '@/stores/settings';

const OPEN_KEY = 'AI workspace: Open a tool from the chat';
const PRIVATE = ' · nothing you typed left this device';
const ENGINES: Record<MessageTrace['by'], string> = {
    words: 'Search by words · tool names, descriptions and phrases · nothing you typed left this device',
    meaning: 'Search by meaning · all-MiniLM-L6-v2 · nothing you typed left this device',
    chosen: 'You picked the tool with @ · nothing you typed left this device',
};
const EMPTY_TRACE: DecisionTrace = {
    request: '',
    time: '',
    attached: '',
    scores: [],
    decided: { title: '', why: '' },
    settings: [],
};

export function chatMessage(
    text: string,
    files: ChatAttachment[],
    chosen?: string,
): StoredMessage & { trace: MessageTrace } {
    const began = performance.now();
    const asked = requestOf(text, chosen).ask || files.map((file) => file.label).join(' ');
    const learns = learning();
    const ranked = chosen ? [] : rankTools(asked);
    const byKind = chosen ? [] : toolsForFiles(files.map((file) => file.label));
    const learnt =
        chosen || !learns ? undefined : learntTool(useLearntChoices.getState().choices, asked);
    return {
        id: crypto.randomUUID(),
        text,
        files,
        time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        hits: chosen
            ? [chosen]
            : putFirst(
                  files.length
                      ? withFileTools(
                            ranked.map((item) => item.hit.tool.id),
                            byKind,
                            Boolean(requestOf(text, chosen).ask),
                        )
                      : ranked.map((item) => item.hit.tool.id),
                  learnt,
              ),
        at: Date.now(),
        ...(chosen ? { chosen } : {}),
        trace: {
            ms: performance.now() - began,
            by: chosen ? 'chosen' : 'words',
            scores: ranked.map((item) => ({ id: item.hit.tool.id, score: item.score })),
            ...(learnt ? { learnt } : {}),
            learning: learns,
        },
    };
}

export async function decideMessage(text: string, files: ChatAttachment[], chosen?: string) {
    const began = performance.now();
    const message = chatMessage(text, files, chosen);
    if (
        !chosen &&
        !message.hits.length &&
        useSearchMeaning.getState().status === 'ready' &&
        wantsMeaning(text)
    ) {
        const hits = await askMeaning(text, 3);
        message.hits = hits.map((hit) => hit.id);
        message.trace = { ...message.trace, by: 'meaning', scores: hits };
    }
    const id = chosen ?? message.hits[0];
    const tool = toolDefinition(id);
    const request = requestOf(text, chosen, id);
    if (id && tool && useSearchMeaning.getState().status === 'ready') {
        const meant = await settingsByMeaning(
            tool,
            request.ask === request.text && tool.input === 'text' ? '' : request.ask,
            nameOf(id),
            wordsFor(id, request),
        );
        if (meant.length) message.trace = { ...message.trace, meant };
    }
    message.trace.ms = performance.now() - began;
    return message;
}

function withFileTools(ranked: string[], byKind: string[], typed = true) {
    if (!typed && byKind.length) return byKind;
    const forFiles = ranked.filter((id) => toolDefinition(id)?.input === 'files');
    return [...new Set([...forFiles, ...byKind, ...ranked])].slice(0, 3);
}

console.assert(
    withFileTools(['hash-generator', 'file-checksum'], ['file-inspector']).join() ===
        'file-checksum,file-inspector,hash-generator',
    'with files attached, the tools that open files come first',
);

export const attachedFiles = (message: StoredMessage) => {
    const files = chatFiles(message.files.map((file) => file.id));
    return files.length && files.length === message.files.length ? files : undefined;
};

function requestOf(text: string, chosen?: string, id = chosen) {
    if (id && toolDefinition(id)?.input === 'none') return { ask: text.trim(), text: '' };
    const tool = chosen ? toolDefinition(chosen) : undefined;
    return messageRequest(text, chosen, (ask) => !tool || readSettings(tool, ask).length > 0);
}

function wordsFor(id: string, request: ChatRequest): WordSetting[] {
    const tool = toolDefinition(id);
    return tool && (request.ask !== request.text || tool.input !== 'text')
        ? readSettings(tool, request.ask)
        : [];
}

export function decidedTool(message: StoredMessage) {
    const id = message.chosen ?? message.hits[0];
    const request = requestOf(message.text, message.chosen, id);
    const definition = id ? toolDefinition(id) : undefined;
    const utilityWorkspace = Boolean(id && isUtilityTool(id) && settingsFor(id, ''));
    const input = definition?.input;
    const runs = Boolean(
        id &&
        definition?.effects !== 'network' &&
        ((input === 'none' && !needsSecret(id)) ||
            (input === 'text' && request.text) ||
            (input === 'files' && !needsSecret(id) && attachedFiles(message))),
    );
    const words = id ? wordsFor(id, request) : [];
    const meant = (message.trace?.meant ?? []).filter(
        (row) => !words.some((word) => word.key === row.key),
    );
    const settings = [...words, ...meant];
    return {
        id: message.chosen || runs || utilityWorkspace ? id : undefined,
        request,
        runs,
        settings,
        values: valuesOf(settings),
    };
}

const needsSecret = (id: string) => {
    const tool = toolDefinition(id);
    return Boolean(
        tool &&
        Object.entries(specsOf(tool.options)).some(
            ([key, spec]) => !spec.default && isSecretField({ key, l: key, k: '' }),
        ),
    );
};

console.assert(
    needsSecret('totp-generator') && !needsSecret('password-generator'),
    'a tool that needs a secret to run is found',
);

const takesFiles = (id: string) =>
    toolDefinition(id)?.input === 'files' ||
    Boolean(settingsFor(id, '')?.f.some((field) => field.k === 'file'));

console.assert(
    takesFiles('meme-generator') && takesFiles('file-checksum') && !takesFiles('thread-splitter'),
    'attached files go to tools that open files, photo tools included',
);

const nameOf = (id: string) => findTool(id)?.tool.name ?? id;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function traceOf(
    message: StoredMessage,
    trace: MessageTrace,
    request: ChatRequest,
    runs: boolean,
    rows: WordSetting[],
): DecisionTrace {
    const best = message.hits[0];
    const top = trace.scores[0]?.score ?? 0;
    const next = trace.scores[1]?.score;
    const words = trace.by === 'words';
    const points = (score: number) => (words ? plural(score, 'point') : score.toFixed(2));
    const lead = next === undefined ? '' : `, leads the next by ${points(top - next)}`;
    const ranText =
        best && toolDefinition(best)?.input === 'files'
            ? 'and you attached files for it, so it ran on them on this device. Nothing was uploaded.'
            : best && toolDefinition(best)?.input === 'none'
              ? toolDefinition(best)?.effects === 'secret'
                  ? 'and it needs no input, so it ran with the settings your message names. What it makes is never kept in this chat: reopening the chat makes new ones.'
                  : 'and it needs no input, so it ran with the settings your message names.'
              : 'and your message has text for it, so it ran on that text.';
    const decided = !best
        ? {
              title: 'No tool fits',
              why: 'Nothing scored high enough to propose. Name what to do, such as compress, merge or convert.',
          }
        : trace.by === 'chosen'
          ? {
                title: `You chose ${nameOf(best)}`,
                why: runs
                    ? `You picked it with @, so it ran ${request.text ? 'on your text ' : ''}without guessing.`
                    : 'You picked it with @, so it opens without guessing.',
            }
          : runs
            ? {
                  title: `Decided: ${nameOf(best)}`,
                  why:
                      trace.learnt === best
                          ? `You picked it for a request like this before, so it goes first, ${ranText}`
                          : `It scores ${points(top)}, the most of ${plural(trace.scores.length, 'matching tool')}${lead}, ${ranText}`,
              }
            : {
                  title: `Offered ${plural(message.hits.length, 'tool')}`,
                  why:
                      toolDefinition(best)?.effects === 'network'
                          ? `${nameOf(best)} makes a public link, so it opens on its own page with your text. Choose Create link there when you’re ready.`
                          : needsSecret(best)
                            ? `${nameOf(best)} needs your secret, so it opens on its own page. Type the secret there: it’s never kept in this chat.`
                            : toolDefinition(best)?.input === 'files'
                              ? message.files.length
                                  ? 'Attached files stay on this device only while this page is open. Open the tool and choose them again.'
                                  : `${nameOf(best)} works on files. Attach them with the paperclip, or open the tool and choose them there.`
                              : request.text
                                ? `${nameOf(best)} doesn’t work on pasted text, so the tools that fit are offered to open.`
                                : 'There’s no text in the message to run on, so the tools that fit are offered to open.',
              };
    return {
        request: request.ask || message.text,
        time: tookTime(trace.ms),
        attached: message.files.length
            ? `${plural(message.files.length, 'file')}: ${message.files.map((file) => file.label).join(', ')}.`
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
            runs || trace.by === 'chosen'
                ? rows.map((row) => ({
                      words: `“${row.words}”`,
                      value: `${row.label} · ${row.shown}${row.score === undefined ? '' : ` · ${row.score.toFixed(2)}`}`,
                  }))
                : [],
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
    onOpen?: (toolId: string) => void;
}) {
    const navigate = useNavigate();
    const besideChat = useSetting<string>(OPEN_KEY, 'Beside the chat') !== 'Full page';
    const openTool = (toolId: string) =>
        besideChat && onOpen
            ? onOpen(toolId)
            : void navigate({ to: '/tools/$toolId', params: { toolId } });
    const last = messages.at(-1);
    return messages.map((message) => {
        const hits = message.hits.flatMap((id) => findTool(id) ?? []);
        const { id, request, runs, settings, values } = decidedTool(message);
        const { ask, text } = request;
        const best = hits[0];
        const runnable = runs && id ? toolDefinition(id) : undefined;
        const files = attachedFiles(message);
        const openWithFiles = (toolId: string) => {
            if (files && takesFiles(toolId)) useChosenFiles.getState().hand(toolId, files);
            openTool(toolId);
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
                        values={values}
                        compact={compact}
                        onOpen={openWithFiles}
                    />
                </ChatCard>
            ) : message.chosen && best && look ? (
                <ChatCard>
                    <ChatLayout kind="row-wide">
                        <ChatToolIcon icon={look.icon} hue={look.hue} />
                        <ChatLayout kind="detail">
                            <ChatText kind="strong">{best.tool.name}</ChatText>
                            <ChatText kind="muted-sm">
                                {toolDescription(best.tool.id) ||
                                    `${best.group.label} · ${best.section.name}`}
                            </ChatText>
                        </ChatLayout>
                    </ChatLayout>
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
                                Open in {best.tool.name}
                            </Button>
                        </ChatLayout>
                    )}
                </ChatCard>
            ) : (
                <ChatCard>
                    {hits.length ? (
                        <>
                            <ChatText kind="muted">Tools that fit this request:</ChatText>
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
                                            if (
                                                text &&
                                                (toolDefinition(hit.tool.id)?.input === 'text' ||
                                                    !toolDefinition(hit.tool.id))
                                            )
                                                fillTool(
                                                    hit.tool.id,
                                                    text,
                                                    valuesOf(wordsFor(hit.tool.id, request)),
                                                );
                                            openWithFiles(hit.tool.id);
                                        }}
                                    >
                                        <HugeiconsIcon icon={LinkSquare02Icon} />
                                        {hit.tool.name}
                                    </Button>
                                ))}
                            </ChatLayout>
                        </>
                    ) : (
                        <ChatText kind="muted">
                            No tool matches that yet. Say what to do with it, such as compress,
                            merge or convert.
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
                                    {file.label}
                                </ChatFileChip>
                            ))}
                        </ChatLayout>
                    ) : null}
                </ChatBubble>
                <AiDecision
                    trace={
                        message.trace
                            ? traceOf(message, message.trace, request, runs, settings)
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
