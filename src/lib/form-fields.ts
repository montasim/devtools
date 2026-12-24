import { z } from 'zod';

export const FORM_TOOL = 'form-builder';
export const FORM_SHEET = 'form-sheet';

export const FIELD_TYPES = [
    'text',
    'long-text',
    'email',
    'phone',
    'website',
    'number',
    'date',
    'time',
    'dropdown',
    'single-choice',
    'multiple-choice',
    'checkbox',
    'section',
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const TYPE_NAMES: Record<FieldType, string> = {
    text: 'Short text',
    'long-text': 'Long text',
    email: 'Email',
    phone: 'Phone',
    website: 'Website',
    number: 'Number',
    date: 'Date',
    time: 'Time',
    dropdown: 'Dropdown',
    'single-choice': 'Single choice',
    'multiple-choice': 'Multiple choice',
    checkbox: 'Checkbox',
    section: 'Section',
};

export const formFieldSchema = z.object({
    id: z.string().max(40).default(''),
    type: z.enum(FIELD_TYPES),
    label: z.string().max(300).default(''),
    name: z.string().max(60).default(''),
    hint: z.string().max(500).default(''),
    placeholder: z.string().max(200).default(''),
    required: z.boolean().default(false),
    min: z.number().optional(),
    max: z.number().optional(),
    options: z.array(z.string().max(200)).max(200).default([]),
});

export type FormFieldDef = z.infer<typeof formFieldSchema>;

export type FormDesign = {
    title: string;
    submit: string;
    action: string;
    fields: FormFieldDef[];
};

export const FIELD_LIMIT = 200;

export const hasOptions = (type: FieldType) =>
    type === 'dropdown' || type === 'single-choice' || type === 'multiple-choice';

export const hasLength = (type: FieldType) => type === 'text' || type === 'long-text';

export const hasPlaceholder = (type: FieldType) =>
    hasLength(type) || ['email', 'phone', 'website', 'number'].includes(type);

export const hasAnswer = (field: FormFieldDef) => field.type !== 'section';

export const optionsIn = (field: FormFieldDef) =>
    field.options.map((option) => option.trim()).filter(Boolean);

function freeId(taken: Set<string>) {
    let next = taken.size + 1;
    while (taken.has(`f${next}`)) next += 1;
    return `f${next}`;
}

export function withIds(fields: FormFieldDef[]) {
    const taken = new Set<string>();
    return fields.map((field) => {
        const id = field.id && !taken.has(field.id) ? field.id : freeId(taken);
        taken.add(id);
        return { ...field, id };
    });
}

export function readFields(value: unknown): FormFieldDef[] {
    let list = value;
    if (typeof value === 'string')
        try {
            list = JSON.parse(value) as unknown;
        } catch {
            return [];
        }
    if (!Array.isArray(list)) return [];
    return withIds(
        list
            .slice(0, FIELD_LIMIT)
            .map((item) => formFieldSchema.safeParse(item))
            .flatMap((read) => (read.success ? [read.data] : [])),
    );
}

export function newField(type: FieldType, fields: FormFieldDef[]): FormFieldDef {
    return formFieldSchema.parse({
        id: freeId(new Set(fields.map((field) => field.id))),
        type,
        label: type === 'section' ? 'New section' : TYPE_NAMES[type],
        options: hasOptions(type) ? ['Option 1', 'Option 2'] : [],
    });
}

export const clampField = (field: FormFieldDef): FormFieldDef => ({
    ...field,
    label: field.label.slice(0, 300),
    name: field.name.slice(0, 60),
    hint: field.hint.slice(0, 500),
    placeholder: field.placeholder.slice(0, 200),
    options: field.options.slice(0, 200).map((option) => option.slice(0, 200)),
});

export const insertAt = (fields: FormFieldDef[], field: FormFieldDef, at: number) => [
    ...fields.slice(0, at),
    field,
    ...fields.slice(at),
];

export function moveTo(fields: FormFieldDef[], from: number, to: number) {
    const moved = fields[from];
    if (!moved || to < 0 || to >= fields.length) return fields;
    return insertAt(
        fields.filter((_, index) => index !== from),
        moved,
        to,
    );
}

const slug = (label: string) =>
    label
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^[^a-z]+|_+$/g, '')
        .slice(0, 40)
        .replace(/_+$/, '');

export function answerNames(fields: FormFieldDef[]): Record<string, string> {
    const taken = new Set(fields.map((field) => field.name.trim()).filter(Boolean));
    const names: Record<string, string> = {};
    for (const field of fields.filter(hasAnswer)) {
        const typed = field.name.trim();
        if (typed) {
            names[field.id] = typed;
            continue;
        }
        const base = slug(field.label) || 'field';
        let name = base;
        for (let count = 2; taken.has(name); count += 1) name = `${base}_${count}`;
        taken.add(name);
        names[field.id] = name;
    }
    return names;
}

export const NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

export const nameProblem = (name: string) =>
    !name.trim() || NAME_PATTERN.test(name.trim())
        ? undefined
        : 'Start with a letter, then letters, digits or _';

export const actionProblem = (action: string) =>
    !action.trim() || /^(?:https?:\/\/[^\s/]|\/(?!\/))\S*$/i.test(action.trim())
        ? undefined
        : 'Use an https:// address or a path such as /contact';

export type FormProblem = { title: string; detail: string; id?: string };

const firstRepeat = (list: string[]) => list.find((item, index) => list.indexOf(item) !== index);

export function formProblem({ fields, action }: FormDesign): FormProblem | undefined {
    if (!fields.some(hasAnswer))
        return {
            title: 'Add a field',
            detail: 'A form needs at least one field people can fill in.',
        };
    for (const [index, field] of fields.entries()) {
        const { id } = field;
        const label = field.label.trim();
        if (!label)
            return {
                id,
                title: `Field ${index + 1} needs a label`,
                detail: 'Type the question or name people see in Label.',
            };
        if (hasOptions(field.type)) {
            const options = optionsIn(field);
            if (!options.length)
                return {
                    id,
                    title: `“${label}” needs a choice`,
                    detail: 'Type one choice on each line in Choices.',
                };
            const repeated = firstRepeat(options);
            if (repeated)
                return {
                    id,
                    title: `“${label}” has “${repeated}” twice`,
                    detail: 'Every choice must be different.',
                };
        }
        if (
            hasLength(field.type) &&
            [field.min, field.max].some(
                (length) => length !== undefined && (length < 0 || !Number.isInteger(length)),
            )
        )
            return {
                id,
                title: `Check the length of “${label}”`,
                detail: 'Use whole numbers from 0.',
            };
        if (field.min !== undefined && field.max !== undefined && field.min > field.max)
            return {
                id,
                title: `“${label}” can’t be answered`,
                detail: 'The smallest value is larger than the largest.',
            };
        if (hasAnswer(field) && nameProblem(field.name))
            return {
                id,
                title: `“${field.name}” can’t be a name in the data`,
                detail: 'Start with a letter and use letters, digits and _.',
            };
    }
    const names = answerNames(fields);
    const repeated = firstRepeat(Object.values(names));
    if (repeated)
        return {
            id: fields.findLast((field) => names[field.id] === repeated)?.id,
            title: `Two fields are named ${repeated}`,
            detail: 'Give each its own name in the data.',
        };
    const wrong = actionProblem(action);
    return wrong ? { title: 'Check where answers go', detail: wrong } : undefined;
}

const sample = (type: FieldType, extra: Partial<FormFieldDef> = {}) =>
    formFieldSchema.parse({ type, id: extra.label ?? type, label: type, ...extra });

console.assert(
    Object.values(
        answerNames([
            sample('text', { id: 'a', label: 'Full name' }),
            sample('text', { id: 'b', label: 'Full name!' }),
            sample('text', { id: 'c', label: 'আপনার নাম' }),
            sample('text', { id: 'd', label: '2nd Prénom' }),
            sample('section', { id: 'e' }),
        ]),
    ).join() === 'full_name,full_name_2,field,nd_prenom',
    'names come from labels, stay different and skip sections',
);
console.assert(
    readFields('[{"type":"text","id":"x"},{"type":"nope"},{"type":"email","id":"x"}]')
        .map((field) => field.id)
        .join() === 'x,f2',
    'saved fields that can’t be read are dropped and ids stay different',
);
console.assert(
    readFields('{bad').length === 0 && readFields(null).length === 0,
    'bad saves are empty',
);
console.assert(
    !actionProblem('/contact') &&
        !actionProblem('https://a.io/x') &&
        Boolean(actionProblem('javascript:alert(1)')) &&
        Boolean(actionProblem('//evil.io')),
    'answers only go to web addresses and paths',
);
