import { Fragment } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { t, tMeaning } from '@/lib/language';

function PermissionGrid({
    rows,
    columns,
    checked,
    onToggle,
}: {
    rows: string[];
    columns: string[];
    checked: boolean[][];
    onToggle: (row: number, column: number, on: boolean) => void;
}) {
    return (
        <div
            role="group"
            aria-label={t('Permissions')}
            className="grid grid-cols-[auto_repeat(3,minmax(56px,auto))] items-center justify-start gap-x-4 gap-y-2 rounded-lg border border-border bg-canvas p-3"
        >
            <span />
            {columns.map((column) => (
                <span key={column} className="text-xs font-semibold text-muted-foreground">
                    {tMeaning(column, 'permission')}
                </span>
            ))}
            {rows.map((row, r) => (
                <Fragment key={row}>
                    <span className="text-muted-foreground">{t(row)}</span>
                    {columns.map((column, c) => (
                        <Checkbox
                            key={column}
                            aria-label={`${t(row)}: ${tMeaning(column, 'permission')}`}
                            checked={checked[r]?.[c] ?? false}
                            onCheckedChange={(on) => onToggle(r, c, on === true)}
                        />
                    ))}
                </Fragment>
            ))}
        </div>
    );
}

export { PermissionGrid };
