import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    CpuIcon,
    HistoryIcon,
    Image01Icon,
    Search01Icon,
    SlidersHorizontalIcon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState, type ReactNode } from 'react';

import { useSettings } from '@/components/app-pages/settings-data';
import {
    ChatScore,
    ChatSetting,
    ChatShimmer,
    ChatStep,
    ChatText,
    ChatThink,
    ChatThinkSpinner,
} from '@/components/ui/chat';
import { tokenLabel, useTokenCount } from '@/hooks/use-token-count';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

export type DecisionTrace = {
    request: string;
    time: string;
    attached: string;
    scores: { name: string; score: number; example?: string; shown?: string }[];
    matched?: string;
    past?: string;
    decided: { title: string; why: string };
    settings: { words: string; value: string }[];
    engine?: string;
    online?: boolean;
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
    message,
    children,
}: {
    trace: DecisionTrace;
    message?: string;
    live?: boolean;
    hidden?: boolean;
    children: ReactNode;
}) {
    const settings = useSettings();
    const show = String(settings.get(SHOW_KEY) ?? 'Folded');
    const [shown, setShown] = useState(live ? 1 : STEP_COUNT + 1);
    const [open, setOpen] = useState(show === 'Opened');
    const thinking = shown <= STEP_COUNT;
    const tokens = tokenLabel(useTokenCount(hidden ? '' : (message ?? trace.request)));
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
        trace.scores.length ? (
            <ChatStep
                key="match"
                icon={Search01Icon}
                title={trace.matched ?? 'Matched it by meaning'}
            >
                {trace.scores.map((score, index) => (
                    <ChatScore key={score.name} {...score} best={index === 0} />
                ))}
            </ChatStep>
        ) : null,
        trace.past ? (
            <ChatStep key="past" icon={HistoryIcon} title="Checked your past choices">
                {trace.past}
            </ChatStep>
        ) : null,
        <ChatStep key="decided" icon={CheckmarkCircle02Icon} title={trace.decided.title}>
            {trace.decided.why}
        </ChatStep>,
        <ChatStep
            key="settings"
            icon={SlidersHorizontalIcon}
            title="Read the settings from your words"
        >
            {trace.settings.length
                ? trace.settings.map((setting) => (
                      <ChatSetting
                          key={setting.words}
                          words={setting.words}
                          arrow={ArrowRight02Icon}
                      >
                          <ChatText kind="strong">{setting.value}</ChatText>
                      </ChatSetting>
                  ))
                : t('No settings in your words, so the tool’s defaults are used.')}
        </ChatStep>,
    ].filter((step) => step !== null);
    return (
        <>
            <ChatThink
                open={expanded}
                onToggle={thinking ? undefined : () => setOpen(!open)}
                header={
                    thinking ? (
                        <>
                            <ChatThinkSpinner />
                            <ChatShimmer>{t('Matching your request by meaning…')}</ChatShimmer>
                        </>
                    ) : (
                        <>
                            <HugeiconsIcon icon={SparklesIcon} />
                            <ChatText kind="nowrap">
                                {t('Decided in')} {trace.time}
                            </ChatText>
                            <ChatText kind="muted-truncate">
                                {trace.online
                                    ? t('· with online AI')
                                    : open
                                      ? t('· on this device{{a}}', { a: tokens })
                                      : t('· {{a}} steps · on this device{{b}}', {
                                            a: steps.length,
                                            b: tokens,
                                        })}
                            </ChatText>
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
                                {trace.engine ??
                                    t(
                                        'Search by meaning · all-MiniLM-L6-v2 · nothing you typed left this device',
                                    )}
                            </ChatText>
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
