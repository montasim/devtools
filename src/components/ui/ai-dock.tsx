import {
    Add01Icon,
    ArrowUp02Icon,
    Attachment01Icon,
    CheckmarkCircle02Icon,
    HistoryIcon,
    PinIcon,
    Search01Icon,
    BubbleChatIcon,
    DashboardSquare01Icon,
    File01Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    ChatHistory,
    ChatHistoryActions,
    ChatHistoryItem,
    ChatHistoryLabel,
} from '@/components/ui/chat';
import { ArrowRight02Icon, SidebarLeft01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

function AiDock({
    ask,
    steps,
    tool,
    file,
    fileIcon = File01Icon,
    onTool,
    onNew,
    onCollapse,
    onChats,
}: {
    ask: string;
    steps: string[];
    tool: string;
    file?: string;
    fileIcon?: IconSvgElement;
    onTool?: () => void;
    onNew?: () => void;
    onCollapse?: () => void;
    onChats?: () => void;
}) {
    return (
        <aside
            aria-label={t('AI workspace')}
            className="flex min-h-0 w-[360px] flex-none flex-col border-e border-border-strong bg-background"
        >
            <div className="flex h-12 flex-none items-center gap-2 border-b border-border bg-card px-3.5 font-semibold [&>svg]:size-[17px] [&>svg]:text-ai">
                <HugeiconsIcon icon={SparklesIcon} />
                {t('AI workspace')}
                <span className="flex-1" />
                {onChats ? (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Show the chat list')}
                        onClick={onChats}
                    >
                        <HugeiconsIcon icon={HistoryIcon} />
                    </Button>
                ) : null}
                <Button variant="ghost" size="icon-sm" aria-label={t('New chat')} onClick={onNew}>
                    <HugeiconsIcon icon={Add01Icon} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('Hide the chat')}
                    onClick={onCollapse}
                >
                    <HugeiconsIcon icon={SidebarLeft01Icon} />
                </Button>
            </div>
            <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-3.5">
                <div className="grid max-w-[88%] gap-1.5 justify-self-end rounded-[12px_12px_4px_12px] bg-secondary px-3 py-[9px]">
                    {file ? (
                        <span className="inline-flex w-max items-center gap-1.5 rounded-[7px] border border-border bg-card px-2 py-[3px] text-xs [&>svg]:size-[15px]">
                            <HugeiconsIcon icon={fileIcon} />
                            {file}
                        </span>
                    ) : null}
                    <span>{ask}</span>
                </div>
                <div className="grid max-w-[94%] gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ai [&>svg]:size-[15px]">
                        <HugeiconsIcon icon={SparklesIcon} />
                        {t('AI')}
                    </span>
                    {steps.map((step) => (
                        <span
                            key={step}
                            className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground [&>svg]:size-[15px] [&>svg]:flex-none [&>svg]:text-primary"
                        >
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                            {step}
                        </span>
                    ))}
                    <button
                        type="button"
                        onClick={onTool}
                        className="flex cursor-pointer flex-col items-start gap-[5px] rounded-[10px] border border-ai bg-card p-3 text-start shadow-[0_0_0_3px_var(--ai-soft)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                        <span className="flex size-[38px] items-center justify-center rounded-[7px] bg-primary-soft text-primary [&>svg]:size-[19px]">
                            <HugeiconsIcon icon={DashboardSquare01Icon} />
                        </span>
                        <span className="grid">
                            <b className="font-semibold">{tool}</b>
                            <span className="text-xs text-muted-foreground">
                                {t('Open beside the chat ·')} {steps.length} {t('AI changes')}
                            </span>
                        </span>
                        <HugeiconsIcon icon={ArrowRight02Icon} className="size-[17px]" />
                    </button>
                    <span className="text-[12.5px] text-muted-foreground">
                        {t('Change anything there; ask me for more, or send the result back here.')}
                    </span>
                </div>
            </div>
            <div className="m-2.5 grid flex-none gap-1.5 rounded-xl border border-border-strong bg-card px-2.5 py-2">
                <span className="flex flex-wrap gap-1.5">
                    <Badge tone="ai">
                        <HugeiconsIcon icon={Attachment01Icon} />
                        {file ?? tool}
                    </Badge>
                    <Badge>{tool}</Badge>
                </span>
                <span className="flex items-center gap-2 text-muted-foreground [&>svg]:size-[17px]">
                    <HugeiconsIcon icon={Add01Icon} />
                    <textarea
                        aria-label={t('Message')}
                        rows={1}
                        placeholder={t('Ask for a change…')}
                        className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent text-base leading-[1.4] text-foreground outline-none placeholder:text-muted-foreground"
                    />
                    <Button variant="primary" size="icon-sm" aria-label={t('Send')}>
                        <HugeiconsIcon icon={ArrowUp02Icon} />
                    </Button>
                </span>
            </div>
        </aside>
    );
}

function AiBar({ text, onChat }: { text: string; onChat?: () => void }) {
    return (
        <div className="flex flex-none items-center gap-2 border-t border-border bg-ai-soft px-3 py-2 text-ai [&>svg]:size-[17px]">
            <HugeiconsIcon icon={SparklesIcon} />
            <input
                aria-label={t('Ask AI')}
                placeholder={text}
                className="h-[34px] min-w-0 flex-1 rounded-[9px] border border-[color-mix(in_srgb,var(--ai)_35%,transparent)] bg-card px-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            {onChat ? (
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Open the chat')}
                    onClick={onChat}
                >
                    <HugeiconsIcon icon={BubbleChatIcon} />
                </Button>
            ) : null}
        </div>
    );
}

function AiChatList({ current, onHide }: { current: string; onHide?: () => void }) {
    return (
        <ChatHistory>
            <ChatHistoryActions>
                <Button variant="primary">
                    <HugeiconsIcon icon={Add01Icon} />
                    {t('New chat')}
                </Button>
                <Button size="icon" aria-label={t('Search chats')}>
                    <HugeiconsIcon icon={Search01Icon} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Hide the chat list')}
                    onClick={onHide}
                >
                    <HugeiconsIcon icon={SidebarLeft01Icon} />
                </Button>
            </ChatHistoryActions>
            <ChatHistoryLabel icon={PinIcon} first>
                {t('Pinned')}
            </ChatHistoryLabel>
            <ChatHistoryItem pinned>{t('Weekly report cleanup')}</ChatHistoryItem>
            <ChatHistoryLabel>{t('Today')}</ChatHistoryLabel>
            <ChatHistoryItem current>{current}</ChatHistoryItem>
            <ChatHistoryItem>{t('Merge the contract PDFs')}</ChatHistoryItem>
            <ChatHistoryLabel>{t('Yesterday')}</ChatHistoryLabel>
            <ChatHistoryItem>{t('Why is this JSON invalid?')}</ChatHistoryItem>
            <ChatHistoryItem>{t('Make an invoice for Acme')}</ChatHistoryItem>
        </ChatHistory>
    );
}

export { AiBar, AiChatList, AiDock };
