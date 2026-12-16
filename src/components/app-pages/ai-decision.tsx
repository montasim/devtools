import {
    ArrowDown01Icon,
    ArrowRight02Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    CpuIcon,
    HistoryIcon,
    Image01Icon,
    Search01Icon,
    SlidersHorizontalIcon,
    SparklesIcon,
    ThumbsDownIcon,
    ThumbsUpIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState, type ReactNode } from 'react';

import { useSettings } from '@/components/app-pages/settings-data';
import { Button } from '@/components/ui/button';
import {
    ChatScore,
    ChatSetting,
    ChatShimmer,
    ChatStep,
    ChatText,
    ChatThink,
    ChatThinkSpinner,
} from '@/components/ui/chat';

export type DecisionTrace = {
    request: string;
    time: string;
    attached: string;
    scores: { name: string; score: number; example?: string }[];
    past: string;
    decided: { title: string; why: string };
    settings: { words: string; value: string }[];
};

const STEP_MS = 550;
const STEP_COUNT = 6;
const STEP_TITLES = [
    'Read your request',
    'Look at what you attached',
    'Match it by meaning',
    'Check your past choices',
    'Decide',
    'Read the settings from your words',
];
const SHOW_KEY = 'AI workspace: Show how it decided';

export function AiDecision({
    trace,
    live,
    hidden,
    children,
}: {
    trace: DecisionTrace;
    live?: boolean;
    hidden?: boolean;
    children: ReactNode;
}) {
    const settings = useSettings();
    const show = String(settings.get(SHOW_KEY) ?? 'Folded');
    const [shown, setShown] = useState(live ? 1 : STEP_COUNT + 1);
    const [open, setOpen] = useState(show === 'Opened');
    const [vote, setVote] = useState<'up' | 'down' | null>(null);
    const thinking = shown <= STEP_COUNT;
    useEffect(() => {
        if (!thinking) return;
        const timer = window.setTimeout(() => setShown((count) => count + 1), STEP_MS);
        return () => window.clearTimeout(timer);
    }, [thinking, shown]);
    if (hidden || (show === 'Hidden' && !thinking)) return children;
    const expanded = thinking || open;
    const steps = [
        <ChatStep key="read" icon={Search01Icon} title="Read your request">
            “{trace.request}”
        </ChatStep>,
        <ChatStep key="attached" icon={Image01Icon} title="Looked at what you attached">
            {trace.attached}
        </ChatStep>,
        <ChatStep key="match" icon={Search01Icon} title="Matched it by meaning">
            {trace.scores.map((score, index) => (
                <ChatScore key={score.name} {...score} best={index === 0} />
            ))}
        </ChatStep>,
        <ChatStep key="past" icon={HistoryIcon} title="Checked your past choices">
            {trace.past}
        </ChatStep>,
        <ChatStep key="decided" icon={CheckmarkCircle02Icon} title={trace.decided.title}>
            {trace.decided.why}
        </ChatStep>,
        <ChatStep
            key="settings"
            icon={SlidersHorizontalIcon}
            title="Read the settings from your words"
        >
            {trace.settings.map((setting) => (
                <ChatSetting key={setting.words} words={setting.words} arrow={ArrowRight02Icon}>
                    <ChatText kind="strong">{setting.value}</ChatText>
                </ChatSetting>
            ))}
        </ChatStep>,
    ];
    return (
        <>
            <ChatThink
                open={expanded}
                onToggle={thinking ? undefined : () => setOpen(!open)}
                header={
                    thinking ? (
                        <>
                            <ChatThinkSpinner />
                            <ChatShimmer>Matching your request by meaning…</ChatShimmer>
                        </>
                    ) : (
                        <>
                            <HugeiconsIcon icon={SparklesIcon} />
                            <ChatText>Decided in {trace.time}</ChatText>
                            <ChatText kind="spacer" />
                            <HugeiconsIcon icon={open ? ArrowUp01Icon : ArrowDown01Icon} />
                        </>
                    )
                }
                footer={
                    expanded && !thinking ? (
                        <>
                            <HugeiconsIcon icon={CpuIcon} />
                            <ChatText kind="spacer">
                                Search by meaning · all-MiniLM-L6-v2 · nothing you typed left this
                                device
                            </ChatText>
                            <ChatText>{vote ? 'Thanks, noted' : 'Right tool?'}</ChatText>
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Right tool"
                                aria-pressed={vote === 'up'}
                                onClick={() => setVote('up')}
                            >
                                <HugeiconsIcon icon={ThumbsUpIcon} />
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Wrong tool"
                                aria-pressed={vote === 'down'}
                                onClick={() => setVote('down')}
                            >
                                <HugeiconsIcon icon={ThumbsDownIcon} />
                            </Button>
                        </>
                    ) : undefined
                }
            >
                {thinking
                    ? [
                          ...steps.slice(0, shown - 1),
                          <ChatStep
                              key="working"
                              icon={Search01Icon}
                              title={STEP_TITLES[shown] ?? ''}
                              working
                          />,
                      ]
                    : steps}
            </ChatThink>
            {thinking ? null : children}
        </>
    );
}
