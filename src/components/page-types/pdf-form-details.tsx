import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import { usePdfJob } from '@/hooks/use-pdf-job';
import type { PdfMarks } from '@/hooks/use-pdf-marks';
import type { FormField as PdfField } from '@/tools/pdf/marks';
import { t } from '@/lib/language';

const fieldsOf = (json: string | undefined): PdfField[] =>
    json ? (JSON.parse(json) as PdfField[]) : [];

export function PdfFormDetails({ file, marks }: { file: File; marks: PdfMarks }) {
    const read = usePdfJob('form-fields', file);
    const fields = fieldsOf(read?.result?.table?.rows[0]?.[0]);
    const set = (name: string, value: string) =>
        marks.change({ fields: { ...marks.fields, [name]: value } });
    return (
        <InspectorSection title="Form fields">
            {read && !fields.length ? (
                <Text size="xs" tone="muted">
                    {t('This PDF has no fields to fill in.')}
                </Text>
            ) : null}
            {fields.map((field) => {
                const value = marks.fields[field.name] ?? field.value;
                if (field.kind === 'check')
                    return (
                        <Label key={field.name} kind="inline">
                            <Checkbox
                                checked={value === 'true'}
                                onCheckedChange={(next) => set(field.name, String(next === true))}
                            />
                            {field.name}
                        </Label>
                    );
                return (
                    <FormField key={field.name} label={field.name}>
                        {field.kind === 'choice' ? (
                            <Select value={value} onValueChange={(next) => set(field.name, next)}>
                                <SelectTrigger aria-label={field.name}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(field.choices ?? []).filter(Boolean).map((choice) => (
                                        <SelectItem key={choice} value={choice}>
                                            {choice}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        ) : field.long ? (
                            <Textarea
                                placeholder={t('What to write here')}
                                aria-label={field.name}
                                value={value}
                                onChange={(event) => set(field.name, event.target.value)}
                            />
                        ) : (
                            <Input
                                width="full"
                                placeholder={t('What to write here')}
                                aria-label={field.name}
                                value={value}
                                onChange={(event) => set(field.name, event.target.value)}
                            />
                        )}
                    </FormField>
                );
            })}
        </InspectorSection>
    );
}
