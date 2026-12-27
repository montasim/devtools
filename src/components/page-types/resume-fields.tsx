import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-fields';
import { SearchSelect } from '@/components/ui/search-select';
import { ValidInput } from '@/components/ui/valid-input';
import { YES } from '@/lib/resume/model';
import type { SettingField } from '@/lib/tool-settings';
import { t } from '@/lib/language';

export function ResumeFields({
    fields,
    values,
    onChange,
}: {
    fields: SettingField[];
    values: Record<string, string>;
    onChange: (values: Record<string, string>) => void;
}) {
    const save = (key: string, value: string) => onChange({ ...values, [key]: value });
    return fields.map((field) => {
        const value = values[field.key] ?? '';
        if (field.key === 'end' && values.now === YES) return null;
        if (field.key === 'expected' && (values.now === YES || !values.end)) return null;
        if (field.k === 'switch')
            return (
                <FormField key={field.key} label={field.l} inline>
                    <Checkbox
                        aria-label={t(field.l)}
                        checked={value === YES}
                        onCheckedChange={(on) => save(field.key, on === true ? YES : '')}
                    />
                </FormField>
            );
        if (field.k === 'choice')
            return (
                <FormField key={field.key} label={field.l} inline>
                    <SearchSelect
                        label={field.l}
                        value={value || (field.c?.[0] ?? '')}
                        options={(field.c ?? []).map((one) => ({ value: one, label: t(one) }))}
                        onValueChange={(next) => save(field.key, next)}
                    />
                </FormField>
            );
        const isLong = field.k === 'multiline';
        return (
            <FormField
                key={field.key}
                label={field.l}
                inline={!isLong}
                {...(field.key === 'points' ? { hint: 'one on each line' } : {})}
            >
                <ValidInput
                    field={field}
                    value={value}
                    multiline={isLong}
                    needed={field.req === 1}
                    placeholder={t(field.ph ?? '')}
                    onSave={(next) => save(field.key, String(next).slice(0, Number(field.max)))}
                />
            </FormField>
        );
    });
}
