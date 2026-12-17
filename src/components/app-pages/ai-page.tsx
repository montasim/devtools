import {
    Add01Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    LinkSquare02Icon,
    MoreHorizontalIcon,
    Download04Icon,
    File01Icon,
    Image01Icon,
    PinIcon,
    SidebarLeft01Icon,
    Share08Icon,
    HistoryIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, useState } from 'react';

import { PAGE_TYPES } from '@/components/page-types/registry';
import { ChatLinkContext } from '@/hooks/use-chat-link';
import { ToolIdentityContext } from '@/hooks/use-tool-identity';
import { useStoredList } from '@/hooks/use-stored-list';
import { findTool, matchTools } from '@/lib/catalog';
import { useChatsStore } from '@/stores/chats';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    ChatBubble,
    ChatCard,
    ChatComposer,
    ChatFileChip,
    ChatHeader,
    ChatHistory,
    ChatHistoryActions,
    ChatHistoryItem,
    ChatHistoryLabel,
    ChatHistoryNote,
    ChatHistorySearch,
    ChatLayout,
    ChatNoteLink,
    ChatScrollAnchor,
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
import type { WorkPlan } from '@/hooks/use-work-progress';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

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
const PINNED_DEFAULT = ['Weekly report cleanup'];
const BESIDE = findTool('image-workflow-cutout');
const ALL_CHATS = HISTORY.flatMap(([, chats]) => chats);
const STARTERS = [
    'Remove the background and make it square',
    'Blur every face in this photo',
    'Turn this into a 512 px icon set',
];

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
        { words: '“white”', value: 'Colour · #FFFFFF' },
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
    const navigate = useNavigate();
    const started = useChatsStore((store) => store.started);
    const threads = useChatsStore((store) => store.threads);
    const addMessage = useChatsStore((store) => store.add);
    const removeChat = useChatsStore((store) => store.remove);
    const [current, setCurrent] = useState<string | null>(state === 'empty' ? null : CURRENT);
    const [renamed, setRenamed] = useState<Record<string, string>>({});
    const [deleted, setDeleted] = useState<string[]>([]);
    const [toolOpen, setBeside] = useState<boolean | null>(null);
    const [sent, setSent] = useState(false);
    const [docked, setDocked] = useState(true);
    const [chats, setChats] = useState(true);
    const [search, setSearch] = useState('');
    const [abilities, setAbilities] = useState(false);
    const pins = useStoredList('pinned-chats', PINNED_DEFAULT);
    const empty = current === null;
    const name = (chat: string) => renamed[chat] ?? chat;
    const query = search.trim().toLowerCase();
    const kept = (chat: string) =>
        !deleted.includes(chat) && (!query || name(chat).toLowerCase().includes(query));
    const history: [string, string[]][] = HISTORY.map(([day, list], at) => [
        day,
        at === 0 ? [...started, ...list] : list,
    ]);
    const allChats = [...started, ...ALL_CHATS];
    const pinned = pins.ids.filter((chat) => allChats.includes(chat) && kept(chat));
    const open = (chat: string | null) => {
        setCurrent(chat);
        setBeside(null);
        setDocked(true);
    };
    const menuFor = (chat: string) => [
        { label: pins.has(chat) ? 'Unpin' : 'Pin', onSelect: () => pins.toggle(chat) },
        {
            label: 'Rename',
            onSelect: () => {
                const title = window.prompt('Rename the chat', name(chat))?.trim();
                if (title) setRenamed((all) => ({ ...all, [chat]: title }));
            },
        },
        {
            label: 'Delete',
            danger: true,
            onSelect: () => {
                if (started.includes(chat)) removeChat(chat);
                else setDeleted((all) => [...all, chat]);
                if (pins.has(chat)) pins.toggle(chat);
                if (chat === current) open(null);
            },
        },
    ];
    const send = (text: string, files: ChatAttachment[]) => {
        const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        const title = (text || files[0]?.label || 'New chat').slice(0, 60);
        const chat = current ?? (allChats.includes(title) ? `${title} · ${time}` : title);
        addMessage(
            chat,
            {
                id: crypto.randomUUID(),
                text,
                files,
                time,
                hits: matchTools(text || files.map((file) => file.label).join(' ')).map(
                    (hit) => hit.tool.id,
                ),
            },
            current === null,
        );
        if (current === null) open(chat);
    };
    const thread = (chat: string) =>
        (threads[chat] ?? []).map((message) => {
            const hits = message.hits.flatMap((id) => findTool(id) ?? []);
            return (
                <Fragment key={message.id}>
                    <ChatBubble text={message.text} time={message.time}>
                        {message.files.length ? (
                            <ChatLayout kind="actions">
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
                    <ChatCard>
                        {hits.length ? (
                            <>
                                <ChatText kind="muted">Tools that fit this request:</ChatText>
                                <ChatLayout kind="actions">
                                    {hits.map((hit) => (
                                        <Button
                                            key={hit.tool.id}
                                            size="sm"
                                            onClick={() =>
                                                void navigate({
                                                    to: '/tools/$toolId',
                                                    params: { toolId: hit.tool.id },
                                                })
                                            }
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
                    <ChatScrollAnchor />
                </Fragment>
            );
        });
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
    const PageType = BESIDE ? PAGE_TYPES[BESIDE.section.pageType] : undefined;
    const link = {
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
                const beside = toolOpen ?? desktop;
                const showBeside = beside && current === CURRENT && PageType && BESIDE;
                const tool =
                    showBeside && BESIDE && PageType ? (
                        <ChatLayout kind="main">
                            <ToolIdentityContext.Provider
                                value={{ id: BESIDE.tool.id, pageType: BESIDE.section.pageType }}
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
                                        key={BESIDE.tool.id}
                                        title={BESIDE.tool.name}
                                        tasks={BESIDE.section.tools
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
                            <ChatText kind="hero">What should we work on?</ChatText>
                            <ToggleGroup
                                type="single"
                                defaultValue="Image"
                                aria-label="What to attach"
                            >
                                {['Image', 'PDF', 'Text', 'Nothing to attach'].map((kind) => (
                                    <ToggleGroupItem key={kind} value={kind}>
                                        {kind}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                            <ChatLayout kind="starters">
                                {STARTERS.map((starter) => (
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
                                            This chat is kept in this browser. Ask a follow-up below
                                            to pick it up again.
                                        </ChatText>
                                    </ChatCard>
                                </>
                            )}
                            {thread(current)}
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
                                                Background removed · 3 photos
                                            </ChatText>
                                            <ChatText kind="spacer" />
                                            {!tool && BESIDE ? (
                                                <Button size="sm" onClick={() => setBeside(true)}>
                                                    <HugeiconsIcon icon={LinkSquare02Icon} />
                                                    Open tool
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
                                                Done: 3 images, background removed, 1:1
                                            </ChatText>
                                            <ChatText kind="spacer" />
                                            <ChatText kind="muted-xs">4.2 s</ChatText>
                                        </ChatLayout>
                                        <ChatLayout kind="thumbs">
                                            {[1, 2, 3].map((n) => (
                                                <ChatThumb key={n} label={`Image ${n}`} />
                                            ))}
                                        </ChatLayout>
                                        <ChatLayout kind="actions">
                                            {BESIDE ? (
                                                <Button
                                                    size="sm"
                                                    aria-pressed={Boolean(tool)}
                                                    onClick={() => setBeside(!beside)}
                                                >
                                                    <HugeiconsIcon icon={LinkSquare02Icon} />
                                                    Open in {BESIDE.tool.name}
                                                </Button>
                                            ) : null}
                                            <Button size="sm" aria-label="Copy">
                                                <HugeiconsIcon icon={Copy01Icon} />
                                            </Button>
                                            <Button size="sm" variant="primary">
                                                <HugeiconsIcon icon={Download04Icon} />
                                                Download ZIP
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
                                            Back from {BESIDE.tool.name}: your edits are in this
                                            chat
                                        </ChatText>
                                    </ChatLayout>
                                </ChatCard>
                            ) : null}
                            <ChatBubble text={BORDER_TRACE.request} time="10:44" />
                            <AiDecision trace={BORDER_TRACE} live hidden={phone}>
                                <ChatCard>
                                    {phone ? null : (
                                        <ChatText kind="muted">Add border · white, 20 px</ChatText>
                                    )}
                                    <LiveWork plan={ADD_BORDER} />
                                </ChatCard>
                            </AiDecision>
                            <ChatTime>10:44</ChatTime>
                            {thread(current)}
                        </ChatLayout>
                    );
                const chat = (
                    <ChatLayout kind={tool ? 'side-chat' : 'main'}>
                        <ChatHeader>
                            {desktop && chats ? null : (
                                <Button
                                    variant="ghost"
                                    aria-label={desktop ? 'Show the chat list' : 'Chats'}
                                    onClick={desktop ? () => setChats(true) : undefined}
                                >
                                    <HugeiconsIcon icon={HistoryIcon} />
                                </Button>
                            )}
                            <ChatTitle overflow="ellipsis">
                                {current ? name(current) : 'New chat'}
                            </ChatTitle>
                            <ChatText kind="spacer" />
                            {phone || tool ? null : (
                                <Button variant="ghost" aria-label="Share">
                                    <HugeiconsIcon icon={Share08Icon} />
                                </Button>
                            )}
                            {current && !(desktop && chats) ? (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" aria-label="More for this chat">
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
                                                {item.label}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            ) : null}
                            {phone ? (
                                <Button
                                    variant="ghost"
                                    aria-label="New chat"
                                    onClick={() => open(null)}
                                >
                                    <HugeiconsIcon icon={Add01Icon} />
                                </Button>
                            ) : null}
                        </ChatHeader>
                        {transcript}
                        <ChatComposer
                            width={phone || tool ? 'phone' : 'centered'}
                            placeholder={
                                empty
                                    ? 'Say what to do, and attach or paste what to work on…'
                                    : 'Say what to do next…'
                            }
                            key={current ?? 'new'}
                            onSend={send}
                            files={
                                current === CURRENT
                                    ? [{ id: 'photos', label: '3 photos', image: true }]
                                    : []
                            }
                            note={
                                <>
                                    Runs on this device, except web lookups ·{' '}
                                    <ChatNoteLink onClick={() => setAbilities(true)}>
                                        What the chat can do
                                    </ChatNoteLink>
                                </>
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
                                            New chat
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label="Hide the chat list"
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
                                    state !== 'empty' &&
                                    !allChats.some((chat) => kept(chat)) ? (
                                        <ChatHistoryNote>
                                            No chats match “{search.trim()}”. Try another word.
                                        </ChatHistoryNote>
                                    ) : null}
                                    {pinned.length > 0 ? (
                                        <>
                                            <ChatHistoryLabel icon={PinIcon} first>
                                                Pinned
                                            </ChatHistoryLabel>
                                            {pinned.map(row)}
                                        </>
                                    ) : null}
                                    {state === 'empty' && started.length === 0 ? (
                                        <ChatHistoryNote>
                                            Your chats appear here. They stay in this browser.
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
                        </ChatLayout>
                    </ChatLayout>
                );
            }}
        </AppShell>
    );
}
