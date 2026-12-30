import {
    Add01Icon,
    AtIcon,
    CpuIcon,
    ArrowUp02Icon,
    Cancel01Icon,
    File01Icon,
    Image01Icon,
    Copy01Icon,
    MoreHorizontalIcon,
    PinIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
    useEffect,
    useId,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Expand } from '@/components/ui/expand';
import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { VoiceSearch } from '@/components/ui/voice-search';
import { ChatMention } from '@/components/ui/chat-mention';
import { ModelConsentDialog } from '@/components/ui/model-consent-dialog';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';
import { useMentionTools } from '@/hooks/use-mention-tools';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { keepChatFiles } from '@/lib/chat-files';
import { wantsMeaning } from '@/lib/meaning-search';
import { withoutBlankEdges } from '@/lib/chat-request';
import { mentionAt, withoutMention } from '@/lib/mention';
import { MEANING_NEED } from '@/lib/sentence-model';
import { useSearchMeaning } from '@/stores/search-meaning';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children?: ReactNode };

const chatLayoutVariants = cva('min-w-0', {
    variants: {
        kind: {
            page: 'flex min-h-0 flex-1 flex-col overflow-hidden bg-card',
            split: 'flex min-h-0 flex-1',
            main: 'flex min-w-0 flex-1 flex-col',
            'side-chat': 'flex min-h-0 w-[380px] flex-none flex-col border-e border-border',
            messages:
                'grid min-h-0 flex-1 auto-rows-max content-start gap-3 overflow-y-auto px-[max(20px,calc((100%-720px)/2))] py-5',
            'messages-phone':
                'grid min-h-0 flex-1 auto-rows-max content-start gap-3 overflow-y-auto p-5',
            empty: 'flex flex-1 flex-col items-center justify-center gap-3 p-5',
            starters:
                'grid w-[min(640px,100%)] gap-2 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:justify-self-center sm:[&>*:last-child:nth-child(odd)]:w-[calc(50%-4px)] [&>*:nth-child(2)]:delay-[60ms] [&>*:nth-child(3)]:delay-[120ms] [&>*:nth-child(4)]:delay-[180ms] [&>*:nth-child(5)]:delay-[240ms]',
            loading: 'grid gap-3 p-5',
            row: 'flex items-center gap-2',
            'row-wide': 'flex items-center gap-2.5',
            actions: 'flex flex-wrap gap-2',
            thumbs: 'flex gap-2',
            detail: 'grid flex-1 gap-0.5',
        },
    },
    defaultVariants: { kind: 'row' },
});

const NEAR_BOTTOM = 80;

function followNewest(node: HTMLDivElement | null) {
    if (!node) return;
    let pinned = true;
    const toBottom = () => {
        if (pinned) node.scrollTop = node.scrollHeight;
    };
    const onScroll = () => {
        pinned = node.scrollHeight - node.scrollTop - node.clientHeight < NEAR_BOTTOM;
    };
    const observer = new ResizeObserver(toBottom);
    for (const child of node.children) observer.observe(child);
    const mutations = new MutationObserver(() => {
        for (const child of node.children) observer.observe(child);
        toBottom();
    });
    mutations.observe(node, { childList: true });
    node.addEventListener('scroll', onScroll, { passive: true });
    toBottom();
    return () => {
        observer.disconnect();
        mutations.disconnect();
        node.removeEventListener('scroll', onScroll);
    };
}

function ChatLayout({ kind, children }: VariantProps<typeof chatLayoutVariants> & Children) {
    const follows = kind === 'messages' || kind === 'messages-phone';
    return (
        <div ref={follows ? followNewest : undefined} className={chatLayoutVariants({ kind })}>
            {t(children)}
        </div>
    );
}

const chatTextVariants = cva('min-w-0', {
    variants: {
        kind: {
            plain: '',
            strong: 'font-semibold',
            muted: 'text-muted-foreground',
            nowrap: 'flex-none whitespace-nowrap',
            'muted-truncate': 'truncate text-muted-foreground',
            'muted-xs': 'text-xs text-muted-foreground',
            'muted-sm': 'text-sm text-muted-foreground',
            hero: 'text-[22px] font-semibold',
            spacer: 'flex-1',
            brand: 'inline-flex text-primary [&>svg]:size-[17px] [&>svg]:flex-none',
            result: 'block max-h-80 overflow-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-[13px] break-words whitespace-pre-wrap',
        },
    },
    defaultVariants: { kind: 'plain' },
});

function ChatText({
    kind,
    ref,
    children,
}: VariantProps<typeof chatTextVariants> & { ref?: Ref<HTMLSpanElement> } & Children) {
    return (
        <span ref={ref} className={chatTextVariants({ kind })}>
            {t(children)}
        </span>
    );
}

function ChatHistory({ footer, children }: { footer?: ReactNode } & Children) {
    return (
        <nav
            aria-label={t('Chats')}
            className="flex w-[260px] flex-none flex-col overflow-hidden border-e border-border bg-background"
        >
            {t(children)}
            <span className="flex-1" />
            {footer ? (
                <div className="flex-none border-t border-border px-3 py-2.5 text-xs text-muted-foreground [&>svg]:inline-block [&>svg]:size-[17px] [&>svg]:align-[-2.55px]">
                    {t(footer)}
                </div>
            ) : null}
        </nav>
    );
}

function ChatHistoryActions({ children }: Children) {
    return <div className="flex gap-2 p-3 [&>*:first-child]:flex-1">{t(children)}</div>;
}

const chatHistoryLabelVariants = cva(
    'flex-none text-2xs font-semibold tracking-[.05em] text-muted-foreground uppercase [&>svg]:inline-block [&>svg]:size-[17px] [&>svg]:align-[-2.55px]',
    {
        variants: { first: { true: 'px-3 py-1', false: 'px-3 pt-2.5 pb-1' } },
        defaultVariants: { first: false },
    },
);

function ChatHistoryLabel({
    icon,
    first,
    children,
}: { icon?: IconSvgElement } & VariantProps<typeof chatHistoryLabelVariants> & Children) {
    return (
        <div className={chatHistoryLabelVariants({ first })}>
            {icon ? (
                <>
                    <HugeiconsIcon icon={icon} />{' '}
                </>
            ) : null}
            {t(children)}
        </div>
    );
}

function ChatHistoryItem({
    current,
    pinned,
    onSelect,
    onPin,
    menu = [],
    children,
}: {
    current?: boolean;
    pinned?: boolean;
    onSelect?: () => void;
    onPin?: () => void;
    menu?: { label: string; danger?: boolean; onSelect: () => void }[];
    children: string;
}) {
    return (
        <div
            className={cn(
                'group/chat mx-3 flex min-h-8 flex-none items-center gap-0.5 overflow-hidden rounded-lg pe-1 hover:bg-secondary',
                current && 'bg-primary-soft font-semibold text-primary-text hover:bg-primary-soft',
            )}
        >
            <button
                type="button"
                aria-current={current ? 'page' : undefined}
                onClick={onSelect}
                title={children}
                className="min-w-0 flex-1 cursor-pointer self-stretch truncate rounded-lg px-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
                {t(children)}
            </button>
            {onPin ? (
                <button
                    type="button"
                    aria-label={pinned ? t('Unpin {{a}}', { a: children }) : `Pin ${children}`}
                    aria-pressed={pinned}
                    onClick={onPin}
                    className={cn(
                        'grid size-6 flex-none cursor-pointer place-items-center rounded-md text-muted-foreground opacity-0 group-focus-within/chat:opacity-100 group-hover/chat:opacity-100 hover:bg-card hover:text-foreground focus-visible:opacity-100 aria-pressed:text-primary-text [&>svg]:size-[15px]',
                        current && 'opacity-100',
                    )}
                >
                    <HugeiconsIcon icon={PinIcon} fill={pinned ? 'currentColor' : 'none'} />
                </button>
            ) : null}
            {menu.length > 0 ? (
                <DropdownMenu>
                    <DropdownMenuTrigger
                        aria-label={t('More for {{a}}', { a: children })}
                        className={cn(
                            'grid size-6 flex-none cursor-pointer place-items-center rounded-md text-muted-foreground opacity-0 group-focus-within/chat:opacity-100 group-hover/chat:opacity-100 hover:bg-card hover:text-foreground focus-visible:opacity-100 aria-expanded:opacity-100 [&>svg]:size-[15px]',
                            current && 'opacity-100',
                        )}
                    >
                        <HugeiconsIcon icon={MoreHorizontalIcon} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" fit>
                        {menu.map((item) => (
                            <DropdownMenuItem
                                key={item.label}
                                variant={item.danger ? 'destructive' : 'default'}
                                onSelect={item.onSelect}
                            >
                                {t(item.label)}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : null}
        </div>
    );
}

function ChatHistorySearch({
    value,
    onValueChange,
    onClose,
}: {
    value: string;
    onValueChange: (value: string) => void;
    onClose: () => void;
}) {
    return (
        <label className="mx-3 mb-1.5 flex h-8 flex-none items-center gap-2 rounded-lg border border-border-strong bg-card px-2.5 text-muted-foreground focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 [&>svg]:size-[17px] [&>svg]:flex-none">
            <HugeiconsIcon icon={Search01Icon} />
            <input
                type="search"
                aria-label={t('Search chats')}
                placeholder={t('Search chats')}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') onClose();
                }}
                className="h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-placeholder"
            />
            <VoiceSearch value={value} onValueChange={onValueChange} label="Search chats" />
        </label>
    );
}

function ChatHistoryNote({ children }: Children) {
    return <div className="px-3 py-3 text-muted-foreground">{t(children)}</div>;
}

function ChatHeader({ children }: Children) {
    return (
        <header className="flex h-12 flex-none items-center gap-2 border-b border-border px-5 whitespace-nowrap [&>[data-slot=button]]:shrink">
            {t(children)}
        </header>
    );
}

const chatTitleVariants = cva('min-w-0 text-md font-semibold', {
    variants: {
        overflow: { visible: '', ellipsis: 'truncate' },
    },
    defaultVariants: { overflow: 'visible' },
});

function ChatTitle({ overflow, children }: VariantProps<typeof chatTitleVariants> & Children) {
    return <h1 className={chatTitleVariants({ overflow })}>{t(children)}</h1>;
}

function ChatBubble({ text, time, children }: { text: string; time?: string } & Children) {
    const [feedback, setFeedback] = useState('');
    async function copyMessage() {
        try {
            await navigator.clipboard.writeText(text);
            setFeedback('Copied');
        } catch {
            setFeedback('Copy failed');
        }
    }
    const copy = (
        <Button
            size="mini"
            variant="ghost"
            aria-label={t('Copy message')}
            title={t('Copy message')}
            onClick={copyMessage}
        >
            <HugeiconsIcon icon={Copy01Icon} />
        </Button>
    );
    const status = (
        <span role="status" className="text-xs text-muted-foreground">
            {feedback}
        </span>
    );
    return (
        <div className="grid justify-items-end gap-1">
            <div className="max-w-[78%] rounded-xl bg-primary-soft px-3 py-[9px] break-words whitespace-pre-wrap text-primary-text">
                {text}
                {children}
            </div>
            <div className="flex items-center gap-1 text-muted-foreground">
                {status}
                {time ? <ChatTime>{time}</ChatTime> : null}
                {copy}
            </div>
        </div>
    );
}

function ChatScrollAnchor() {
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        ref.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
    }, []);
    return <span ref={ref} aria-hidden className="-mt-3 block h-0" />;
}

function ChatTime({ children }: Children) {
    return <span className="px-1 text-xs text-muted-foreground tabular-nums">{t(children)}</span>;
}

function ChatFileChip({
    icon,
    spaced,
    onRemove,
    children,
}: { icon: IconSvgElement; spaced?: boolean; onRemove?: () => void } & Children) {
    return (
        <span
            className={cn(
                'inline-flex h-[26px] max-w-full min-w-0 flex-none items-center gap-[5px] rounded-[7px] bg-secondary px-2 text-xs [&>svg]:size-[17px] [&>svg]:flex-none',
                spaced && 'ms-2',
            )}
        >
            <HugeiconsIcon icon={icon} />
            <span className="truncate">{t(children)}</span>
            {onRemove ? (
                <button
                    type="button"
                    aria-label={
                        typeof children === 'string'
                            ? t('Remove {{a}}', { a: children })
                            : t('Remove')
                    }
                    onClick={onRemove}
                    className="tap-area -me-1 inline-flex size-5 flex-none cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary [&>svg]:size-[15px]"
                >
                    <HugeiconsIcon icon={Cancel01Icon} />
                </button>
            ) : null}
        </span>
    );
}

function ChatCard({ children }: Children) {
    return (
        <div className="grid gap-2.5 rounded-xl border border-border bg-card p-3">
            {t(children)}
        </div>
    );
}

function ChatThumb({ label }: { label: string }) {
    return (
        <span
            role="img"
            aria-label={t(label)}
            className="size-[72px] rounded-lg border border-border bg-[repeating-conic-gradient(var(--secondary)_0_25%,var(--card)_0_50%)] bg-size-[12px_12px]"
        />
    );
}

function ChatSkeleton({ width, height }: { width: string; height: number }) {
    return (
        <span
            aria-hidden
            className="block flex-none rounded-md bg-[linear-gradient(90deg,var(--border),color-mix(in_srgb,var(--border-strong)_70%,var(--border))_50%,var(--border))]"
            style={{ width, height }}
        />
    );
}

function ChatStarter({ onClick, children }: { onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={typeof children === 'string' ? children : undefined}
            className="inline-flex h-8 min-w-0 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-card px-3 text-sm whitespace-nowrap hover:border-primary hover:bg-primary-soft hover:text-primary-text motion-safe:animate-in motion-safe:transition-colors motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:zoom-in-95 [&>span]:truncate"
        >
            <span>{t(children)}</span>
        </button>
    );
}

const chatComposerVariants = cva('flex-none', {
    variants: {
        width: {
            centered: 'px-[max(16px,calc((100%-720px)/2))] py-2.5',
            phone: 'px-5 py-2.5',
        },
    },
    defaultVariants: { width: 'centered' },
});

type ChatAttachment = { id: string; label: string; image: boolean };

function pickFiles(): Promise<File[]> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.addEventListener('cancel', () => resolve([]));
        input.addEventListener('change', () => resolve(Array.from(input.files ?? [])));
        input.click();
    });
}

const NO_RECALL: string[] = [];

function recallMove(
    event: { key: string; shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean },
    field: { value: string; selectionStart: number; selectionEnd: number },
    menuOpen: boolean,
    count: number,
    at: number | undefined,
) {
    if (menuOpen || !count || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey)
        return undefined;
    if (field.selectionStart !== field.selectionEnd) return undefined;
    if (event.key === 'ArrowUp') {
        if (field.value.slice(0, field.selectionStart).includes('\n')) return undefined;
        const next = (at ?? count) - 1;
        return next >= 0 ? next : undefined;
    }
    if (event.key === 'ArrowDown' && at !== undefined) {
        if (field.value.slice(field.selectionEnd).includes('\n')) return undefined;
        return at + 1;
    }
    return undefined;
}

const KEY = { shiftKey: false, altKey: false, metaKey: false, ctrlKey: false };
const at = (value: string, caret = value.length) => ({
    value,
    selectionStart: caret,
    selectionEnd: caret,
});
console.assert(
    recallMove({ key: 'ArrowUp', ...KEY }, at(''), false, 3, undefined) === 2 &&
        recallMove({ key: 'ArrowUp', ...KEY }, at('b'), false, 3, 2) === 1 &&
        recallMove({ key: 'ArrowUp', ...KEY }, at('a'), false, 3, 0) === undefined &&
        recallMove({ key: 'ArrowDown', ...KEY }, at('a'), false, 3, 0) === 1 &&
        recallMove({ key: 'ArrowDown', ...KEY }, at('c'), false, 3, 2) === 3 &&
        recallMove({ key: 'ArrowDown', ...KEY }, at('draft'), false, 3, undefined) === undefined &&
        recallMove({ key: 'ArrowUp', ...KEY }, at('one\ntwo'), false, 3, undefined) === undefined &&
        recallMove({ key: 'ArrowUp', ...KEY }, at('one\ntwo', 2), false, 3, undefined) === 2 &&
        recallMove({ key: 'ArrowUp', ...KEY }, at(''), true, 3, undefined) === undefined,
    'Up recalls earlier messages from the first line, Down goes back toward the draft',
);

function ChatComposer({
    placeholder,
    files = [],
    draft = '',
    note,
    width,
    mentions = false,
    recall = NO_RECALL,
    acceptDrops = false,
    onSend,
}: {
    placeholder: string;
    files?: ChatAttachment[];
    draft?: string;
    note?: ReactNode;
    mentions?: boolean;
    recall?: string[];
    acceptDrops?: boolean;
    onSend?: (text: string, files: ChatAttachment[], tool?: string) => unknown;
} & VariantProps<typeof chatComposerVariants>) {
    const [recalled, setRecalled] = useState<{ at: number; draft: string } | null>(null);
    const [attached, setAttached] = useState(files);
    const [text, setText] = useState(draft);
    const [caret, setCaret] = useState(draft.length);
    const [closed, setClosed] = useState<number | null>(null);
    const [chosen, setChosen] = useState<{ id: string; name: string } | null>(null);
    const [active, setActive] = useState(0);
    const [shownQuery, setShownQuery] = useState('');
    const [asked, setAsked] = useState(false);
    const box = useRef<HTMLTextAreaElement>(null);
    const listId = useId();
    const dictation = useDictation(setText, 'AI workspace');
    const voiceTyping = useVoiceTyping();
    const model = useSearchMeaning();
    const attach = (picked: File[]) => setAttached((old) => [...old, ...keepChatFiles(picked)]);
    useDroppedFiles(acceptDrops, attach);
    const found = mentions && !chosen ? mentionAt(text, caret) : null;
    if (closed !== null && found?.start !== closed) setClosed(null);
    const open = found !== null && found.start !== closed;
    const query = open ? found.query : '';
    const tools = useMentionTools(query);
    if (query !== shownQuery) {
        setShownQuery(query);
        setActive(0);
    }
    const typed = query.trim();
    const offer =
        open &&
        !tools.length &&
        wantsMeaning(typed) &&
        (model.status === 'off' || model.status === 'error');
    const ready = text.trim() !== '' || attached.length > 0 || chosen !== null;
    const send = () => {
        if (!ready) return;
        if (onSend?.(withoutBlankEdges(text), attached, chosen?.id) === false) return;
        setRecalled(null);
        setText('');
        setCaret(0);
        setAttached([]);
        setChosen(null);
    };
    const pick = (at: number) => {
        const tool = tools[at];
        if (!tool || !found) return;
        const rest = withoutMention(text, found, caret);
        const place = Math.min(found.start, rest.length);
        setChosen({ id: tool.id, name: tool.name });
        setText(rest);
        setCaret(place);
        requestAnimationFrame(() => {
            box.current?.focus();
            box.current?.setSelectionRange(place, place);
        });
    };
    const searchByMeaning = () => {
        setAsked(true);
        model.ask();
        if (model.status === 'error') model.start();
    };
    const add = () => void pickFiles().then(attach);
    return (
        <div className={chatComposerVariants({ width })}>
            <div className="relative grid gap-1.5 rounded-[20px] border border-border-strong bg-card px-3 pt-3 pb-2 shadow-[0_8px_24px_-16px_rgb(0_0_0/0.35)] focus-within:border-muted-foreground/50">
                {open ? (
                    <ChatMention
                        id={listId}
                        tools={tools}
                        active={active}
                        onPick={pick}
                        onHover={setActive}
                        empty={
                            <>
                                <span className="text-muted-foreground">
                                    {typed
                                        ? t(
                                              'No tool matches “{{a}}”. Try a tool’s name, like “json formatter”, or say what to do, like “make my photos smaller”.',
                                              { a: typed },
                                          )
                                        : t('Type a tool’s name, or say what you want to do.')}
                                </span>
                                {offer ? (
                                    <Button
                                        size="sm"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={searchByMeaning}
                                    >
                                        <HugeiconsIcon icon={CpuIcon} />
                                        {model.status === 'error'
                                            ? t('Try search by meaning again')
                                            : t('Search by meaning · {{a}}', {
                                                  a: MEANING_NEED.size,
                                              })}
                                    </Button>
                                ) : null}
                            </>
                        }
                    />
                ) : null}
                {attached.length || chosen ? (
                    <div className="flex flex-wrap gap-2">
                        {chosen ? (
                            <ChatFileChip icon={AtIcon} onRemove={() => setChosen(null)}>
                                {`@${chosen.name}`}
                            </ChatFileChip>
                        ) : null}
                        {attached.map((file) => (
                            <ChatFileChip
                                key={file.id}
                                icon={file.image ? Image01Icon : File01Icon}
                                onRemove={() =>
                                    setAttached((old) => old.filter((item) => item !== file))
                                }
                            >
                                {t(file.label)}
                            </ChatFileChip>
                        ))}
                    </div>
                ) : null}
                <textarea
                    onPaste={(event) => {
                        const pasted = [...event.clipboardData.files];
                        if (!pasted.length || event.clipboardData.getData('text/plain')) return;
                        event.preventDefault();
                        attach(pasted);
                    }}
                    ref={box}
                    readOnly={dictation.listening}
                    aria-label={t('Message')}
                    aria-autocomplete={mentions ? 'list' : undefined}
                    aria-controls={open ? listId : undefined}
                    aria-activedescendant={
                        open && tools.length
                            ? `${listId}-${Math.min(active, tools.length - 1)}`
                            : undefined
                    }
                    rows={1}
                    placeholder={
                        chosen ? t('What should {{a}} do?', { a: chosen.name }) : placeholder
                    }
                    value={text}
                    onChange={(event) => {
                        setRecalled(null);
                        setText(event.target.value);
                        setCaret(event.target.selectionStart);
                    }}
                    onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
                    onKeyDown={(event) => {
                        if (event.nativeEvent.isComposing) return;
                        const many = tools.length;
                        if (
                            open &&
                            many &&
                            (event.key === 'ArrowDown' || event.key === 'ArrowUp')
                        ) {
                            event.preventDefault();
                            setActive((active + (event.key === 'ArrowDown' ? 1 : many - 1)) % many);
                            return;
                        }
                        if (
                            open &&
                            many &&
                            (event.key === 'Tab' || (event.key === 'Enter' && !event.shiftKey))
                        ) {
                            event.preventDefault();
                            pick(Math.min(active, many - 1));
                            return;
                        }
                        if (open && found && event.key === 'Escape') {
                            event.preventDefault();
                            event.stopPropagation();
                            setClosed(found.start);
                            return;
                        }
                        const field = event.currentTarget;
                        const recallStep = recallMove(
                            event,
                            field,
                            open,
                            recall.length,
                            recalled?.at,
                        );
                        if (recallStep !== undefined) {
                            event.preventDefault();
                            const shown =
                                recallStep < recall.length
                                    ? (recall[recallStep] ?? '')
                                    : (recalled?.draft ?? '');
                            setRecalled(
                                recallStep < recall.length
                                    ? { at: recallStep, draft: recalled?.draft ?? text }
                                    : null,
                            );
                            setText(shown);
                            setCaret(shown.length);
                            requestAnimationFrame(() =>
                                box.current?.setSelectionRange(shown.length, shown.length),
                            );
                            return;
                        }
                        if (
                            event.key === 'Backspace' &&
                            chosen &&
                            event.currentTarget.selectionStart === 0 &&
                            event.currentTarget.selectionEnd === 0
                        ) {
                            event.preventDefault();
                            setChosen(null);
                            return;
                        }
                        if (event.key !== 'Enter' || event.shiftKey) return;
                        event.preventDefault();
                        send();
                    }}
                    className="field-sizing-content max-h-48 min-h-10 resize-none bg-transparent px-1 text-base leading-[1.5] outline-none placeholder:text-placeholder"
                />
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Add files')}
                        onClick={add}
                    >
                        <HugeiconsIcon icon={Add01Icon} />
                    </Button>
                    <span className="flex-1" />
                    <SpeechConsent dictation={dictation} />
                    {dictation.note ? (
                        <span
                            role="status"
                            className="min-w-0 truncate text-xs text-muted-foreground"
                        >
                            {t(dictation.note)}
                        </span>
                    ) : null}
                    {voiceTyping ? (
                        <VoiceButton dictation={dictation} label="Speak instead" before={text} />
                    ) : null}
                    <Button
                        variant="primary"
                        size="icon-sm"
                        aria-label={t('Send')}
                        disabled={!ready}
                        onClick={send}
                    >
                        <HugeiconsIcon icon={ArrowUp02Icon} />
                    </Button>
                </div>
            </div>
            {note ? (
                <div className="mt-[5px] text-center text-[11.5px] text-muted-foreground">
                    {t(note)}
                </div>
            ) : null}
            {asked && model.asking ? (
                <ModelConsentDialog
                    needs={[MEANING_NEED]}
                    {...(model.status === 'loading' || model.status === 'error'
                        ? { progress: model.download }
                        : {})}
                    onHide={model.hide}
                    reason="Search by meaning finds tools from what you describe, using a model on your device."
                    onDownload={() => model.start()}
                    onClose={() => {
                        model.hide();
                        setAsked(false);
                        box.current?.focus();
                    }}
                />
            ) : null}
        </div>
    );
}

function ChatNoteLink({ onClick, children }: { onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="tap-area cursor-pointer underline underline-offset-2 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
        >
            {t(children)}
        </button>
    );
}

const chatThinkVariants = cva('overflow-hidden rounded-xl border border-border bg-card text-base', {
    variants: {
        open: { true: '[&>:first-child]:border-b [&>:first-child]:border-border' },
    },
});

const THINK_HEAD =
    'flex min-h-10 w-full items-center gap-2 px-3 text-start [&>svg]:size-[17px] [&>svg:first-child]:text-primary';

function ChatThink({
    open,
    header,
    footer,
    onToggle,
    children,
}: VariantProps<typeof chatThinkVariants> & {
    header: ReactNode;
    footer?: ReactNode;
    onToggle?: () => void;
} & Children) {
    return (
        <section aria-label={t('How it decided')} className={chatThinkVariants({ open })}>
            {onToggle ? (
                <button
                    type="button"
                    aria-expanded={!!open}
                    onClick={onToggle}
                    className={cn(THINK_HEAD, 'cursor-pointer hover:bg-secondary/60')}
                >
                    {header}
                </button>
            ) : (
                <div className={THINK_HEAD}>{header}</div>
            )}
            <Expand open={Boolean(open)}>
                <ol className="relative grid px-3 pt-3 pb-1">{t(children)}</ol>
            </Expand>
            {footer ? (
                <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground [&>svg]:size-[17px]">
                    {t(footer)}
                </div>
            ) : null}
        </section>
    );
}

function ChatThinkSpinner() {
    return (
        <span
            aria-hidden
            className="size-3.5 flex-none rounded-full bg-[conic-gradient(var(--primary),transparent)] motion-safe:animate-spin"
        />
    );
}

function ChatShimmer({ children }: Children) {
    return (
        <span className="bg-[linear-gradient(90deg,var(--muted-foreground)_30%,var(--foreground)_50%,var(--muted-foreground)_70%)] bg-size-[200%_100%] bg-clip-text text-transparent motion-safe:animate-work-sheen">
            {t(children)}
        </span>
    );
}

function ChatStep({
    icon,
    title,
    working,
    children,
}: { icon: IconSvgElement; title: string; working?: boolean } & Children) {
    return (
        <li className="group/step relative flex gap-3 pb-3.5 not-last:before:absolute not-last:before:start-[11px] not-last:before:top-6 not-last:before:bottom-0 not-last:before:w-0.5 not-last:before:bg-border">
            <span className="grid size-6 flex-none place-items-center rounded-full bg-secondary text-muted-foreground group-last/step:bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] group-last/step:text-primary [&>svg]:size-3.5">
                {working ? (
                    <span className="block size-3 rounded-full border-2 border-border border-t-primary motion-safe:animate-spin" />
                ) : (
                    <HugeiconsIcon icon={icon} />
                )}
            </span>
            <div className="grid min-w-0 flex-1 gap-1.5 pt-[3px]">
                <b className="font-semibold">{t(title)}</b>
                {children ? (
                    <div className="grid gap-1.5 leading-normal text-muted-foreground">
                        {t(children)}
                    </div>
                ) : null}
            </div>
        </li>
    );
}

function ChatScore({
    name,
    score,
    example,
    best,
    shown,
}: {
    name: string;
    score: number;
    example?: string;
    best?: boolean;
    shown?: string;
}) {
    return (
        <>
            <div className="grid grid-cols-[minmax(0,42%)_1fr_minmax(36px,auto)] items-center gap-2.5 text-foreground">
                <span className="truncate">{name}</span>
                <span className="h-1.5 overflow-hidden rounded-[3px] bg-secondary">
                    <span
                        className={cn(
                            'block h-full rounded-[3px]',
                            best
                                ? 'bg-primary'
                                : 'bg-[color-mix(in_srgb,var(--muted-foreground)_45%,transparent)]',
                        )}
                        style={{ width: `${Math.round(score * 100)}%` }}
                    />
                </span>
                <b className="text-end font-mono text-xs font-normal">
                    {shown ?? score.toFixed(2)}
                </b>
            </div>
            {example ? (
                <span className="-mt-0.5 mb-1 text-xs leading-normal text-muted-foreground">
                    {t('closest example: “')}
                    {example}”
                </span>
            ) : null}
        </>
    );
}

function ChatSetting({
    words,
    arrow,
    children,
}: { words: string; arrow: IconSvgElement } & Children) {
    return (
        <span className="flex flex-wrap items-center gap-2 text-foreground [&>svg]:size-[17px]">
            <span className="rounded-[5px] bg-secondary px-1.5 py-0.5 font-mono text-xs leading-normal">
                {words}
            </span>
            <HugeiconsIcon icon={arrow} />
            {t(children)}
        </span>
    );
}

function ChatToolIcon({ icon, hue }: { icon: IconSvgElement; hue: string }) {
    return (
        <span
            style={{ '--hue': hue } as CSSProperties}
            className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-[linear-gradient(145deg,color-mix(in_srgb,var(--hue)_78%,#fff),var(--hue))] text-white shadow-[0_6px_14px_-6px_var(--hue),inset_0_1px_0_rgb(255_255_255/0.35)] [&>svg]:size-[52%]"
        >
            <HugeiconsIcon icon={icon} />
        </span>
    );
}

function ChatChoice({
    title,
    detail,
    current,
    onSelect,
}: {
    title: string;
    detail: string;
    current?: boolean;
    onSelect?: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-border px-3 py-2.5 text-start [&>svg]:size-[17px]',
                current && 'border-primary bg-[color-mix(in_srgb,var(--primary)_6%,transparent)]',
            )}
        >
            <span className="grid flex-1 gap-0.5">
                <b className="font-semibold">{t(title)}</b>
                <span className="text-sm text-muted-foreground">{t(detail)}</span>
            </span>
            <HugeiconsIcon icon={ArrowRight01Icon} />
        </button>
    );
}

export type { ChatAttachment };

export {
    ChatScrollAnchor,
    ChatHistorySearch,
    ChatTime,
    ChatBubble,
    ChatCard,
    ChatChoice,
    ChatComposer,
    ChatFileChip,
    ChatHeader,
    ChatHistory,
    ChatHistoryActions,
    ChatHistoryItem,
    ChatHistoryLabel,
    ChatHistoryNote,
    ChatLayout,
    ChatNoteLink,
    ChatScore,
    ChatSetting,
    ChatShimmer,
    ChatSkeleton,
    ChatStarter,
    ChatStep,
    ChatText,
    ChatThink,
    ChatThinkSpinner,
    ChatThumb,
    ChatTitle,
    ChatToolIcon,
};
