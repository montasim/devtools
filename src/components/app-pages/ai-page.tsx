import {
    Add01Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    LinkSquare02Icon,
    MoreHorizontalIcon,
    Download04Icon,
    PinIcon,
    Tick02Icon,
    Share08Icon,
    HistoryIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, useEffect, useMemo, useState } from 'react';

import { PAGE_TYPES } from '@/components/page-types/registry';
import { ChatLinkContext } from '@/hooks/use-chat-link';
import { ToolIdentityContext } from '@/hooks/use-tool-identity';
import { useStoredList } from '@/hooks/use-stored-list';
import { useStillPreview } from '@/hooks/use-still-preview';
import { SidebarLeft01Icon } from '@/lib/arrow-icons';
import { keepChatFiles } from '@/lib/chat-files';
import { chatBusy, keepChatResult, type ChatResult } from '@/lib/chat-media';
import { findTool } from '@/lib/catalog';
import { sentMessages, splitRequest } from '@/lib/chat-request';
import { fillTool } from '@/lib/fill-tool';
import { toolDefinition } from '@/tools';
import { useLearntChoices } from '@/stores/learnt-choices';
import { downloadBlob } from '@/lib/download';
import { sampleCutoutsZip } from '@/lib/sample-cutouts';
import { useChatDraft } from '@/stores/chat-draft';
import { useChosenFiles } from '@/stores/chosen-files';
import { useSearchMeaning } from '@/stores/search-meaning';
import { useChatsStore } from '@/stores/chats';
import { modelReads, useOnlineAi, useOnlineOn } from '@/stores/online-ai';
import { useSetting } from '@/stores/settings';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    ChatBubble,
    ChatCard,
    ChatComposer,
    ChatHeader,
    ChatHistory,
    ChatHistoryActions,
    ChatHistoryItem,
    ChatHistoryLabel,
    ChatHistoryNote,
    ChatHistorySearch,
    ChatLayout,
    ChatNoteLink,
    ChatSkeleton,
    ChatStarter,
    ChatText,
    ChatThumb,
    ChatTime,
    ChatTitle,
    type ChatAttachment,
} from '@/components/ui/chat';
import { LiveWork } from '@/components/ui/work-card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AiDecision, type DecisionTrace } from '@/components/app-pages/ai-decision';
import { ChatAbilities } from '@/components/app-pages/chat-abilities';
import {
    attachedFiles,
    ChatThread,
    decideInChat,
    decidedTool,
    handToTool,
} from '@/components/app-pages/chat-thread';
import { ToolShareDialog } from '@/components/shell/tool-share-dialog';
import type { WorkPlan } from '@/hooks/use-work-progress';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { t } from '@/lib/language';

const HISTORY: [string, string[]][] = [
    ['Today', ['Remove the background from 3 photos', 'Merge the contract PDFs']],
    ['Yesterday', ['Why is this JSON invalid?', 'Make an invoice for Acme']],
    [
        'Previous 7 days',
        [
            'Blur faces in team photo',
            'Convert CSV to SQL inserts',
            'Translate the README',
            'Weekly report cleanup',
        ],
    ],
];

const CURRENT = 'Remove the background from 3 photos';
const OPEN_KEY = 'AI workspace: Open a tool from the chat';
const FRESH: [string, string[]][] = [['Today', []]];
const NO_PINS: string[] = [];
const PINNED_DEFAULT = ['Weekly report cleanup'];
const BESIDE = findTool('remove-background');
const ALL_CHATS = HISTORY.flatMap(([, chats]) => chats);
const STARTERS: Record<string, { hint: string; starters: string[] }> = {
    Image: {
        hint: 'Say what to do, and attach or paste the image (up to 30 MB)…',
        starters: [
            'Remove the background and make it square',
            'Blur every face in this photo',
            'Turn this into a 512 px icon set',
            'Make this picture smaller for email',
            'Read the text in this image',
        ],
    },
    PDF: {
        hint: 'Say what to do, and attach the PDF (up to 100 MB)…',
        starters: [
            'Merge these PDFs',
            'Compress this PDF for email',
            'Pull out the text',
            'Turn these pages into images',
            'Remove the hidden details before sharing',
        ],
    },
    Text: {
        hint: 'Say what to do, and paste the text (up to 5 MB)…',
        starters: [
            'Fix the grammar',
            'Turn this list into a table',
            'Count the words',
            'Translate this into Spanish',
            'Sort these lines and remove duplicates',
        ],
    },
    'Nothing to attach': {
        hint: 'Say what you need…',
        starters: [
            'Make a strong password',
            'Convert 5 km to miles',
            'Make a QR code for a link',
            'Make a new UUID',
            'What time is it in Tokyo?',
        ],
    },
};

const BACKGROUND_TRACE: DecisionTrace = {
    request: 'Remove the background from these 3 photos and make them square',
    time: '0.4 s',
    attached:
        '3 photos · JPG · 9.4 MB, so only the 54 actions that take an image are in the running.',
    scores: [
        { name: 'Remove background', score: 0.86, example: 'cut the person out of this photo' },
        { name: 'Portrait background blur', score: 0.62 },
        { name: 'Image cropper', score: 0.58 },
        { name: 'Background generator', score: 0.33 },
    ],
    past: 'No past choices for a request like this.',
    decided: {
        title: 'Decided: Remove background, then Crop',
        why: 'Remove background scores 0.86, above the 0.60 a proposal needs, and leads the next by 0.24. “Make them square” adds a crop after it.',
    },
    settings: [{ words: '“square”', value: 'Crop · 1:1' }],
};

const BORDER_TRACE: DecisionTrace = {
    request: 'Now add a white border of 20 px',
    time: '0.3 s',
    attached: 'The 3 images from the last answer, so the border goes on the cut-outs.',
    scores: [
        { name: 'Add border', score: 0.88, example: 'put a frame around the picture' },
        { name: 'Image padding', score: 0.66 },
        { name: 'Rounded corners', score: 0.41 },
    ],
    past: 'You picked Add border for “frame it” last week, so it stays first.',
    decided: {
        title: 'Decided: Add border',
        why: 'It scores 0.88, above the 0.60 a proposal needs, and leads the next by 0.22, so it runs instead of asking.',
    },
    settings: [
        { words: '“white”', value: 'Color · #FFFFFF' },
        { words: '“20 px”', value: 'Width · 20 px' },
    ],
};

const ADD_BORDER: WorkPlan = {
    title: 'Add border',
    at: 0.1,
    steps: [
        { label: 'Load the image', seconds: 0.6, total: 3.2, unit: 'MB' },
        { label: 'Add a 20 px white border', seconds: 1.4 },
    ],
};

export default function AiPage({ state }: { state: string }) {
    const demo = useStillPreview();
    const started = useChatsStore((store) => store.started);
    const threads = useChatsStore((store) => store.threads);
    const addMessage = useChatsStore((store) => store.add);
    const removeChat = useChatsStore((store) => store.remove);
    const [current, setCurrent] = useState<string | null>(
        state === 'empty' || !demo ? null : CURRENT,
    );
    const renamed = useChatsStore((store) => store.renamed);
    const deleted = useChatsStore((store) => store.hidden);
    const recall = useMemo(() => sentMessages(threads, deleted), [threads, deleted]);
    const [sharing, setSharing] = useState(false);
    const renameChat = useChatsStore((store) => store.rename);
    const hideChat = useChatsStore((store) => store.hide);
    const [toolOpen, setBeside] = useState<boolean | null>(null);
    const [besideId, setBesideId] = useState<string | null>(null);
    const [besideFor, setBesideFor] = useState<string>();
    const fullPage = useSetting<string>(OPEN_KEY, 'Beside the chat') === 'Full page';
    const navigate = useNavigate();
    const [sent, setSent] = useState(false);
    const [waiting, setWaiting] = useState(false);
    const [asking, setAsking] = useState(false);
    const here = useSearchMeaning((store) => modelReads(store.status, ''));
    const online = useOnlineOn() && !here;
    const checkOnline = useOnlineAi((state) => state.check);
    useEffect(() => void checkOnline(), [checkOnline]);
    const [draft] = useState(() => useChatDraft.getState().take());
    const [dropped] = useState(() => keepChatFiles(useChosenFiles.getState().take('ai') ?? []));
    const checkMeaning = useSearchMeaning((store) => store.check);
    useEffect(() => checkMeaning(), [checkMeaning]);
    const [docked, setDocked] = useState(true);
    const [chats, setChats] = useState(true);
    const [search, setSearch] = useState('');
    const [abilities, setAbilities] = useState(false);
    const [cardCopied, setCardCopied] = useState(false);
    const [attachKind, setAttachKind] = useState('Image');
    const starting = STARTERS[attachKind] ?? STARTERS.Image;
    const pins = useStoredList('pinned-chats', demo ? PINNED_DEFAULT : NO_PINS);
    const empty = current === null;
    const name = (chat: string) => renamed[chat] ?? chat;
    const query = search.trim().toLowerCase();
    const kept = (chat: string) =>
        !deleted.includes(chat) && (!query || name(chat).toLowerCase().includes(query));
    const history: [string, string[]][] = (demo ? HISTORY : FRESH).map(([day, list], at) => [
        day,
        at === 0 ? [...started, ...list] : list,
    ]);
    const allChats = [...started, ...(demo ? ALL_CHATS : [])];
    const pinned = pins.ids.filter((chat) => allChats.includes(chat) && kept(chat));
    const open = (chat: string | null) => {
        setCurrent(chat);
        setBeside(null);
        setBesideId(null);
        setBesideFor(undefined);
        setDocked(true);
    };
    const menuFor = (chat: string) => [
        { label: pins.has(chat) ? 'Unpin' : 'Pin', onSelect: () => pins.toggle(chat) },
        {
            label: 'Rename',
            onSelect: () => {
                const title = window.prompt('Rename the chat', name(chat))?.trim();
                if (title) renameChat(chat, title);
            },
        },
        {
            label: 'Delete',
            danger: true,
            onSelect: () => {
                if (started.includes(chat)) removeChat(chat);
                else hideChat(chat);
                if (pins.has(chat)) pins.toggle(chat);
                if (chat === current) open(null);
            },
        },
    ];
    const send = async (text: string, files: ChatAttachment[], chosen?: string) => {
        const message = await decideInChat(
            text,
            files,
            chosen,
            current ? (threads[current] ?? []) : [],
            toolOpen === false ? undefined : besideFor,
        );
        const decision = decidedTool(message);
        if (chosen) {
            const { ask, text: input } = splitRequest(text);
            useLearntChoices
                .getState()
                .learn(input || toolDefinition(chosen)?.input !== 'text' ? ask : '', chosen);
        }
        const title = (
            text ||
            (chosen ? `@${findTool(chosen)?.tool.name ?? chosen}` : '') ||
            files[0]?.label ||
            'New chat'
        ).slice(0, 60);
        const timed = `${title} · ${message.time}`;
        const chat =
            current ??
            [title, timed].find((name) => !allChats.includes(name)) ??
            `${timed} · ${allChats.filter((name) => name.startsWith(timed)).length + 1}`;
        addMessage(chat, message, current === null);
        if (current === null) open(chat);
        if (decision.id && !fullPage) {
            fillTool(decision.id, decision.request.text, decision.values);
            await handToTool(decision.id, attachedFiles(message));
            setBesideId(decision.id);
            setBesideFor(message.id);
            setBeside(null);
        }
    };
    const row = (chat: string) => (
        <ChatHistoryItem
            key={chat}
            current={chat === current}
            pinned={pins.has(chat)}
            onSelect={() => open(chat)}
            onPin={() => pins.toggle(chat)}
            menu={menuFor(chat)}
        >
            {name(chat)}
        </ChatHistoryItem>
    );
    const shownTool = besideId ? findTool(besideId) : current === CURRENT ? BESIDE : undefined;
    const PageType = shownTool ? PAGE_TYPES[shownTool.section.pageType] : undefined;
    const openBeside = (toolId: string, messageId?: string) => {
        setBesideId(toolId);
        setBesideFor(messageId);
        setBeside(true);
        setDocked(true);
    };
    const openDemoTool = (show: boolean) =>
        fullPage && show && BESIDE
            ? void navigate({ to: '/tools/$toolId', params: { toolId: BESIDE.tool.id } })
            : setBeside(show);
    const link = besideId
        ? {
              changes: 0,
              onBack: () => setBeside(false),
              onSend: () => setBeside(false),
              onResult: (result: ChatResult) => {
                  if (besideFor) keepChatResult(besideFor, result, 'panel');
              },
          }
        : {
              changes: 2,
              bar: docked ? undefined : 'Ask AI to change these images…',
              file: { name: '3 photos', detail: '3 cut-outs · 1:1' },
              onBack: () => {
                  if (docked) setBeside(false);
                  setDocked(true);
              },
              onSend: () => {
                  setSent(true);
                  setBeside(false);
              },
          };
    return (
        <AppShell
            toolName="AI workspace"
            page="AI workspace"
            rail={(toolOpen ?? true) && current === CURRENT}
        >
            {(size) => {
                const phone = size === 'phone';
                const desktop = size === 'desktop';
                const beside = toolOpen ?? (desktop && !fullPage);
                const showBeside = beside && PageType && shownTool;
                const tool =
                    showBeside && shownTool && PageType ? (
                        <ChatLayout kind="main">
                            <ToolIdentityContext.Provider
                                value={{
                                    id: shownTool.tool.id,
                                    pageType: shownTool.section.pageType,
                                }}
                            >
                                <ChatLinkContext.Provider
                                    value={
                                        desktop
                                            ? {
                                                  ...link,
                                                  closable: true,
                                              }
                                            : link
                                    }
                                >
                                    <PageType
                                        key={shownTool.tool.id}
                                        title={shownTool.tool.name}
                                        tasks={shownTool.section.tools
                                            .slice(0, 8)
                                            .map((item) => ({ label: item.name }))}
                                        state="ready"
                                    />
                                </ChatLinkContext.Provider>
                            </ToolIdentityContext.Provider>
                        </ChatLayout>
                    ) : null;
                if (tool && !desktop) return <ChatLayout kind="page">{tool}</ChatLayout>;
                const transcript =
                    state === 'load' ? (
                        <ChatLayout kind="loading">
                            <ChatSkeleton width="40%" height={30} />
                            <ChatSkeleton width="70%" height={60} />
                            <ChatSkeleton width="35%" height={30} />
                        </ChatLayout>
                    ) : empty ? (
                        <ChatLayout kind="empty">
                            <ChatText kind="hero">{t('What should we work on?')}</ChatText>
                            <ToggleGroup
                                type="single"
                                value={attachKind}
                                onValueChange={setAttachKind}
                                aria-label={t('What to attach')}
                            >
                                {['Image', 'PDF', 'Text', 'Nothing to attach'].map((kind) => (
                                    <ToggleGroupItem key={kind} value={kind}>
                                        {kind}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                            <ChatLayout key={attachKind} kind="starters">
                                {starting.starters.map((starter) => (
                                    <ChatStarter key={starter} onClick={() => send(starter, [])}>
                                        {starter}
                                    </ChatStarter>
                                ))}
                            </ChatLayout>
                        </ChatLayout>
                    ) : current !== CURRENT ? (
                        <ChatLayout kind={tool ? 'messages-phone' : 'messages'}>
                            {started.includes(current) ? null : (
                                <>
                                    <ChatBubble text={name(current)} />
                                    <ChatCard>
                                        <ChatText kind="muted">
                                            {t(
                                                'This chat is kept in this browser. Ask a follow-up below to pick it up again.',
                                            )}
                                        </ChatText>
                                    </ChatCard>
                                </>
                            )}
                            <ChatThread
                                messages={threads[current] ?? []}
                                beside={showBeside ? shownTool.tool.id : undefined}
                                onOpen={openBeside}
                            />
                        </ChatLayout>
                    ) : (
                        <ChatLayout kind={tool ? 'messages-phone' : 'messages'}>
                            <ChatBubble text={BACKGROUND_TRACE.request} time="10:42" />
                            <AiDecision trace={BACKGROUND_TRACE} hidden={phone}>
                                {desktop ? (
                                    <ChatCard>
                                        <ChatLayout>
                                            <ChatText kind="brand">
                                                <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                                            </ChatText>
                                            <ChatText kind="strong">
                                                {t('Background removed · 3 photos')}
                                            </ChatText>
                                            <ChatText kind="spacer" />
                                            {!tool && BESIDE ? (
                                                <Button
                                                    size="sm"
                                                    onClick={() => openDemoTool(true)}
                                                >
                                                    <HugeiconsIcon icon={LinkSquare02Icon} />
                                                    {t('Open tool')}
                                                </Button>
                                            ) : null}
                                        </ChatLayout>
                                    </ChatCard>
                                ) : (
                                    <ChatCard>
                                        <ChatLayout>
                                            <ChatText kind="brand">
                                                <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                                            </ChatText>
                                            <ChatText kind="strong">
                                                {t('Done: 3 images, background removed, 1:1')}
                                            </ChatText>
                                            <ChatText kind="spacer" />
                                            <ChatText kind="muted-xs">4.2 s</ChatText>
                                        </ChatLayout>
                                        <ChatLayout kind="thumbs">
                                            {[1, 2, 3].map((n) => (
                                                <ChatThumb
                                                    key={n}
                                                    label={t('Image {{a}}', { a: n })}
                                                />
                                            ))}
                                        </ChatLayout>
                                        <ChatLayout kind="actions">
                                            {BESIDE ? (
                                                <Button
                                                    size="sm"
                                                    aria-pressed={Boolean(tool)}
                                                    onClick={() => openDemoTool(!beside)}
                                                >
                                                    <HugeiconsIcon icon={LinkSquare02Icon} />
                                                    {t('Open in')} {t(BESIDE.tool.name)}
                                                </Button>
                                            ) : null}
                                            <Button
                                                size="sm"
                                                aria-label={cardCopied ? t('Copied') : t('Copy')}
                                                onClick={() =>
                                                    void navigator.clipboard
                                                        .writeText(
                                                            'Done: 3 images, background removed, 1:1',
                                                        )
                                                        .then(() => {
                                                            setCardCopied(true);
                                                            setTimeout(
                                                                () => setCardCopied(false),
                                                                1600,
                                                            );
                                                        })
                                                }
                                            >
                                                <HugeiconsIcon
                                                    icon={cardCopied ? Tick02Icon : Copy01Icon}
                                                />
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="primary"
                                                onClick={() =>
                                                    void sampleCutoutsZip().then((zip) =>
                                                        downloadBlob('cut-outs.zip', zip),
                                                    )
                                                }
                                            >
                                                <HugeiconsIcon icon={Download04Icon} />
                                                {t('Download ZIP')}
                                            </Button>
                                        </ChatLayout>
                                    </ChatCard>
                                )}
                            </AiDecision>
                            <ChatTime>10:42</ChatTime>
                            {sent && BESIDE ? (
                                <ChatCard>
                                    <ChatLayout>
                                        <ChatText kind="brand">
                                            <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                                        </ChatText>
                                        <ChatText kind="strong">
                                            {t('Back from')} {t(BESIDE.tool.name)}
                                            {t(': your edits are in this chat')}
                                        </ChatText>
                                    </ChatLayout>
                                </ChatCard>
                            ) : null}
                            <ChatBubble text={BORDER_TRACE.request} time="10:44" />
                            <AiDecision trace={BORDER_TRACE} live hidden={phone}>
                                <ChatCard>
                                    {phone ? null : (
                                        <ChatText kind="muted">
                                            {t('Add border · white, 20 px')}
                                        </ChatText>
                                    )}
                                    <LiveWork plan={ADD_BORDER} />
                                </ChatCard>
                            </AiDecision>
                            <ChatTime>10:44</ChatTime>
                            <ChatThread
                                messages={threads[current] ?? []}
                                beside={showBeside ? shownTool.tool.id : undefined}
                                onOpen={openBeside}
                            />
                        </ChatLayout>
                    );
                const chat = (
                    <ChatLayout kind={tool ? 'side-chat' : 'main'}>
                        <ChatHeader>
                            {desktop && chats ? null : (
                                <Button
                                    variant="ghost"
                                    aria-label={desktop ? t('Show the chat list') : t('Chats')}
                                    onClick={desktop ? () => setChats(true) : undefined}
                                >
                                    <HugeiconsIcon icon={HistoryIcon} />
                                </Button>
                            )}
                            <ChatTitle overflow="ellipsis">
                                {current ? name(current) : t('New chat')}
                            </ChatTitle>
                            <ChatText kind="spacer" />
                            {phone || tool ? null : (
                                <Button
                                    variant="ghost"
                                    aria-label={t('Share')}
                                    onClick={() => setSharing(true)}
                                >
                                    <HugeiconsIcon icon={Share08Icon} />
                                </Button>
                            )}
                            {current && !(desktop && chats) ? (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            aria-label={t('More for this chat')}
                                        >
                                            <HugeiconsIcon icon={MoreHorizontalIcon} />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {menuFor(current).map((item) => (
                                            <DropdownMenuItem
                                                key={item.label}
                                                variant={item.danger ? 'destructive' : undefined}
                                                onSelect={item.onSelect}
                                            >
                                                {t(item.label)}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            ) : null}
                            {phone ? (
                                <Button
                                    variant="ghost"
                                    aria-label={t('New chat')}
                                    onClick={() => open(null)}
                                >
                                    <HugeiconsIcon icon={Add01Icon} />
                                </Button>
                            ) : null}
                        </ChatHeader>
                        {transcript}
                        <ChatComposer
                            width={phone || tool ? 'phone' : 'centered'}
                            placeholder={empty ? t(starting.hint) : t('Say what to do next…')}
                            acceptDrops
                            key={current ?? 'new'}
                            mentions
                            recall={recall}
                            onSend={(text, files, chosen) => {
                                const last = current ? threads[current]?.at(-1)?.id : undefined;
                                if (asking) return false;
                                if (!files.length && chatBusy(last)) {
                                    setWaiting(true);
                                    return false;
                                }
                                setWaiting(false);
                                setAsking(online);
                                void send(text, files, chosen).finally(() => setAsking(false));
                                return true;
                            }}
                            draft={current ? '' : draft}
                            files={
                                current === CURRENT
                                    ? [{ id: 'photos', label: '3 photos', image: true }]
                                    : current
                                      ? []
                                      : dropped
                            }
                            note={
                                asking ? (
                                    'Finding the right tool…'
                                ) : waiting ? (
                                    'The last picture is still being made. Send this when it’s ready.'
                                ) : (
                                    <>
                                        {online
                                            ? t(
                                                  'Online AI reads your request, never your files or pasted text ·',
                                              )
                                            : t('Runs on this device, except web lookups ·')}{' '}
                                        <ChatNoteLink onClick={() => setAbilities(true)}>
                                            {t('What the chat can do')}
                                        </ChatNoteLink>
                                    </>
                                )
                            }
                        />
                    </ChatLayout>
                );
                return (
                    <ChatLayout kind="page">
                        <ChatLayout kind="split">
                            {desktop && chats ? (
                                <ChatHistory>
                                    <ChatHistoryActions>
                                        <Button variant="primary" onClick={() => open(null)}>
                                            <HugeiconsIcon icon={Add01Icon} />
                                            {t('New chat')}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label={t('Hide the chat list')}
                                            onClick={() => setChats(false)}
                                        >
                                            <HugeiconsIcon icon={SidebarLeft01Icon} />
                                        </Button>
                                    </ChatHistoryActions>
                                    <ChatHistorySearch
                                        value={search}
                                        onValueChange={setSearch}
                                        onClose={() => setSearch('')}
                                    />
                                    {query &&
                                    allChats.length > 0 &&
                                    !allChats.some((chat) => kept(chat)) ? (
                                        <ChatHistoryNote>
                                            {t('No chats match “')}
                                            {search.trim()}
                                            {t('”. Try another word.')}
                                        </ChatHistoryNote>
                                    ) : null}
                                    {pinned.length > 0 ? (
                                        <>
                                            <ChatHistoryLabel icon={PinIcon} first>
                                                {t('Pinned')}
                                            </ChatHistoryLabel>
                                            {pinned.map(row)}
                                        </>
                                    ) : null}
                                    {allChats.length === 0 ? (
                                        <ChatHistoryNote>
                                            {t(
                                                'Your chats appear here. They stay in this browser.',
                                            )}
                                        </ChatHistoryNote>
                                    ) : (
                                        history.map(([day, chats]) => {
                                            const listed = chats.filter(
                                                (chat) => kept(chat) && !pins.has(chat),
                                            );
                                            return listed.length === 0 ? null : (
                                                <Fragment key={day}>
                                                    <ChatHistoryLabel
                                                        first={
                                                            pinned.length === 0 &&
                                                            day === history[0]?.[0]
                                                        }
                                                    >
                                                        {day}
                                                    </ChatHistoryLabel>
                                                    {listed.map(row)}
                                                </Fragment>
                                            );
                                        })
                                    )}
                                </ChatHistory>
                            ) : null}
                            {tool && !docked ? null : chat}
                            {tool}
                            <ChatAbilities open={abilities} onClose={() => setAbilities(false)} />
                            <ToolShareDialog
                                title={current ? name(current) : 'this chat'}
                                phone={phone}
                                open={sharing}
                                onClose={() => setSharing(false)}
                            />
                        </ChatLayout>
                    </ChatLayout>
                );
            }}
        </AppShell>
    );
}
