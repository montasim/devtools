import { useId, useState, type ComponentProps, type ReactNode } from 'react';

import { DatePick } from '@/components/ui/date-pick';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { problemIn } from '@/lib/field-rules';
import { placeholderFor } from '@/lib/placeholders';
import { cn } from '@/lib/utils';
import { valueText, type SettingField } from '@/lib/tool-settings';
import { said, t } from '@/lib/language';

type Saved = string | number;

function FieldProblem({ id, children }: { id?: string; children: ReactNode }) {
    return (
        <span
            id={id}
            role="alert"
            data-slot="field-problem"
            className="basis-full text-xs text-destructive!"
        >
            {t(children)}
        </span>
    );
}

function ValidInput({
    field,
    value,
    onSave,
    problem: known,
    needed = false,
    multiline = false,
    layout = (input) => input,
    ...props
}: {
    field: SettingField;
    value: SettingField['i'];
    onSave: (value: Saved) => void;
    problem?: string;
    needed?: boolean;
    multiline?: boolean;
    layout?: (input: ReactNode) => ReactNode;
} & Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'onBlur' | 'aria-invalid'>) {
    const id = useId();
    const [draft, setDraft] = useState(valueText(value));
    const [seen, setSeen] = useState(value);
    const [sent, setSent] = useState(value);
    const [shown, setShown] = useState(true);
    if (!Object.is(value, seen)) {
        setSeen(value);
        if (!Object.is(value, sent)) {
            setSent(value);
            setDraft(valueText(value));
        }
    }
    const problem = problemIn(field, draft) ?? (draft.trim() ? known : undefined);
    const visible = shown && problem ? problem : undefined;
    const send = (next: Saved) => {
        setSent(next);
        onSave(next);
    };
    const type = (next: string) => {
        setDraft(next);
        const wrong = problemIn(field, next);
        if (!wrong || !problem) setShown(false);
        if (field.k !== 'number') send(next);
        else if (!next.trim() || (wrong && valueText(field.i) === '')) send('');
        else if (!wrong) send(Number(next));
    };
    const shared = {
        'aria-label': props['aria-label'] ?? t(field.l),
        'aria-required': needed || undefined,
        'aria-invalid': visible ? true : undefined,
        'aria-describedby': visible ? id : undefined,
        placeholder: props.placeholder ?? placeholderFor(field),
        value: draft,
        onBlur: () => {
            setShown(true);
            if (!draft.trim()) setDraft(valueText(value));
        },
    };
    const input = (
        <Input
            tone={needed && !draft.trim() ? 'missing' : undefined}
            {...said(props)}
            {...shared}
            className={cn(props.className, field.pick && 'pe-7')}
            onChange={(event) => type(event.target.value)}
        />
    );
    return (
        <>
            {layout(
                multiline ? (
                    <Textarea rows={2} {...shared} onChange={(event) => type(event.target.value)} />
                ) : field.pick ? (
                    <DatePick
                        kind={field.pick}
                        label={shared['aria-label'].toLowerCase()}
                        value={draft}
                        onPick={type}
                    >
                        {input}
                    </DatePick>
                ) : (
                    input
                ),
            )}
            {visible ? <FieldProblem id={id}>{visible}</FieldProblem> : null}
        </>
    );
}

export { FieldProblem, ValidInput };
