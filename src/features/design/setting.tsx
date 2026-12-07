import { Input } from '@/components/ui/input';
import { BarSelect } from '@/features/security/components/security-ui';
import { NumberField } from '@/features/utilities/components/kit';

import type { Field } from './specs';

export function Setting({
    field,
    value,
    set,
}: {
    field: Field;
    value: string | number;
    set: (value: string | number) => void;
}) {
    if (field.kind === 'number')
        return (
            <NumberField
                label={field.label}
                value={Number(value)}
                onChange={set}
                min={field.min}
                max={field.max}
                step={field.step}
                width="w-[5.25rem]"
            />
        );
    if (field.kind === 'choice')
        return (
            <BarSelect
                label={field.label}
                value={String(value)}
                onChange={set}
                options={field.choices.map((item) => ({ value: item, label: item }))}
            />
        );
    return (
        <label className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            {field.label}
            {field.kind === 'color' && (
                <input
                    aria-label={'Pick ' + field.label.toLowerCase()}
                    type="color"
                    className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-zinc-900"
                    value={
                        /^#[\da-f]{6}$/i.test(String(value)) ? String(value) : String(field.initial)
                    }
                    onChange={(event) => set(event.currentTarget.value)}
                />
            )}
            <Input
                aria-label={field.label}
                className={
                    field.kind === 'color'
                        ? 'h-8 w-28 font-mono text-xs'
                        : 'h-8 w-44 max-w-full text-xs'
                }
                maxLength={field.max ?? 100}
                value={String(value)}
                onChange={(event) => set(event.currentTarget.value)}
            />
        </label>
    );
}
