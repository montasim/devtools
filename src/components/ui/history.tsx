import {
    File01Icon,
    HistoryIcon,
    PencilEdit02Icon,
    SlidersHorizontalIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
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
import { choiceName, fieldName } from '@/components/ui/tool-settings';
import type { ToolHistory } from '@/hooks/use-value-steps';
import {
    historyEntry,
    historyGroups,
    historyStamp,
    historyTime,
    type HistoryEntry,
} from '@/lib/tool-history';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

function detailText({ detail, field, isOwnWords }: HistoryEntry) {
    if (isOwnWords) return detail;
    return field?.k === 'choice' ? choiceName(field, detail) : t(detail);
}

function HistoryMenuItem({
    history,
    index,
    entry,
}: {
    history: ToolHistory;
    index: number;
    entry?: HistoryEntry;
}) {
    const isCurrent = index === history.current;
    const isUndone = index > history.current;
    const isPicked = ['choice', 'switch'].includes(entry?.field?.k ?? '');
    const icon = isPicked ? SlidersHorizontalIcon : PencilEdit02Icon;
    return (
        <DropdownMenuItem
            title={entry ? historyStamp(entry.at) : undefined}
            aria-current={isCurrent ? 'step' : undefined}
            onSelect={() => history.goTo(index)}
            className={cn(
                isCurrent && 'bg-secondary font-semibold',
                isUndone && 'text-muted-foreground',
            )}
        >
            <HugeiconsIcon icon={entry ? icon : File01Icon} />
            <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={cn('truncate', isUndone && 'line-through')}>
                    {entry?.field
                        ? fieldName(entry.field)
                        : t(entry?.label ?? 'Before these changes')}
                </span>
                {entry?.detail ? (
                    <span className="truncate text-xs font-normal text-muted-foreground">
                        {detailText(entry)}
                    </span>
                ) : null}
            </span>
            <span className="ps-4 text-xs font-normal text-muted-foreground tabular-nums">
                {isCurrent ? t('Now · ') : ''}
                {entry ? historyTime(entry.at) : ''}
            </span>
        </DropdownMenuItem>
    );
}

function HistoryMenuItems({ history }: { history: ToolHistory }) {
    if (!history.steps.length)
        return (
            <p className="m-0 px-2.5 py-2 text-sm whitespace-normal text-muted-foreground">
                {t('Nothing yet. Changes you make here are listed with their time.')}
            </p>
        );
    const entries = history.steps.map((step, at) =>
        historyEntry(step, at + 1, history.tool, history.fields),
    );
    return (
        <>
            <HistoryMenuItem history={history} index={0} />
            {historyGroups(entries).map((group) => (
                <Fragment key={group.day}>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                        {group.day}
                    </DropdownMenuLabel>
                    {group.entries.map((entry) => (
                        <HistoryMenuItem
                            key={entry.index}
                            history={history}
                            index={entry.index}
                            entry={entry}
                        />
                    ))}
                </Fragment>
            ))}
        </>
    );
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
                className="max-h-[min(420px,calc(var(--screen-height)*0.7))] w-[min(300px,calc(var(--screen-width)-24px))] overflow-y-auto"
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
