import { InformationCircleIcon, LinkSquare02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Badge } from '@/components/ui/badge';
import { CopyButton } from '@/components/ui/code';
import { t } from '@/lib/language';
import type { ReferenceEntry } from '@/lib/reference';
import { checkedOn } from '@/lib/reference';
import { cn } from '@/lib/utils';

const CELL = 'border-b border-border px-2.5 py-3 text-start align-top first:ps-5 last:pe-5';

function EntryName({ entry }: { entry: ReferenceEntry }) {
    return (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <a
                href={entry.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1.5 rounded-sm font-semibold text-primary-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary phone:min-h-9"
            >
                <bdi className="wrap-anywhere">{entry.name}</bdi>
                <HugeiconsIcon icon={LinkSquare02Icon} className="size-3.5 flex-none" />
            </a>
            {entry.ended ? (
                <Badge tone="warning" size="sm">
                    {t('No free plan')}
                </Badge>
            ) : null}
        </span>
    );
}

function CellText({ text, command }: { text: string; command: boolean }) {
    if (!command) return <span className="wrap-anywhere">{t(text)}</span>;
    return (
        <span className="flex items-start gap-1">
            <code dir="ltr" className="min-w-0 flex-1 pt-px font-mono text-xs wrap-anywhere">
                {text}
            </code>
            <span className="-my-1 flex-none phone:-my-2">
                <CopyButton iconOnly text={text} label={t('Copy {{a}}', { a: text })} />
            </span>
        </span>
    );
}

const commandAt = (commands: boolean | undefined, index: number) =>
    Boolean(commands) && index === 1;

function ReferenceTable({
    label,
    columns,
    entries,
    commands,
    stacked,
}: {
    label: string;
    columns: string[];
    entries: ReferenceEntry[];
    commands?: boolean;
    stacked?: boolean;
}) {
    if (stacked)
        return (
            <ul aria-label={t(label)} className="m-0 grid list-none p-0">
                {entries.map((entry) => (
                    <li
                        key={entry.name}
                        className="grid gap-2 border-b border-border px-5 py-4 text-sm"
                    >
                        <EntryName entry={entry} />
                        <dl className="m-0 grid gap-2">
                            {entry.cells.map((text, index) => (
                                <div key={columns[index]} className="grid gap-0.5">
                                    <dt className="text-xs text-muted-foreground">
                                        {t(columns[index])}
                                    </dt>
                                    <dd className="m-0">
                                        <CellText
                                            text={text}
                                            command={commandAt(commands, index)}
                                        />
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <span className="text-xs text-muted-foreground">
                            {t('Checked {{a}}', { a: checkedOn(entry.checked) })}
                        </span>
                    </li>
                ))}
            </ul>
        );
    return (
        <table
            aria-label={t(label)}
            className="w-full table-fixed border-collapse text-sm leading-normal"
        >
            <thead>
                <tr className="bg-secondary">
                    <th scope="col" className={`${CELL} w-[19%] font-semibold`}>
                        {t('Name')}
                    </th>
                    {columns.map((column) => (
                        <th key={column} scope="col" className={`${CELL} font-semibold`}>
                            {t(column)}
                        </th>
                    ))}
                    <th scope="col" className={`${CELL} w-[122px] font-semibold`}>
                        {t('Checked')}
                    </th>
                </tr>
            </thead>
            <tbody>
                {entries.map((entry) => (
                    <tr key={entry.name}>
                        <th scope="row" className={`${CELL} font-normal`}>
                            <EntryName entry={entry} />
                        </th>
                        {entry.cells.map((text, index) => (
                            <td key={columns[index]} className={CELL}>
                                <CellText text={text} command={commandAt(commands, index)} />
                            </td>
                        ))}
                        <td className={`${CELL} text-muted-foreground`}>
                            {checkedOn(entry.checked)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function ReferenceNote({ inset, children }: { inset?: boolean; children: string }) {
    return (
        <p
            className={cn(
                'm-0 flex items-start gap-1.5 text-xs text-muted-foreground',
                inset && 'px-5 pt-4 pb-6',
            )}
        >
            <HugeiconsIcon icon={InformationCircleIcon} className="size-[17px] flex-none" />
            {t(children)}
        </p>
    );
}

export { ReferenceNote, ReferenceTable };
