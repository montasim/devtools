import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { BarSelect } from '@/features/security/components/security-ui';
import { NumberField } from '@/features/utilities/components/kit';

import { INSERT_DIALECTS, type InsertOptions } from './sql-insert';

export const choices = <T extends string>(options: readonly T[]) =>
    options.map((value) => ({
        value,
        label: value.charAt(0).toUpperCase() + value.slice(1).replaceAll('-', ' '),
    }));

export function DataToggle({
    label,
    value,
    set,
}: {
    label: string;
    value: boolean;
    set: (value: boolean) => void;
}) {
    return (
        <label className="flex items-center gap-1.5 text-xs">
            <Checkbox checked={value} onCheckedChange={(checked) => set(checked === true)} />{' '}
            {label}
        </label>
    );
}

export function DataField({
    label,
    value,
    set,
    placeholder,
    width = 'w-28',
}: {
    label: string;
    value: string;
    set: (value: string) => void;
    placeholder?: string;
    width?: string;
}) {
    return (
        <label className="flex min-w-0 items-center gap-2 text-xs">
            <span className="shrink-0">{label}</span>
            <Input
                aria-label={label}
                value={value}
                onChange={(event) => set(event.target.value)}
                placeholder={placeholder}
                className={'h-8 max-w-full text-xs ' + width}
                maxLength={300}
            />
        </label>
    );
}

const dialectNames = {
    postgresql: 'PostgreSQL',
    sqlite: 'SQLite',
    mysql: 'MySQL',
    sqlserver: 'SQL Server',
} as const;
const dialects = INSERT_DIALECTS.map((value) => ({
    value,
    label: dialectNames[value],
}));
export function InsertControls({
    options,
    set,
    csv = false,
}: {
    options: InsertOptions;
    set: <K extends keyof InsertOptions>(key: K, value: InsertOptions[K]) => void;
    csv?: boolean;
}) {
    return (
        <>
            <DataField
                label="Table name"
                value={options.tableName}
                set={(value) => set('tableName', value)}
            />
            <BarSelect
                label="Dialect"
                options={dialects}
                value={options.dialect}
                onChange={(value) => set('dialect', value)}
            />
            <DataToggle
                label="Create table"
                value={options.createTable}
                set={(value) => set('createTable', value)}
            />
            <NumberField
                label="Rows per statement"
                value={options.batchSize}
                min={1}
                max={1000}
                onChange={(value) => {
                    if (Number.isInteger(value) && value > 0 && value <= 1000)
                        set('batchSize', value);
                }}
            />
            {csv && (
                <>
                    <DataToggle
                        label="Infer numbers and booleans"
                        value={options.inferTypes}
                        set={(value) => set('inferTypes', value)}
                    />
                    <DataToggle
                        label="Empty cells as NULL"
                        value={options.emptyAsNull}
                        set={(value) => set('emptyAsNull', value)}
                    />
                </>
            )}
        </>
    );
}
