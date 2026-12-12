import {
    AiChat02Icon,
    ArrowRight01Icon,
    ArrowUp02Icon,
    BubbleChatIcon,
    Delete02Icon,
    PlusSignIcon,
    SparklesIcon,
    Search01Icon,
    MoreHorizontalIcon,
    Edit02Icon,
    PinIcon,
    Share08Icon,
    Cancel01Icon,
    ArrowExpand01Icon,
} from '@hugeicons/core-free-icons';
import { Input } from '@/components/ui/input';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TextBox } from '@/features/utilities/components/kit';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { EmbeddedTool } from '@/features/security/components/embedded';
import { ToolWorkspace } from '@/features/security/components/tool-workspace';
import { useMakeLink } from '@/features/share/use-make-link';
import { usePreference } from '@/features/utilities/preferences';
import { useCopy } from '@/hooks/use-copy';
import { clearHandedFiles, handedFiles } from '../handoff';

import { Button } from '@/components/ui/button';
import { AiBadge } from '@/features/ai/ai-badge';
import { rememberPick } from '@/features/ai/learnt-picks';
import { acceptsFile, secretKeysOf, type Action } from '@/features/ai/file-commands/actions';
import type { Args } from '@/features/ai/file-commands/settings';
import {
    labelOf,
    settingsText,
    takesRequests,
    type Option,
    type Step,
} from '@/features/ai/file-commands/plan';
import { decisionOf } from '@/features/ai/workspace/decision';
import { detect } from '@/features/ai/tool-commands/detect';
import { runToolAction } from '@/features/ai/tool-commands/plan';
import { isToolName, loadToolActions } from '@/features/ai/tool-commands/tool-actions';
import { checkRuntime, useModels } from '@/features/ai/models';
import {
    checkSearchModel,
    downloadSearchModel,
    searchDownloadMb,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { Centered } from '@/features/json/components/result/states';

import { Capabilities, ChatWelcome } from './chat-welcome';
import { NewRepliesPill, useNewReplies } from './new-replies';
import { prepareExamples } from '@/features/ai/request-examples';
import { routeMessage, type ToolRoute } from '@/features/ai/workspace/route';
import {
    isSecurityTask,
    TASKS,
    TOOLS,
    taskLink,
    type TaskId,
} from '@/features/json/tasks/registry';
import { stageFileImport } from '@/features/library/file-handoff';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { usePastedInput } from '@/features/library/paste-input';
import { PDF_MAX_BYTES } from '@/features/pdf/limits';
import { cn } from '@/lib/utils';

import {
    HIDDEN,
    chatTranscript,
    listChats,
    pruneChats,
    newChat,
    newId,
    removeChat,
    saveChat,
    withMessages,
    type Chat,
    type Message,
    type ReplyStats,
} from '../chats';
import { readSetting, useSetting } from '@/features/settings/app-settings';
import { runSteps } from '../run';
import {
    AttachmentTile,
    FileChip,
    isTextFile,
    MessageMeta,
    optionOf,
    PlanCard,
    ResultCard,
    ThinkingCard,
    WorkingCard,
    HowItDecided,
} from './message-cards';
import { measureReply } from '@/features/ai/semantic-search';
import { useVoiceInput } from '@/features/ai/voice-input';

export const WORKSPACE_CARD = 'flex min-h-0 flex-col overflow-hidden bg-surface';
export const WORKSPACE_GRID =
    'grid min-h-0 flex-1 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:[&>aside]:border-r lg:[&>aside]:border-line';
export const PANEL_HEADER =
    'flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 dark:border-white/10';

const ACCEPT =
    'image/*,.pdf,application/pdf,text/*,.json,.csv,.tsv,.md,.yaml,.yml,.toml,.env,.xml,.html,.sql,.js,.ts,.css,.graphql';
/** Longest text input, as the API takes it. */
const MAX_TEXT = 1_000_000;
/** A paste this long, on several lines, or reading as data becomes an input chip. */
const asChip = (text: string) =>
    text.includes('\n') ||
    text.length > 200 ||
    (text.length > 40 && !['text', 'url'].includes(detect(text.trim()) ?? 'text'));
const EXTENSION: Partial<Record<string, string>> = {
    json: 'json',
    csv: 'csv',
    xml: 'xml',
    html: 'html',
    yaml: 'yaml',
    toml: 'toml',
    env: 'env',
    markdown: 'md',
    sql: 'sql',
};
/** Pasted text as a file in the message box, named by what it reads as. */
function pastedFile(text: string) {
    const kind = detect(text.trim()) ?? 'text';
    const ext = EXTENSION[kind] ?? 'txt';
    const name = kind === 'text' || kind === 'code' ? 'text' : kind.toUpperCase();
    return new File([text], `Pasted ${name}.${ext}`, { type: 'text/plain' });
}
/** An image, a PDF, or text for the tool tasks. */
/** An option's password settings, by its action's name. */
const usable = (file: File) => takesRequests(file) || isTextFile(file);
const when = (time: number) =>
    new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** The files a new request works on: the last result's, else the last ones attached. */
function latestFiles(messages: Message[]) {
    for (const message of messages.toReversed()) {
        // A report (word count, metadata) can't be worked on: go back to the file before it
        const found =
            message.role === 'user' || message.kind === 'result'
                ? message.files.filter(usable)
                : [];
        if (found.length) return found;
    }
    return [];
}

/**
 * The AI workspace: attach an image or PDF, say what to do, check the proposed action and run
 * it here. The on-device search model picks the action, code reads the settings, the tools'
 * own engines do the work, and every chat is kept in this browser.
 */
export function WorkspacePage({ chatId, ask }: { chatId?: string; ask?: string }) {
    const navigate = useNavigate();
    const model = useSearchModel();
    const downloadMb = searchDownloadMb(useModels((m) => m.runtime));
    const [chats, setChats] = useState<Chat[]>();
    const [historyQuery, setHistoryQuery] = useState('');
    const [renaming, setRenaming] = useState<string>();
    const store = useRef<Chat[]>([]);
    // Ask AI on Home hands its words over; they wait in the composer to be sent
    const [text, setText] = useState(ask ?? '');
    // Files handed over from Home arrive attached
    const makeLink = useMakeLink();
    const { copy } = useCopy();
    const [attached, setAttached] = useState<File[]>(handedFiles);
    useEffect(clearHandedFiles, []);
    const [problem, setProblem] = useState('');
    const [thinking, setThinking] = useState(false);
    /** While a request's answer is added: how long it took to understand it. */
    const answerStats = useRef<ReplyStats>(undefined);
    const [running, setRunning] = useState<{ id: string; step: number; of: number }>();
    const [showHistory, setShowHistory] = useState(false);
    const [dragging, setDragging] = useState(false);
    const work = useRef<AbortController>(undefined);
    // Passwords, keys and checked passwords of this visit: shown, never saved (withoutSecrets)
    const secrets = useRef(new Set<string>());
    const [toolsLoaded, setToolsLoaded] = useState(false);
    const picker = useRef<HTMLInputElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    // Spoken words follow what was typed before listening, and grow as they are heard
    const typedBefore = useRef('');
    const [voiceOn] = useSetting('ai-voice');
    const [openWhere] = useSetting('ai-open-tool');
    // The tool open beside the chat (n remounts it for a new hand-off)
    const [docked, setDocked] = useState<{
        option: Option;
        plan: Extract<Message, { kind: 'plan' }>;
        n: number;
    } | null>(null);
    // The sidebar shows icons only while a tool is docked, then goes back to how it was
    const [railCollapsed, setRailCollapsed] = usePreference(
        'navigation.tools-sidebar-collapsed',
        false,
    );
    const railBefore = useRef<boolean | null>(null);
    useEffect(() => {
        if (docked && railBefore.current === null) {
            railBefore.current = railCollapsed;
            setRailCollapsed(true);
        } else if (!docked && railBefore.current !== null) {
            setRailCollapsed(railBefore.current);
            railBefore.current = null;
        }
    }, [docked, railCollapsed, setRailCollapsed]);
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
        void pruneChats(Number(readSetting('ai-keep-chats')))
            .then(listChats)
            .then((list) => {
                store.current = list;
                setChats(list);
            });
        return () => work.current?.abort();
    }, []);

    const chat = chats?.find((c) => c.id === chatId);
    const messages = chat?.messages ?? [];
    const scroller = useRef<HTMLDivElement>(null);
    const newReplies = useNewReplies(
        scroller,
        messages.filter((m) => m.role === 'assistant').length,
    );
    // A chat with tool tasks in it needs their list to show them
    const hasTools = messages.some(
        (m) =>
            m.role === 'assistant' &&
            ((m.kind === 'plan' &&
                m.steps.some((s) => s.options.some((o) => isToolName(o.name)))) ||
                (m.kind === 'result' && m.ran.some(isToolName))),
    );
    useEffect(() => {
        if (hasTools && !toolsLoaded) void loadToolActions().then(() => setToolsLoaded(true));
    }, [hasTools, toolsLoaded]);

    const ready = model.status === 'ready';
    const preparing = model.status === 'downloading' || model.status === 'preparing';
    const busy = thinking || Boolean(running);
    // The example requests sharpen what each request asks; embedded once, in the background
    useEffect(() => {
        if (ready) prepareExamples();
    }, [ready]);

    /** Keep the chat in memory and, unless told not to yet, save it. */
    function commit(next: Chat, save = true) {
        store.current = [next, ...store.current.filter((c) => c.id !== next.id)];
        setChats(store.current);
        // Chats stay in this browser's storage, so they're kept whole, secrets included
        if (save) void saveChat(next);
    }
    const get = (id: string) => store.current.find((c) => c.id === id);
    function append(id: string, ...added: Message[]) {
        const current = get(id);
        const stats = answerStats.current;
        if (current)
            commit(
                withMessages(
                    current,
                    stats
                        ? added.map((m) => (m.role === 'assistant' ? { stats, ...m } : m))
                        : added,
                ),
            );
    }
    /** Shown now, saved with the answer: its secrets are known only once it is planned. */
    function appendUnsaved(id: string, ...added: Message[]) {
        const current = get(id);
        if (current) commit(withMessages(current, added), false);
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
        const unusable = files.filter((file) => !usable(file));
        const texts = next.filter(isTextFile);
        const issue = unusable.length
            ? `${unusable[0].name} isn’t an image, a PDF or a text file.`
            : texts.length && texts.length < next.length
              ? 'Attach text on its own, apart from images and PDFs.'
              : texts.length > 2
                ? 'Attach one text, or two to compare.'
                : texts.some((file) => file.size > MAX_TEXT)
                  ? 'Attach text files of 1 MB or less.'
                  : next.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES
                    ? 'Attach files totaling 100 MB or less.'
                    : '';
        setProblem(issue);
        if (issue) return;
        setAttached(next.slice(0, 20));
    }

    async function send() {
        const words = text.trim();
        if (busy || (!words && !attached.length)) return;
        if (!ready) {
            setProblem('Turn on the search model first: it finds the action for your request.');
            return;
        }
        // Your own message, and what answers it, are shown where you're reading
        newReplies.jump();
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
                commit(fresh, false);
                return fresh.id;
            })();
        const earlier = latestFiles(messages);
        const files = attached.length ? attached : earlier;
        retire(id);
        appendUnsaved(id, { id: newId(), role: 'user', text: words, files: attached });
        setText('');
        setAttached([]);
        setProblem('');
        if (!chatId) void navigate({ to: '/ai-workspace', search: { chat: id }, replace: true });
        if (!request)
            return append(
                id,
                note(
                    `What should I do with ${files.length > 1 ? 'these files' : (files[0]?.name ?? 'this')}? For example: rotate 90 degrees, keep pages 2 to 4, or format this JSON.`,
                ),
            );
        setThinking(true);
        const measured = measureReply();
        try {
            const routed = await routeMessage(request, attached, earlier);
            answerStats.current = measured();
            if (routed.kind === 'files') return planFiles(id, routed.files, routed.steps);
            planTools(id, routed.request, routed.step, words || undefined);
        } catch (cause) {
            append(id, note((cause as Error).message, true));
        } finally {
            answerStats.current = undefined;
            setThinking(false);
        }
    }

    /** How it decided, for a reply from this step. */
    function decisionFor(step: Step, file?: File) {
        return decisionOf(step, {
            ms: answerStats.current?.ms,
            file,
            settings: step.options[0] ? settingsText(step.options[0]) : undefined,
        });
    }

    /** "Works on its own page", "not offered" and "can't tell" are notes, not plans. */
    function answerNote(step: Step, file?: File) {
        const decided = decisionFor(step, file);
        if (step.answer === 'page' && step.pages?.length)
            return {
                ...note('That works in its own tool, not here in the chat:'),
                decided,
                pages: step.pages.slice(0, 2),
            };
        if (step.answer === 'not-offered' && step.group !== 'vague')
            return {
                ...note(
                    `That’s outside what DevTools does: we don’t offer ${NOT_OFFERED[step.group ?? ''] ?? 'that'} yet.`,
                ),
                decided,
                browse: true,
            };
        if (step.answer === 'unknown' || step.answer === 'not-offered')
            return {
                ...note(
                    'I couldn’t find a tool for that. Say it another way, or browse the tools.',
                ),
                browse: true,
            };
        return null;
    }

    /** The passwords a plan holds stay in memory only. */
    function keepSecrets(options: { action: Action; settings: Args }[]) {
        for (const { action, settings } of options)
            for (const key of secretKeysOf(action))
                if (typeof settings[key] === 'string' && settings[key] !== HIDDEN)
                    secrets.current.add(settings[key] as string);
    }

    function planFiles(id: string, files: File[], steps: Step[]) {
        const answered = steps.length === 1 ? answerNote(steps[0], files[0]) : null;
        if (answered) return append(id, answered);
        keepSecrets(steps.flatMap((step) => step.options));
        if (!steps.length)
            return append(
                id,
                note(
                    `No action here works on ${files[0].name}. Attach an image, a PDF or a text file.`,
                ),
            );
        append(id, {
            id: newId(),
            role: 'assistant',
            kind: 'plan',
            files,
            decided: steps.length === 1 ? decisionFor(steps[0], files[0]) : undefined,
            state: 'proposed',
            steps: steps.map((step) => ({
                text: step.text,
                fits: step.fits,
                chosen: step.fits ? 0 : -1,
                choose: step.answer === 'choose',
                options: step.options.map(({ action, settings }) => ({
                    name: action.name,
                    settings,
                })),
            })),
        });
    }

    /** @param awaiting the words to run once a file comes, if no tool task fits */
    function planTools(id: string, request: ToolRoute, step: Step | null, awaiting?: string) {
        if (!step) return append(id, note('The search model isn’t ready. Try again in a moment.'));
        const answered = answerNote(step);
        if (answered)
            return append(id, { ...answered, awaiting: answered.pages ? undefined : awaiting });
        if (!request.inputs.length && !step.fits && step.answer !== 'choose')
            return append(id, {
                ...note(
                    'I didn’t find a tool for that. Attach an image, a PDF or a text file, or paste text, and say what to do with it.',
                ),
                awaiting,
            });
        // What the tasks would keep secret stays in memory only
        for (const { action, settings } of step.options) {
            if (action.tool?.secretInput)
                request.inputs.forEach((input) => secrets.current.add(input));
            for (const key of action.tool?.secretKeys ?? [])
                if (typeof settings[key] === 'string') secrets.current.add(settings[key] as string);
        }
        setToolsLoaded(true);
        append(id, {
            id: newId(),
            role: 'assistant',
            kind: 'plan',
            files: [],
            inputs: [...request.inputs],
            inputTyped: request.typed,
            guessed: request.guessed,
            decided: decisionFor(step),
            state: 'proposed',
            steps: [
                {
                    text: step.text,
                    fits: step.fits,
                    chosen: step.fits ? 0 : -1,
                    choose: step.answer === 'choose',
                    options: step.options.map(({ action, settings }) => ({
                        name: action.name,
                        settings,
                    })),
                },
            ],
        });
    }

    /** A pick other than the proposed first teaches the chat these words (request words only). */
    function learn(plan: Extract<Message, { kind: 'plan' }>) {
        for (const step of plan.steps)
            if (step.chosen > 0 || (step.chosen === 0 && !step.fits))
                rememberPick(step.text, optionOf(step, step.chosen)!.action, [
                    ...(plan.inputs ?? []),
                    ...secrets.current,
                ]);
    }

    async function run(id: string, plan: Extract<Message, { kind: 'plan' }>) {
        const steps = plan.steps.map((step) => optionOf(step, step.chosen)!);
        keepSecrets(steps);
        learn(plan);
        const controller = new AbortController();
        work.current = controller;
        setRunning({ id: plan.id, step: 0, of: steps.length });
        const took = measureReply();
        try {
            const [first] = steps;
            if (first?.action.tool) {
                for (const key of first.action.tool.secretKeys)
                    if (typeof first.settings[key] === 'string')
                        secrets.current.add(first.settings[key] as string);
                const output = await runToolAction(first.action, plan.inputs ?? [], first.settings);
                if (controller.signal.aborted) return;
                patch(id, plan.id, (m) => ({ ...m, state: 'ran' }) as Message);
                return append(id, {
                    id: newId(),
                    role: 'assistant',
                    kind: 'result',
                    ran: [first.action.name],
                    summary: output.summary,
                    files: output.files,
                    text: output.text,
                    language: output.language,
                    secret: output.secret,
                    view: output.view,
                    task: output.task,
                    data: output.data,
                    print: output.print,
                    stats: took(),
                });
            }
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
                scans: output.scans,
                stats: took(),
            });
        } catch (cause) {
            if (controller.signal.aborted) return;
            patch(id, plan.id, (m) => ({ ...m, state: 'failed' }) as Message);
            append(id, note((cause as Error).message, true));
        } finally {
            if (work.current === controller) setRunning(undefined);
        }
    }

    /**
     * Hands the input to the task's page, which shows its result: beside the chat on wide windows
     * (when Settings says so), else as the full page.
     */
    async function open(option: Option, plan: Extract<Message, { kind: 'plan' }>) {
        stage(option, plan);
        if (openWhere === 'beside' && window.matchMedia('(min-width: 1024px)').matches) {
            setDocked((d) => ({ option, plan, n: (d?.n ?? 0) + 1 }));
            return;
        }
        await navigate(taskLink(option.action.task));
    }

    /** Puts the input (and settings) where the task's page picks it up when it opens. */
    function stage(option: Option, plan: Extract<Message, { kind: 'plan' }>) {
        const { task } = option.action;
        if (option.action.tool) {
            // The input goes with it, and the settings for pages that start from them (design)
            const [content = '', contentB] = plan.inputs ?? [];
            if (isSecurityTask(task))
                usePastedInput.getState().open(task, content, option.settings);
            else loadIntoWorkspace({ task, content, contentB });
        } else {
            const file = plan.files.find((f) => acceptsFile(option.action, f)) ?? plan.files[0];
            stageFileImport(task, file, option.settings);
        }
    }

    /** A 7-day read-only link to the chat as text (no files, no secrets), copied. */
    async function shareChat(chat: Chat) {
        try {
            await loadToolActions(); // so each step is named as on screen
            const res = await makeLink({
                task: 'text-share',
                title: chat.title.slice(0, 80),
                content: chatTranscript(chat, (step) => {
                    const option = optionOf(step, step.chosen);
                    return option ? labelOf(option) : step.text;
                }),
                options: { shareFormat: 'markdown' },
                expiry: '7d',
            });
            copy(res.url, 'Link to the chat copied');
        } catch (error) {
            toast.error((error as Error).message || 'Couldn’t create the link');
        }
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

    function update(target: Chat, change: Partial<Chat>) {
        const next = { ...target, ...change };
        store.current = store.current.map((c) => (c.id === target.id ? next : c));
        setChats(store.current);
        void saveChat(next);
    }

    // History: Pinned, then by day, filtered by title and by what was said
    const query = historyQuery.trim().toLowerCase();
    const found = (chats ?? []).filter(
        (c) =>
            !query ||
            c.title.toLowerCase().includes(query) ||
            c.messages.some(
                (m) =>
                    (m.role === 'user' || m.kind === 'note') &&
                    m.text.toLowerCase().includes(query),
            ),
    );
    const day = 86_400_000;
    const today = new Date().setHours(0, 0, 0, 0);
    const groups = [
        { label: 'Pinned', chats: found.filter((c) => c.pinned) },
        { label: 'Today', chats: found.filter((c) => !c.pinned && c.updated >= today) },
        {
            label: 'Yesterday',
            chats: found.filter((c) => !c.pinned && c.updated < today && c.updated >= today - day),
        },
        {
            label: 'Previous 7 days',
            chats: found.filter(
                (c) => !c.pinned && c.updated < today - day && c.updated >= today - 7 * day,
            ),
        },
        { label: 'Older', chats: found.filter((c) => !c.pinned && c.updated < today - 7 * day) },
    ].filter((group) => group.chats.length);

    const history = (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="grid shrink-0 gap-2 p-2">
                <Button size="sm" variant="outline" onClick={startNew} className="justify-start">
                    <HugeiconsIcon icon={PlusSignIcon} />
                    New chat
                </Button>
                {!!chats?.length && (
                    <TextBox
                        label="Search chats"
                        icon={Search01Icon}
                        type="search"
                        value={historyQuery}
                        onChange={setHistoryQuery}
                        placeholder="Search chats"
                    />
                )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                {chats && !chats.length ? (
                    <p className="px-2 py-3 text-sm text-subtle">
                        Your chats appear here. They stay in this browser.
                    </p>
                ) : chats && !found.length ? (
                    <p className="px-2 py-3 text-sm text-subtle">
                        No chats mention “{historyQuery.trim()}”.
                    </p>
                ) : (
                    groups.map((group) => (
                        <section key={group.label} className="mt-2 first:mt-0">
                            <h3 className="px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-subtle uppercase">
                                {group.label}
                            </h3>
                            <ul className="sec-cascade space-y-0.5">
                                {group.chats.map((c) => (
                                    <li key={c.id} className="group relative">
                                        {renaming === c.id ? (
                                            <Input
                                                autoFocus
                                                aria-label="Chat name"
                                                defaultValue={c.title}
                                                className="h-9"
                                                onBlur={(event) => {
                                                    const title = event.currentTarget.value.trim();
                                                    if (title && title !== c.title)
                                                        update(c, { title });
                                                    setRenaming(undefined);
                                                }}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter')
                                                        event.currentTarget.blur();
                                                    if (event.key === 'Escape') {
                                                        event.currentTarget.value = c.title;
                                                        event.currentTarget.blur();
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowHistory(false);
                                                    void navigate({
                                                        to: '/ai-workspace',
                                                        search: { chat: c.id },
                                                    });
                                                }}
                                                aria-current={c.id === chatId ? 'page' : undefined}
                                                className="flex min-h-9 w-full min-w-0 items-center gap-2 rounded-lg py-1.5 pr-10 pl-2.5 text-left text-sm text-ink hover:bg-surface-2 aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand-ink"
                                            >
                                                <span className="min-w-0 flex-1 truncate">
                                                    {c.title}
                                                </span>
                                                <span className="shrink-0 text-xs text-subtle group-hover:hidden">
                                                    {when(c.updated)}
                                                </span>
                                            </button>
                                        )}
                                        {renaming !== c.id && (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label={`More for ${c.title}`}
                                                        className="absolute top-0.5 right-0.5 size-8 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 max-lg:opacity-100"
                                                    >
                                                        <HugeiconsIcon
                                                            icon={MoreHorizontalIcon}
                                                            size={16}
                                                        />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        onSelect={() => setRenaming(c.id)}
                                                    >
                                                        <HugeiconsIcon icon={Edit02Icon} />
                                                        Rename
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onSelect={() =>
                                                            update(c, { pinned: !c.pinned })
                                                        }
                                                    >
                                                        <HugeiconsIcon icon={PinIcon} />
                                                        {c.pinned ? 'Unpin' : 'Pin'}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onSelect={() => void shareChat(c)}
                                                    >
                                                        <HugeiconsIcon icon={Share08Icon} />
                                                        Share
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        className="text-danger"
                                                        onSelect={() => remove(c)}
                                                    >
                                                        <HugeiconsIcon icon={Delete02Icon} />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))
                )}
            </div>
        </div>
    );

    return (
        <main id="main" className="flex min-h-0 flex-1 flex-col">
            <div
                data-enter-group
                className={cn(
                    WORKSPACE_GRID,
                    docked && 'lg:grid-cols-[22.5rem_minmax(0,1fr)] lg:[&>section]:border-r',
                )}
            >
                <aside
                    data-enter
                    aria-label="Chats"
                    className={cn(WORKSPACE_CARD, 'max-lg:hidden', docked && 'lg:hidden')}
                >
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
                            ref={scroller}
                            onScroll={newReplies.onScroll}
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
                                <ChatWelcome
                                    onExample={(example) => {
                                        setText(example);
                                        field.current?.focus();
                                    }}
                                />
                            ) : (
                                <ol className="mx-auto grid w-full max-w-[720px] grid-cols-1 gap-4">
                                    {messages.map((message) => (
                                        <li
                                            key={message.id}
                                            className={cn(
                                                'group sec-swap grid min-w-0 grid-cols-1 gap-2',
                                                message.role === 'user' && 'justify-items-end',
                                            )}
                                        >
                                            {message.role === 'assistant' &&
                                                (message.kind === 'plan' ||
                                                    message.kind === 'note') &&
                                                message.decided && (
                                                    <HowItDecided decision={message.decided} />
                                                )}
                                            {message.role === 'user' ? (
                                                <>
                                                    {message.text && (
                                                        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm whitespace-pre-wrap text-white [overflow-wrap:anywhere] dark:bg-brand-500">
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
                                                <div className="grid gap-2">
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
                                                    {(message.pages?.length || message.browse) && (
                                                        <div className="flex flex-wrap gap-2">
                                                            {message.pages?.map((task) =>
                                                                isTaskId(task) ? (
                                                                    <Button
                                                                        key={task}
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            void navigate(
                                                                                taskLink(task),
                                                                            )
                                                                        }
                                                                    >
                                                                        Open {pageName(task)}
                                                                        <HugeiconsIcon
                                                                            icon={ArrowRight01Icon}
                                                                        />
                                                                    </Button>
                                                                ) : null,
                                                            )}
                                                            {message.browse && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() =>
                                                                        void navigate({ to: '/' })
                                                                    }
                                                                >
                                                                    Browse the tools
                                                                </Button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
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
                                                            // A proposal handed over is done here; a past one only reopens
                                                            if (message.state === 'proposed') {
                                                                learn(message);
                                                                patch(
                                                                    chat!.id,
                                                                    message.id,
                                                                    (m) =>
                                                                        ({
                                                                            ...m,
                                                                            state: 'opened',
                                                                        }) as Message,
                                                                );
                                                            }
                                                            void open(option, message);
                                                        }}
                                                        onSettings={(step, option, settings) =>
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
                                                                                            options:
                                                                                                s.options.map(
                                                                                                    (
                                                                                                        o,
                                                                                                        j,
                                                                                                    ) =>
                                                                                                        j ===
                                                                                                        option
                                                                                                            ? {
                                                                                                                  ...o,
                                                                                                                  settings,
                                                                                                              }
                                                                                                            : o,
                                                                                                ),
                                                                                        }
                                                                                      : s,
                                                                          ),
                                                                      }
                                                                    : m,
                                                            )
                                                        }
                                                        onInput={(index, value) =>
                                                            patch(chat!.id, message.id, (m) =>
                                                                m.role === 'assistant' &&
                                                                m.kind === 'plan'
                                                                    ? {
                                                                          ...m,
                                                                          // The address a web lookup asked for may be the first input
                                                                          inputs: Object.assign(
                                                                              [...(m.inputs ?? [])],
                                                                              { [index]: value },
                                                                          ),
                                                                      }
                                                                    : m,
                                                            )
                                                        }
                                                    />
                                                    {running?.id === message.id && (
                                                        <WorkingCard
                                                            step={running.step}
                                                            of={running.of}
                                                            label={labelOf(
                                                                optionOf(
                                                                    message.steps[running.step],
                                                                    message.steps[running.step]
                                                                        .chosen,
                                                                )!,
                                                            )}
                                                        />
                                                    )}
                                                </>
                                            ) : (
                                                <ResultCard
                                                    message={message}
                                                    from={planBefore(messages, message)}
                                                    onOpen={(option) => {
                                                        const plan = planBefore(messages, message);
                                                        if (plan) void open(option, plan);
                                                    }}
                                                />
                                            )}
                                            <MessageMeta
                                                at={message.at}
                                                stats={message.stats}
                                                copy={
                                                    message.role === 'user' ||
                                                    message.kind === 'note'
                                                        ? message.text
                                                        : undefined
                                                }
                                            />
                                        </li>
                                    ))}
                                    {thinking && (
                                        <ThinkingCard
                                            request={
                                                messages.findLast((m) => m.role === 'user')?.text ??
                                                ''
                                            }
                                        />
                                    )}
                                </ol>
                            )}
                        </div>
                    )}
                    {!showHistory && <NewRepliesPill {...newReplies} />}
                    <form
                        className="shrink-0 px-3 pt-1 pb-2 sm:px-5"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void send();
                        }}
                    >
                        <div
                            className="mx-auto grid max-w-[720px] rounded-2xl border border-slate-200 bg-white shadow-soft transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-white/15 dark:bg-zinc-900"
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
                                maxLength={4000}
                                placeholder={
                                    messages.length
                                        ? 'Say what to do next…'
                                        : 'Say what to do, and attach or paste what to work on…'
                                }
                                onChange={(event) => setText(event.target.value)}
                                onPaste={(event) => {
                                    const files = [...event.clipboardData.files];
                                    const pasted = event.clipboardData.getData('text/plain');
                                    // Long or data-like text becomes an input chip: the words stay the request
                                    if (!files.length && pasted && asChip(pasted))
                                        files.push(pastedFile(pasted));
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
                                    aria-label="Attach an image, a PDF or a text file"
                                    title="Attach an image, a PDF or a text file"
                                    onClick={() => picker.current?.click()}
                                >
                                    <HugeiconsIcon icon={PlusSignIcon} size={18} />
                                </Button>
                                <div className="flex items-center gap-2">
                                    {ready && voiceOn && voice.meter()}
                                    {ready && voiceOn && voice.button}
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
                                'mx-auto mt-1.5 max-w-[720px] text-center text-xs text-slate-500 dark:text-slate-400',
                                (voice.problem || problem) && 'text-rose-700 dark:text-rose-300',
                            )}
                            role="status"
                        >
                            {voice.status ||
                                problem ||
                                (model.status === 'unsupported' ? (
                                    'This browser can’t run the on-device search model. The tools still work from the menu.'
                                ) : model.status === 'downloading' ? (
                                    `Downloading the search model… ${Math.round(model.progress * 100)}%`
                                ) : model.status === 'preparing' ? (
                                    'Reading the tool list…'
                                ) : model.status === 'error' ? (
                                    'The download stopped. Try again.'
                                ) : ready ? (
                                    <>
                                        Runs on this device, except web lookups. You check each
                                        action and its settings before it runs.{' '}
                                        <Capabilities link />
                                    </>
                                ) : (
                                    'A small search model runs on this device to find the action. Your files and words stay here.'
                                ))}
                        </p>
                    </form>
                    {voice.dialog}
                </section>
                {docked && (
                    <DockedTool
                        key={docked.n}
                        task={docked.option.action.task}
                        onFullPage={() => {
                            stage(docked.option, docked.plan);
                            setDocked(null);
                            void navigate(taskLink(docked.option.action.task));
                        }}
                        onClose={() => setDocked(null)}
                    />
                )}
            </div>
        </main>
    );
}

/** A tool's page docked beside the chat: its name, Full page and Close, then the page itself. */
function DockedTool({
    task,
    onFullPage,
    onClose,
}: {
    task: TaskId;
    onFullPage: () => void;
    onClose: () => void;
}) {
    const def = TASKS[task];
    const tool = TOOLS[def.tool];
    return (
        <section
            aria-label={`${tool.name} beside the chat`}
            className={cn(WORKSPACE_CARD, 'sec-swap max-lg:hidden')}
        >
            <div className={cn(PANEL_HEADER, 'bg-surface-2')}>
                <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink">
                    <HugeiconsIcon icon={tool.icon} size={16} className="shrink-0 text-brand" />
                    <span className="truncate">{tool.name}</span>
                    <span className="truncate text-subtle max-xl:hidden">
                        · opened from the chat
                    </span>
                </span>
                <span className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={onFullPage}>
                        <HugeiconsIcon icon={ArrowExpand01Icon} size={14} />
                        Full page
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Close ${tool.name}`}
                        title="Close: back to the chat alone"
                        onClick={onClose}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={16} />
                    </Button>
                </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
                <EmbeddedTool value>
                    <ToolWorkspace task={task} />
                </EmbeddedTool>
            </div>
        </section>
    );
}

/** What "not offered" names, by the kind of request (the examples' groups). */
const NOT_OFFERED: Record<string, string> = {
    translate: 'translation',
    write: 'writing or rewriting text',
    'code-ai': 'explaining or writing code',
    knowledge: 'answers to general questions',
    chat: 'chatting',
    'real-world': 'bookings, shopping or the weather',
    'other-services': 'acting on other apps and accounts',
    'media-ai': 'generating or recognizing photos, video and voices',
    computer: 'acting on your computer',
};

const isTaskId = (id: string): id is TaskId => id in TASKS;
/** "Trim Video (Media tools)". */
const pageName = (task: TaskId) => `${TASKS[task].label} (${TOOLS[TASKS[task].tool].name})`;

/** The plan a result ran from: the last one before it that ran. */
const planBefore = (messages: Message[], result: Message) =>
    messages
        .slice(0, messages.indexOf(result))
        .findLast(
            (m): m is Extract<Message, { kind: 'plan' }> =>
                m.role === 'assistant' && m.kind === 'plan' && m.state === 'ran',
        );
