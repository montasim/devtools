import { useMemo, useRef, useState } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import {
    clampField,
    FIELD_LIMIT,
    FORM_TOOL,
    insertAt,
    moveTo,
    newField,
    readFields,
    withIds,
    type FieldType,
    type FormDesign,
    type FormFieldDef,
} from '@/lib/form-fields';
import { useToolValuesStore } from '@/stores/tool-values';

const TYPING_MS = 1000;
const STEPS = 100;

const textOf = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);

export function useFormDraft() {
    const hydrated = useHydrated();
    const saved = useToolValuesStore((store) => store.tools[FORM_TOOL]);
    const set = useToolValuesStore((store) => store.set);
    const [past, setPast] = useState<FormDesign[]>([]);
    const [future, setFuture] = useState<FormDesign[]>([]);
    const [selectedId, select] = useState<string>();
    const typing = useRef({ what: '', at: 0 });
    const form = useMemo<FormDesign>(() => {
        const values = hydrated ? saved : undefined;
        return {
            title: textOf(values?.title),
            submit: textOf(values?.submit, 'Submit'),
            action: textOf(values?.action),
            fields: readFields(values?.fields),
        };
    }, [hydrated, saved]);
    const write = (next: FormDesign) => {
        set(FORM_TOOL, 'title', next.title.slice(0, 200));
        set(FORM_TOOL, 'submit', next.submit.slice(0, 60));
        set(FORM_TOOL, 'action', next.action.slice(0, 2000));
        set(FORM_TOOL, 'fields', JSON.stringify(next.fields.map(clampField)));
    };
    const change = (next: Partial<FormDesign>, what = '') => {
        const now = Date.now();
        const same = what && typing.current.what === what && now - typing.current.at < TYPING_MS;
        typing.current = { what, at: now };
        if (!same) setPast((steps) => [...steps.slice(1 - STEPS), form]);
        setFuture([]);
        write({ ...form, ...next });
    };
    const step = (from: FormDesign[], keep: typeof setPast, other: typeof setFuture) => () => {
        const next = from.at(-1);
        if (!next) return;
        typing.current = { what: '', at: 0 };
        keep(from.slice(0, -1));
        other((steps) => [...steps, form]);
        write(next);
    };
    const { fields } = form;
    const full = fields.length >= FIELD_LIMIT;
    return {
        form,
        full,
        change,
        select,
        selected: fields.find((field) => field.id === selectedId),
        canUndo: past.length > 0,
        canRedo: future.length > 0,
        undo: step(past, setPast, setFuture),
        redo: step(future, setFuture, setPast),
        add: (type: FieldType, at = fields.length) => {
            if (full) return;
            const field = newField(type, fields);
            change({ fields: insertAt(fields, field, at) });
            select(field.id);
        },
        update: (id: string, next: Partial<FormFieldDef>) =>
            change(
                {
                    fields: fields.map((field) =>
                        field.id === id ? { ...field, ...next } : field,
                    ),
                },
                `${id}:${Object.keys(next).join()}`,
            ),
        move: (from: number, to: number) => {
            const moved = moveTo(fields, from, to);
            if (moved !== fields && from !== to) change({ fields: moved });
        },
        duplicate: (id: string) => {
            const at = fields.findIndex((field) => field.id === id);
            const field = fields[at];
            if (!field || full) return;
            const next = withIds([...fields, { ...field, id: '', name: '' }]);
            const copy = next.at(-1);
            if (!copy) return;
            change({ fields: insertAt(fields, copy, at + 1) });
            select(copy.id);
        },
        remove: (id: string) => {
            change({ fields: fields.filter((field) => field.id !== id) });
            select(undefined);
        },
    };
}

export type FormDraft = ReturnType<typeof useFormDraft>;
