import {
    Download04Icon,
    File01Icon,
    HistoryIcon,
    PencilEdit02Icon,
    PlayIcon,
    SlidersHorizontalIcon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ToolHistory } from '@/hooks/use-tool-history';
import {
    historyGroups,
    historyStamp,
    historyTime,
    type HistoryEntry,
    type HistoryKind,
} from '@/lib/tool-history';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

const KIND_ICONS: Record<HistoryKind, IconSvgElement> = {
    open: File01Icon,
    edit: PencilEdit02Icon,
    setting: SlidersHorizontalIcon,
    run: PlayIcon,
    export: Download04Icon,
    ai: SparklesIcon,
};

function entryState(history: ToolHistory, entry: HistoryEntry) {
    const index = history.entries.indexOf(entry);
    return { index, current: index === history.current, undone: index > history.current };
}

function HistoryMenuItems({ history }: { history: ToolHistory }) {
    if (!history.entries.length)
        return (
            <p className="m-0 px-2.5 py-2 text-sm whitespace-normal text-muted-foreground">
                {t('Nothing yet. Changes you make here are listed with their time.')}
            </p>
        );
    return historyGroups(history.entries).map((group, groupIndex) => (
        <Fragment key={group.day}>
            {groupIndex > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                {group.day}
            </DropdownMenuLabel>
            {group.entries.map((entry) => {
                const state = entryState(history, entry);
                return (
                    <DropdownMenuItem
                        key={entry.id}
                        title={historyStamp(entry.at)}
                        aria-current={state.current ? 'step' : undefined}
                        onSelect={() => history.jump(state.index)}
                        className={cn(
                            'gap-2 whitespace-nowrap',
                            state.current && 'bg-secondary font-semibold',
                            state.undone && 'text-muted-foreground',
                        )}
                    >
                        <HugeiconsIcon icon={KIND_ICONS[entry.kind]} />
                        <span className={cn('flex-1', state.undone && 'line-through')}>
                            {t(entry.label)}
                        </span>
                        <span className="ps-4 text-xs font-normal text-muted-foreground tabular-nums">
                            {state.current ? t('Now · ') : ''}
                            {historyTime(entry.at)}
                        </span>
                    </DropdownMenuItem>
                );
            })}
        </Fragment>
    ));
}

function HistoryMenu({ history, compact }: { history: ToolHistory; compact?: boolean }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size={compact ? 'icon' : 'default'}
                    aria-label={compact ? t('History') : undefined}
                >
                    <HugeiconsIcon icon={HistoryIcon} />
                    {compact ? null : t('History')}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="max-h-[min(420px,calc(var(--screen-height)*0.7))] w-auto min-w-64 overflow-y-auto"
            >
                <HistoryMenuItems history={history} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function HistorySection({ history }: { history: ToolHistory }) {
    return (
        <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center gap-2 [&_svg]:size-4">
                <HugeiconsIcon icon={HistoryIcon} />
                {t('History')}
            </DropdownMenuLabel>
            <HistoryMenuItems history={history} />
        </>
    );
}

type ChangeEntry = {
    id: string;
    at: Date;
    label: string;
    detail: string;
    undo: string;
    onUndo: () => void;
};

function ChangeHistoryMenu({ entries }: { entries: ChangeEntry[] }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button>
                    <HugeiconsIcon icon={HistoryIcon} />
                    {t('History')}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="max-h-[min(420px,calc(var(--screen-height)*0.7))] w-[min(360px,calc(var(--screen-width)-24px))] overflow-y-auto"
            >
                <p className="m-0 px-2.5 py-2 text-xs whitespace-normal text-muted-foreground">
                    {entries.length
                        ? t('Choose a change to put the old value back.')
                        : t('Nothing yet. Each setting you change is listed here with its time.')}
                </p>
                {historyGroups(entries).map((group) => (
                    <Fragment key={group.day}>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                            {group.day}
                        </DropdownMenuLabel>
                        {group.entries.map((entry) => (
                            <DropdownMenuItem
                                key={entry.id}
                                aria-label={t('{{a}}. Changed {{b}}', {
                                    a: entry.undo,
                                    b: historyStamp(entry.at),
                                })}
                                title={historyStamp(entry.at)}
                                onSelect={entry.onUndo}
                            >
                                <HugeiconsIcon icon={SlidersHorizontalIcon} />
                                <span className="grid min-w-0 flex-1 gap-0.5">
                                    <span>{t(entry.label)}</span>
                                    <span className="text-xs text-muted-foreground">
                                        {t(entry.detail)}
                                    </span>
                                </span>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {historyTime(entry.at)}
                                </span>
                            </DropdownMenuItem>
                        ))}
                    </Fragment>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export { ChangeHistoryMenu, HistoryMenu, HistorySection };
