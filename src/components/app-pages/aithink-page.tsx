import {
    ArrowDataTransferHorizontalIcon,
    ArrowDown01Icon,
    ArrowRight02Icon,
    ArrowUp01Icon,
    CancelCircleIcon,
    ChatBotIcon,
    CheckmarkCircle02Icon,
    CpuIcon,
    File01Icon,
    HistoryIcon,
    Image01Icon,
    MoreHorizontalIcon,
    PlayIcon,
    Search01Icon,
    SlidersHorizontalIcon,
    SparklesIcon,
    SplitIcon,
    ThumbsDownIcon,
    ThumbsUpIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ChatThread, chatMessage } from '@/components/app-pages/chat-thread';
import { AppShell } from '@/components/shell/app-shell';
import type { StoredMessage } from '@/stores/chats';
import { Button } from '@/components/ui/button';
import {
    ChatBubble,
    ChatCard,
    ChatChoice,
    ChatComposer,
    ChatFileChip,
    ChatHeader,
    ChatLayout,
    ChatScore,
    ChatSetting,
    ChatShimmer,
    ChatStep,
    ChatText,
    ChatThink,
    ChatThinkSpinner,
    ChatTitle,
    ChatToolIcon,
} from '@/components/ui/chat';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { openAssistant } from '@/lib/share-actions';

const TRACES = {
    match: {
        request: 'Make this photo smaller so I can email it, under 1 MB',
        file: 'IMG_0160.png',
        time: '0.4 s',
        attached:
            'IMG_0160.png · PNG · 3.2 MB, so only the 54 actions that take an image are in the running.',
        scores: [
            { name: 'Compress image', score: 0.82, example: 'shrink a photo to send by email' },
            { name: 'Resize image', score: 0.68 },
            { name: 'Convert format', score: 0.57 },
            { name: 'Remove metadata', score: 0.31 },
        ],
    },
    choose: {
        request: 'Make it fit for Instagram',
        file: 'IMG_0160.png',
        time: '0.3 s',
        attached: 'IMG_0160.png · PNG · 1290 × 2796',
        scores: [
            {
                name: 'Social platform presets',
                score: 0.71,
                example: 'resize this for an Instagram post',
            },
            { name: 'Image resizer', score: 0.7 },
            { name: 'Image cropper', score: 0.64 },
        ],
    },
    none: {
        request: 'Write a polite email to send with this contract',
        file: 'contract.pdf',
        time: '0.3 s',
        attached: 'contract.pdf · 4 pages',
        scores: [
            {
                name: 'Something DevTools doesn’t do: write an email',
                score: 0.74,
                example: 'draft an email',
            },
            { name: 'Email reader', score: 0.41 },
            { name: 'Compress PDF', score: 0.22 },
        ],
    },
};

const CHOICES = [
    ['Social platform presets', 'Instagram post 1080 × 1350, crops to fit'],
    ['Image resizer', 'Any size, keeps the whole picture'],
    ['Image cropper', 'Pick the part to keep'],
];

const TOOL_IDS: Record<string, string> = {
    'Image resizer': 'image-resizer',
    'Image cropper': 'image-cropper',
};

export default function AithinkPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [verdict, setVerdict] = useState<'right' | 'wrong' | null>(null);
    const openTool = (toolId: string) =>
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    const kind = state === 'choose' ? 'choose' : state === 'none' ? 'none' : 'match';
    const trace = TRACES[kind];
    const live = state === 'thinking';
    const open = state === 'open' || state === 'choose' || state === 'none';
    const steps = kind === 'match' ? 6 : kind === 'choose' ? 5 : 4;
    const [sent, setSent] = useState<StoredMessage[]>([]);
    return (
        <AppShell toolName="AI workspace · How it decided" page="AI workspace">
            {(size) => {
                const phone = size === 'phone';
                return (
                    <ChatLayout kind="page">
                        <ChatLayout kind="main">
                            <ChatHeader>
                                {phone ? (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Chats"
                                        onClick={() => void navigate({ to: '/ai' })}
                                    >
                                        <HugeiconsIcon icon={HistoryIcon} />
                                    </Button>
                                ) : null}
                                <ChatTitle overflow="ellipsis">{trace.request}</ChatTitle>
                                <ChatText kind="spacer" />
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="sm" aria-label="More">
                                            <HugeiconsIcon icon={MoreHorizontalIcon} />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" fit>
                                        <DropdownMenuItem
                                            onSelect={() =>
                                                void navigator.clipboard.writeText(trace.request)
                                            }
                                        >
                                            Copy the request
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onSelect={() => void navigate({ to: '/ai' })}
                                        >
                                            Open the AI workspace
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </ChatHeader>
                            <ChatLayout kind={phone ? 'messages-phone' : 'messages'}>
                                <ChatBubble text={trace.request}>
                                    <ChatFileChip
                                        icon={kind === 'none' ? File01Icon : Image01Icon}
                                        spaced
                                    >
                                        {trace.file}
                                    </ChatFileChip>
                                </ChatBubble>
                                {live ? (
                                    <ChatThink
                                        open
                                        header={
                                            <>
                                                <ChatThinkSpinner />
                                                <ChatShimmer>
                                                    Matching your request by meaning…
                                                </ChatShimmer>
                                            </>
                                        }
                                    >
                                        <ChatStep icon={Search01Icon} title="Read your request">
                                            “{trace.request}”
                                        </ChatStep>
                                        <ChatStep
                                            icon={Image01Icon}
                                            title="Looked at what you attached"
                                        >
                                            {trace.attached}
                                        </ChatStep>
                                        <ChatStep
                                            icon={Search01Icon}
                                            title="Matched it by meaning"
                                            working
                                        />
                                    </ChatThink>
                                ) : (
                                    <ChatThink
                                        open={open}
                                        header={
                                            <>
                                                <HugeiconsIcon icon={SparklesIcon} />
                                                <ChatText>Decided in {trace.time}</ChatText>
                                                <ChatText kind="muted">
                                                    {open
                                                        ? '· on this device'
                                                        : `· ${steps} steps · on this device`}
                                                </ChatText>
                                                <ChatText kind="spacer" />
                                                <HugeiconsIcon
                                                    icon={open ? ArrowUp01Icon : ArrowDown01Icon}
                                                />
                                            </>
                                        }
                                        footer={
                                            open ? (
                                                <>
                                                    <HugeiconsIcon icon={CpuIcon} />
                                                    <ChatText kind="spacer">
                                                        Search by meaning · all-MiniLM-L6-v2 ·
                                                        nothing you typed left this device
                                                    </ChatText>
                                                    {phone ? null : (
                                                        <ChatText>
                                                            {verdict
                                                                ? 'Thanks, remembered'
                                                                : 'Right tool?'}
                                                        </ChatText>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        aria-label="Right tool"
                                                        aria-pressed={verdict === 'right'}
                                                        onClick={() => setVerdict('right')}
                                                    >
                                                        <HugeiconsIcon icon={ThumbsUpIcon} />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        aria-label="Wrong tool"
                                                        aria-pressed={verdict === 'wrong'}
                                                        onClick={() => setVerdict('wrong')}
                                                    >
                                                        <HugeiconsIcon icon={ThumbsDownIcon} />
                                                    </Button>
                                                </>
                                            ) : undefined
                                        }
                                    >
                                        <ChatStep icon={Search01Icon} title="Read your request">
                                            “{trace.request}”
                                        </ChatStep>
                                        <ChatStep
                                            icon={kind === 'none' ? File01Icon : Image01Icon}
                                            title="Looked at what you attached"
                                        >
                                            {trace.attached}
                                        </ChatStep>
                                        <ChatStep icon={Search01Icon} title="Matched it by meaning">
                                            {trace.scores.map((score, index) => (
                                                <ChatScore
                                                    key={score.name}
                                                    {...score}
                                                    best={index === 0}
                                                />
                                            ))}
                                        </ChatStep>
                                        {kind === 'none' ? null : (
                                            <ChatStep
                                                icon={HistoryIcon}
                                                title="Checked your past choices"
                                            >
                                                {kind === 'match'
                                                    ? 'You picked Compress image for “make it smaller” on 2 Dec, so it stays first.'
                                                    : 'No past choices for a request like this.'}
                                            </ChatStep>
                                        )}
                                        {kind === 'match' ? (
                                            <>
                                                <ChatStep
                                                    icon={CheckmarkCircle02Icon}
                                                    title="Decided: Compress image"
                                                >
                                                    It scores 0.82, above the 0.60 a proposal needs,
                                                    and leads the next by 0.14 (0.02 is enough), so
                                                    it’s proposed instead of asking.
                                                </ChatStep>
                                                <ChatStep
                                                    icon={SlidersHorizontalIcon}
                                                    title="Read the settings from your words"
                                                >
                                                    <ChatSetting
                                                        words="“under 1 MB”"
                                                        arrow={ArrowRight02Icon}
                                                    >
                                                        <ChatText kind="strong">
                                                            Target size · 1 MB
                                                        </ChatText>
                                                    </ChatSetting>
                                                    <ChatSetting
                                                        words="“email”"
                                                        arrow={ArrowRight02Icon}
                                                    >
                                                        <ChatText kind="muted">
                                                            no setting; left at the tool’s defaults
                                                        </ChatText>
                                                    </ChatSetting>
                                                </ChatStep>
                                            </>
                                        ) : kind === 'choose' ? (
                                            <ChatStep
                                                icon={SplitIcon}
                                                title="Too close to pick for you"
                                            >
                                                Both score above 0.60, but they’re only 0.01 apart
                                                (a proposal needs a 0.02 lead), so you choose. Your
                                                pick is remembered for next time.
                                            </ChatStep>
                                        ) : (
                                            <ChatStep
                                                icon={CancelCircleIcon}
                                                title="Not something DevTools does"
                                            >
                                                Writing text scores 0.74, above the 0.55 this needs
                                                and ahead of the best tool (0.41), so it says so
                                                instead of proposing a wrong one.
                                            </ChatStep>
                                        )}
                                    </ChatThink>
                                )}
                                {live ? null : kind === 'match' ? (
                                    <ChatCard>
                                        <ChatLayout kind="row-wide">
                                            <ChatToolIcon icon={Image01Icon} hue="#21804f" />
                                            <ChatLayout kind="detail">
                                                <ChatText kind="strong">Compress image</ChatText>
                                                <ChatText kind="muted-sm">
                                                    Target size 1 MB · keeps the size in pixels
                                                </ChatText>
                                            </ChatLayout>
                                            <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={() => openTool('image-compressor')}
                                            >
                                                <HugeiconsIcon icon={PlayIcon} />
                                                Run
                                            </Button>
                                        </ChatLayout>
                                        <ChatLayout kind="actions">
                                            <Button
                                                size="sm"
                                                onClick={() => openTool('image-compressor')}
                                            >
                                                <HugeiconsIcon icon={SlidersHorizontalIcon} />
                                                Settings
                                            </Button>
                                            <Button
                                                size="sm"
                                                onClick={() =>
                                                    void navigate({
                                                        to: '/design/pages/$pageId',
                                                        params: { pageId: 'aithink' },
                                                        search: { state: 'choose' },
                                                    })
                                                }
                                            >
                                                <HugeiconsIcon
                                                    icon={ArrowDataTransferHorizontalIcon}
                                                />
                                                Another tool
                                            </Button>
                                        </ChatLayout>
                                    </ChatCard>
                                ) : kind === 'choose' ? (
                                    <ChatCard>
                                        <ChatText kind="strong">Which one?</ChatText>
                                        <ChatText kind="muted-sm">
                                            They’re close; pick the one you mean.
                                        </ChatText>
                                        {CHOICES.map(([title, detail], index) => (
                                            <ChatChoice
                                                key={title}
                                                title={title}
                                                detail={detail}
                                                current={index === 0}
                                                onSelect={() =>
                                                    openTool(TOOL_IDS[title] ?? 'image-resizer')
                                                }
                                            />
                                        ))}
                                    </ChatCard>
                                ) : (
                                    <ChatCard>
                                        <ChatText kind="strong">
                                            DevTools doesn’t write emails
                                        </ChatText>
                                        <ChatText kind="muted-sm">
                                            It works on your files and text with tools. For the
                                            email, Work with ChatGPT, Claude or Gemini takes the
                                            contract’s text with it.
                                        </ChatText>
                                        <ChatLayout kind="actions">
                                            <Button
                                                size="sm"
                                                onClick={() =>
                                                    openAssistant('Claude', trace.request, '')
                                                }
                                            >
                                                <HugeiconsIcon icon={ChatBotIcon} />
                                                Work with Claude
                                            </Button>
                                            <Button
                                                size="sm"
                                                onClick={() => openTool('email-reader')}
                                            >
                                                <HugeiconsIcon icon={File01Icon} />
                                                Open in Email reader
                                            </Button>
                                        </ChatLayout>
                                    </ChatCard>
                                )}
                                <ChatThread messages={sent} />
                            </ChatLayout>
                            <ChatComposer
                                width={phone ? 'phone' : 'centered'}
                                placeholder="Say what to do next…"
                                onSend={(text, files) =>
                                    setSent((all) => [...all, chatMessage(text, files)])
                                }
                            />
                        </ChatLayout>
                    </ChatLayout>
                );
            }}
        </AppShell>
    );
}
