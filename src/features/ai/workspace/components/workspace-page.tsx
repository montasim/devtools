import {
    AiChat02Icon,
    ArrowUp02Icon,
    BubbleChatIcon,
    Delete02Icon,
    PlusSignIcon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { AiBadge } from '@/features/ai/ai-badge';
import { acceptsFile } from '@/features/ai/file-commands/actions';
import { planRequest, takesRequests, type Option } from '@/features/ai/file-commands/plan';
import { checkRuntime, useModels } from '@/features/ai/models';
import {
    checkSearchModel,
    downloadSearchModel,
    searchDownloadMb,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { Centered } from '@/features/json/components/result/states';
import { taskLink } from '@/features/json/tasks/registry';
import { stageFileImport } from '@/features/library/file-handoff';
import { PDF_MAX_BYTES } from '@/features/pdf/limits';
import { cn } from '@/lib/utils';

import {
    listChats,
    newChat,
    newId,
    removeChat,
    saveChat,
    withMessages,
    type Chat,
    type Message,
} from '../chats';
import { runSteps } from '../run';
import {
    AttachmentTile,
    CARD_BOX,
    FileChip,
    optionOf,
    PlanCard,
    ResultCard,
} from './message-cards';
import { useVoiceInput } from '@/features/ai/voice-input';

export const WORKSPACE_CARD =
    'flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900';
export const WORKSPACE_GRID = 'grid min-h-0 flex-1 gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]';
export const PANEL_HEADER =
    'flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-white/10';

const ACCEPT = 'image/*,.pdf,application/pdf';
const when = (time: number) =>
    new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** The files a new request works on: the last result's, else the last ones attached. */
function latestFiles(messages: Message[]) {
    for (const message of messages.toReversed()) {
        // A report (word count, metadata) can't be worked on: go back to the file before it
        const usable =
            message.role === 'user' || message.kind === 'result'
                ? message.files.filter(takesRequests)
                : [];
        if (usable.length) return usable;
    }
    return [];
}

/**
 * The AI workspace: attach an image or PDF, say what to do, check the proposed action and run
 * it here. The on-device search model picks the action, code reads the settings, the tools'
 * own engines do the work, and every chat is kept in this browser.
 */
export function WorkspacePage({ chatId }: { chatId?: string }) {
    const navigate = useNavigate();
    const model = useSearchModel();
    const downloadMb = searchDownloadMb(useModels((m) => m.runtime));
    const [chats, setChats] = useState<Chat[]>();
    const store = useRef<Chat[]>([]);
    const [text, setText] = useState('');
    const [attached, setAttached] = useState<File[]>([]);
    const [problem, setProblem] = useState('');
    const [thinking, setThinking] = useState(false);
    const [running, setRunning] = useState<{ id: string; step: number; of: number }>();
    const [showHistory, setShowHistory] = useState(false);
    const [dragging, setDragging] = useState(false);
    const work = useRef<AbortController>(undefined);
    const picker = useRef<HTMLInputElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    // Spoken words follow what was typed before listening, and grow as they are heard
    const typedBefore = useRef('');
    const voice = useVoiceInput({
        onStart: () => {
            typedBefore.current = text.trim() ? text.trimEnd() + ' ' : '';
        },
        onText: (said, final) => {
            setText(typedBefore.current + said);
            if (final) field.current?.focus();
        },
    });

    useEffect(() => {
        void checkSearchModel({ warm: true });
        void checkRuntime();
        void listChats().then((list) => {
            store.current = list;
            setChats(list);
        });
        return () => work.current?.abort();
    }, []);

    const chat = chats?.find((c) => c.id === chatId);
    const messages = chat?.messages ?? [];

    const ready = model.status === 'ready';
    const preparing = model.status === 'downloading' || model.status === 'preparing';
    const busy = thinking || Boolean(running);

    function commit(next: Chat) {
        store.current = [next, ...store.current.filter((c) => c.id !== next.id)];
        setChats(store.current);
        void saveChat(next);
    }
    const get = (id: string) => store.current.find((c) => c.id === id);
    function append(id: string, ...added: Message[]) {
        const current = get(id);
        if (current) commit(withMessages(current, added));
    }
    function patch(id: string, messageId: string, change: (message: Message) => Message) {
        const current = get(id);
        if (current)
            commit({
                ...current,
                messages: current.messages.map((m) => (m.id === messageId ? change(m) : m)),
            });
    }
    /** Proposals still waiting when a new request comes in no longer apply. */
    function retire(id: string) {
        const current = get(id);
        if (
            current?.messages.some(
                (m) => m.role === 'assistant' && m.kind === 'plan' && m.state === 'proposed',
            )
        )
            commit({
                ...current,
                messages: current.messages.map((m) =>
                    m.role === 'assistant' && m.kind === 'plan' && m.state === 'proposed'
                        ? { ...m, state: 'replaced' }
                        : m,
                ),
            });
    }
    const note = (words: string, error?: boolean): Extract<Message, { kind: 'note' }> => ({
        id: newId(),
        role: 'assistant',
        kind: 'note',
        text: words,
        error,
    });

    function attach(files: File[]) {
        const next = [...attached, ...files];
        const unusable = files.filter((file) => !takesRequests(file));
        setProblem(
            unusable.length
                ? `${unusable[0].name} isn’t an image or a PDF. The workspace works with those for now.`
                : next.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES
                  ? 'Attach files totaling 100 MB or less.'
                  : '',
        );
        if (unusable.length || next.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES)
            return;
        setAttached(next.slice(0, 20));
    }

    async function send() {
        const words = text.trim();
        if (busy || (!words && !attached.length)) return;
        if (!ready) {
            setProblem('Turn on the search model first: it finds the action for your request.');
            return;
        }
        // "make it smaller" sent before any file runs once a file is attached
        const last = messages.at(-1);
        const request =
            words ||
            (last?.role === 'assistant' && last.kind === 'note' ? last.awaiting : undefined) ||
            '';
        const id =
            chat?.id ??
            (() => {
                const fresh = newChat(words || attached[0].name);
                commit(fresh);
                return fresh.id;
            })();
        const files = attached.length ? attached : latestFiles(messages);
        retire(id);
        append(id, { id: newId(), role: 'user', text: words, files: attached });
        setText('');
        setAttached([]);
        setProblem('');
        if (!chatId) void navigate({ to: '/ai-workspace', search: { chat: id }, replace: true });
        if (!files.length)
            return append(id, {
                ...note('Attach an image or a PDF, and I’ll do that.'),
                awaiting: words || undefined,
            });
        if (!request)
            return append(
                id,
                note(
                    `What should I do with ${files.length > 1 ? 'these files' : files[0].name}? For example: rotate 90 degrees, compress it, or keep pages 2 to 4.`,
                ),
            );
        setThinking(true);
        try {
            const steps = await planRequest(request, files[0]);
            if (!steps.length)
                return append(
                    id,
                    note(`No action here works on ${files[0].name}. Attach an image or a PDF.`),
                );
            append(id, {
                id: newId(),
                role: 'assistant',
                kind: 'plan',
                files,
                state: 'proposed',
                steps: steps.map((step) => ({
                    text: step.text,
                    fits: step.fits,
                    chosen: step.fits ? 0 : -1,
                    options: step.options.map(({ action, settings }) => ({
                        name: action.name,
                        settings,
                    })),
                })),
            });
        } finally {
            setThinking(false);
        }
    }

    async function run(id: string, plan: Extract<Message, { kind: 'plan' }>) {
        const steps = plan.steps.map((step) => optionOf(step, step.chosen)!);
        const controller = new AbortController();
        work.current = controller;
        setRunning({ id: plan.id, step: 0, of: steps.length });
        try {
            const output = await runSteps(steps, plan.files, controller.signal, (step) =>
                setRunning({ id: plan.id, step, of: steps.length }),
            );
            patch(id, plan.id, (m) => ({ ...m, state: 'ran' }) as Message);
            append(id, {
                id: newId(),
                role: 'assistant',
                kind: 'result',
                ran: steps.map((s) => s.action.name),
                summary: output.summary,
                files: output.files,
                text: output.text,
                empty: output.empty,
            });
        } catch (cause) {
            if (controller.signal.aborted) return;
            patch(id, plan.id, (m) => ({ ...m, state: 'failed' }) as Message);
            append(id, note((cause as Error).message, true));
        } finally {
            if (work.current === controller) setRunning(undefined);
        }
    }

    async function open(option: Option, files: File[]) {
        const file = files.find((f) => acceptsFile(option.action, f)) ?? files[0];
        stageFileImport(option.action.task, file, option.settings);
        await navigate(taskLink(option.action.task));
    }

    function remove(target: Chat) {
        store.current = store.current.filter((c) => c.id !== target.id);
        setChats(store.current);
        void removeChat(target.id);
        if (target.id === chatId) void navigate({ to: '/ai-workspace', search: {} });
        toast('Chat deleted', { action: { label: 'Undo', onClick: () => commit(target) } });
    }

    function startNew() {
        setShowHistory(false);
        void navigate({ to: '/ai-workspace', search: {} });
    }

    const history = (
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {chats && !chats.length ? (
                <p className="px-2 py-3 text-sm text-slate-600 dark:text-slate-400">
                    Your chats appear here. They stay in this browser.
                </p>
            ) : (
                <ul className="space-y-0.5 sec-cascade">
                    {chats?.map((c) => (
                        <li key={c.id} className="group relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowHistory(false);
                                    void navigate({ to: '/ai-workspace', search: { chat: c.id } });
                                }}
                                aria-current={c.id === chatId ? 'page' : undefined}
                                className={cn(
                                    'flex min-h-9 w-full min-w-0 items-center gap-2 rounded-lg py-1.5 pr-10 pl-2.5 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5',
                                    c.id === chatId &&
                                        'bg-brand-50 font-medium text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300',
                                )}
                            >
                                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                                    {when(c.updated)}
                                </span>
                            </button>
                            <Button
                                variant="danger-ghost"
                                size="icon"
                                aria-label={`Delete chat: ${c.title}`}
                                onClick={() => remove(c)}
                                className="absolute top-0.5 right-0.5 size-8 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-lg:opacity-100"
                            >
                                <HugeiconsIcon icon={Delete02Icon} size={15} />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );

    return (
        <main id="main" className="flex min-h-0 flex-1 flex-col p-(--page-gutter)">
            <div data-enter-group className={WORKSPACE_GRID}>
                <aside
                    data-enter
                    aria-label="Chats"
                    className={cn(WORKSPACE_CARD, 'max-lg:hidden')}
                >
                    <div className={PANEL_HEADER}>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            Chats
                        </span>
                        <Button size="sm" variant="outline" onClick={startNew}>
                            <HugeiconsIcon icon={PlusSignIcon} />
                            New
                        </Button>
                    </div>
                    {history}
                </aside>
                <section
                    data-enter
                    aria-label="Chat"
                    className={cn(
                        WORKSPACE_CARD,
                        'relative max-lg:min-h-[32rem]',
                        dragging && 'ring-2 ring-brand-500',
                    )}
                    onDragOver={(event) => {
                        if (!event.dataTransfer.types.includes('Files')) return;
                        event.preventDefault();
                        setDragging(true);
                    }}
                    onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node))
                            setDragging(false);
                    }}
                    onDrop={(event) => {
                        event.preventDefault();
                        setDragging(false);
                        attach([...event.dataTransfer.files]);
                    }}
                >
                    <div className={PANEL_HEADER}>
                        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                            <span className="truncate">{chat?.title ?? 'New chat'}</span>
                            <AiBadge />
                        </span>
                        <div className="flex gap-2 lg:hidden">
                            <Button
                                size="sm"
                                variant="outline"
                                aria-expanded={showHistory}
                                onClick={() => setShowHistory((on) => !on)}
                            >
                                <HugeiconsIcon icon={BubbleChatIcon} />
                                Chats
                            </Button>
                            <Button size="sm" variant="outline" onClick={startNew}>
                                <HugeiconsIcon icon={PlusSignIcon} />
                                New
                            </Button>
                        </div>
                    </div>
                    {showHistory ? (
                        <div className="flex min-h-0 flex-1 flex-col lg:hidden">{history}</div>
                    ) : (
                        <div
                            // Reversed column: the view stays at the latest message as previews load
                            className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 py-4 sm:px-5"
                        >
                            {chatId && chats && !chat ? (
                                <Centered
                                    icon={AiChat02Icon}
                                    tone="brand"
                                    title="This chat isn’t here"
                                >
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                        It may have been deleted, or saved in another browser. Start
                                        a new chat below.
                                    </p>
                                </Centered>
                            ) : !messages.length ? (
                                <Centered
                                    icon={AiChat02Icon}
                                    tone="brand"
                                    art
                                    title="Attach an image or a PDF and say what to do"
                                >
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                        For example “rotate it 90 degrees”, “keep pages 2 to 4 then
                                        compress”, or “convert to JPG”. You check the action before
                                        it runs, and everything stays on this device.
                                    </p>
                                </Centered>
                            ) : (
                                <ol className="mx-auto grid w-full max-w-3xl gap-4">
                                    {messages.map((message) => (
                                        <li
                                            key={message.id}
                                            className={cn(
                                                'sec-swap grid gap-2',
                                                message.role === 'user' && 'justify-items-end',
                                            )}
                                        >
                                            {message.role === 'user' ? (
                                                <>
                                                    {message.text && (
                                                        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm whitespace-pre-wrap text-white dark:bg-brand-500">
                                                            {message.text}
                                                        </p>
                                                    )}
                                                    {message.files.length > 0 && (
                                                        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
                                                            {message.files.map((file, index) => (
                                                                <FileChip key={index} file={file} />
                                                            ))}
                                                        </div>
                                                    )}
                                                </>
                                            ) : message.kind === 'note' ? (
                                                <p
                                                    className={cn(
                                                        'text-sm text-slate-700 dark:text-slate-200',
                                                        message.error &&
                                                            'text-rose-700 dark:text-rose-300',
                                                    )}
                                                    role={message.error ? 'alert' : undefined}
                                                >
                                                    {message.text}
                                                </p>
                                            ) : message.kind === 'plan' ? (
                                                <>
                                                    <PlanCard
                                                        message={message}
                                                        busy={busy}
                                                        onChoose={(step, option) =>
                                                            patch(chat!.id, message.id, (m) =>
                                                                m.role === 'assistant' &&
                                                                m.kind === 'plan'
                                                                    ? {
                                                                          ...m,
                                                                          steps: m.steps.map(
                                                                              (s, i) =>
                                                                                  i === step
                                                                                      ? {
                                                                                            ...s,
                                                                                            chosen: option,
                                                                                        }
                                                                                      : s,
                                                                          ),
                                                                      }
                                                                    : m,
                                                            )
                                                        }
                                                        onRun={() => void run(chat!.id, message)}
                                                        onCancel={() =>
                                                            patch(
                                                                chat!.id,
                                                                message.id,
                                                                (m) =>
                                                                    ({
                                                                        ...m,
                                                                        state: 'cancelled',
                                                                    }) as Message,
                                                            )
                                                        }
                                                        onOpen={(option) => {
                                                            patch(
                                                                chat!.id,
                                                                message.id,
                                                                (m) =>
                                                                    ({
                                                                        ...m,
                                                                        state: 'opened',
                                                                    }) as Message,
                                                            );
                                                            void open(option, message.files);
                                                        }}
                                                    />
                                                    {running?.id === message.id && (
                                                        <div className={CARD_BOX} aria-busy="true">
                                                            <p
                                                                className="text-xs text-slate-600 dark:text-slate-400"
                                                                role="status"
                                                            >
                                                                {running.of > 1
                                                                    ? `Working on step ${running.step + 1} of ${running.of}`
                                                                    : 'Working on it'}
                                                            </p>
                                                            <span className="sk block h-4 w-1/2 rounded-full" />
                                                            <span className="sk block h-40 w-full max-w-sm rounded-lg" />
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <ResultCard message={message} />
                                            )}
                                        </li>
                                    ))}
                                    {thinking && (
                                        <li className={CARD_BOX} aria-busy="true">
                                            <span className="sk block h-4 w-40 rounded-full" />
                                            <span className="sk block h-3 w-64 max-w-full rounded-full" />
                                        </li>
                                    )}
                                </ol>
                            )}
                        </div>
                    )}
                    <form
                        className="shrink-0 px-3 pt-1 pb-2 sm:px-5"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void send();
                        }}
                    >
                        <div
                            className="mx-auto grid max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-soft transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-white/15 dark:bg-zinc-900"
                            onMouseDown={(event) => {
                                // The whole box is the text field: a click on its padding types there too
                                if (event.target === event.currentTarget) {
                                    event.preventDefault();
                                    field.current?.focus();
                                }
                            }}
                        >
                            {attached.length > 0 && (
                                <ul
                                    className="flex flex-wrap gap-2 px-3 pt-3"
                                    aria-label="Attached files"
                                >
                                    {attached.map((file, index) => (
                                        <li key={index}>
                                            <AttachmentTile
                                                file={file}
                                                onRemove={() =>
                                                    setAttached(
                                                        attached.filter((_, i) => i !== index),
                                                    )
                                                }
                                            />
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <label htmlFor="workspace-request" className="sr-only">
                                Say what to do
                            </label>
                            <textarea
                                ref={field}
                                id="workspace-request"
                                readOnly={voice.listening}
                                value={text}
                                rows={1}
                                maxLength={300}
                                placeholder={
                                    messages.length
                                        ? 'Say what to do next…'
                                        : 'Attach an image or PDF, then say what to do…'
                                }
                                onChange={(event) => setText(event.target.value)}
                                onPaste={(event) => {
                                    const files = [...event.clipboardData.files];
                                    if (!files.length) return;
                                    event.preventDefault();
                                    attach(files);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key !== 'Enter' || event.shiftKey) return;
                                    event.preventDefault();
                                    void send();
                                }}
                                className="field-sizing-content max-h-48 min-h-12 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-sm text-slate-900 outline-hidden placeholder:text-slate-400 dark:text-white"
                            />
                            <div className="flex items-center justify-between gap-2 px-2 pb-2">
                                <input
                                    ref={picker}
                                    type="file"
                                    accept={ACCEPT}
                                    multiple
                                    hidden
                                    onChange={(event) => {
                                        attach([...(event.target.files ?? [])]);
                                        event.target.value = '';
                                    }}
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8 rounded-full"
                                    aria-label="Attach an image or PDF"
                                    title="Attach an image or PDF"
                                    onClick={() => picker.current?.click()}
                                >
                                    <HugeiconsIcon icon={PlusSignIcon} size={18} />
                                </Button>
                                <div className="flex items-center gap-2">
                                    {ready && voice.meter()}
                                    {ready && voice.button}
                                    {ready ? (
                                        <Button
                                            type="submit"
                                            size="icon"
                                            variant="ghost"
                                            // Solid like the message bubbles; grey while there is nothing to send
                                            className="size-8 rounded-full bg-brand-600 text-white hover:bg-brand-700 hover:text-white disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100 disabled:hover:bg-slate-200 dark:bg-brand-500 dark:hover:bg-brand-400 dark:disabled:bg-white/10 dark:disabled:text-slate-400"
                                            aria-label="Send"
                                            title="Send (Enter)"
                                            disabled={busy || (!text.trim() && !attached.length)}
                                        >
                                            <HugeiconsIcon icon={ArrowUp02Icon} size={18} />
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="primary"
                                            className="rounded-full"
                                            onClick={downloadSearchModel}
                                            disabled={preparing || model.status === 'unsupported'}
                                        >
                                            <HugeiconsIcon icon={SparklesIcon} />
                                            {preparing
                                                ? 'Getting ready…'
                                                : `Turn on (${downloadMb} MB)`}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>
                        <p
                            className={cn(
                                'mx-auto mt-1.5 max-w-3xl text-center text-xs text-slate-500 dark:text-slate-400',
                                (voice.problem || problem) && 'text-rose-700 dark:text-rose-300',
                            )}
                            role="status"
                        >
                            {voice.status ||
                                problem ||
                                (model.status === 'unsupported'
                                    ? 'This browser can’t run the on-device search model. The tools still work from the menu.'
                                    : model.status === 'downloading'
                                      ? `Downloading the search model… ${Math.round(model.progress * 100)}%`
                                      : model.status === 'preparing'
                                        ? 'Reading the tool list…'
                                        : model.status === 'error'
                                          ? 'The download stopped. Try again.'
                                          : ready
                                            ? 'Runs on this device. You check each action before it runs.'
                                            : 'A small search model runs on this device to find the action. Your files and words stay here.')}
                        </p>
                    </form>
                    {voice.dialog}
                </section>
            </div>
        </main>
    );
}
