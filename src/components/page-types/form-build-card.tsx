import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    Copy01Icon,
    Delete02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { FormFieldSketch } from '@/components/page-types/form-field-sketch';
import { Button } from '@/components/ui/button';
import { FormCard } from '@/components/ui/form-canvas';
import type { FormDraft } from '@/hooks/use-form-draft';
import { TYPE_NAMES, type FormFieldDef } from '@/lib/form-fields';
import { t } from '@/lib/language';

export function FormBuildCard({
    field,
    index,
    draft,
    onOpen,
}: {
    field: FormFieldDef;
    index: number;
    draft: FormDraft;
    onOpen: (id: string) => void;
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: field.id });
    const selected = draft.selected?.id === field.id;
    const last = draft.form.fields.length - 1;
    const actions = [
        {
            label: 'Move up',
            icon: ArrowUp01Icon,
            off: index === 0,
            run: () => draft.move(index, index - 1),
        },
        {
            label: 'Move down',
            icon: ArrowDown01Icon,
            off: index === last,
            run: () => draft.move(index, index + 1),
        },
        {
            label: 'Duplicate',
            icon: Copy01Icon,
            off: draft.full,
            run: () => draft.duplicate(field.id),
        },
        { label: 'Delete', icon: Delete02Icon, off: false, run: () => draft.remove(field.id) },
    ];
    return (
        <FormCard
            ref={setNodeRef}
            place={{
                transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
                transition,
            }}
            label={field.label.trim() || TYPE_NAMES[field.type]}
            selected={selected}
            dragging={isDragging}
            handle={{ ...attributes, ...listeners, ref: setActivatorNodeRef }}
            grab={{ ...listeners, onKeyDown: undefined }}
            onSelect={() => onOpen(field.id)}
            actions={
                selected && !isDragging
                    ? actions.map((action) => (
                          <Button
                              key={action.label}
                              variant="ghost"
                              size="mini"
                              aria-label={t(action.label)}
                              disabled={action.off}
                              onClick={action.run}
                          >
                              <HugeiconsIcon icon={action.icon} />
                          </Button>
                      ))
                    : null
            }
        >
            <FormFieldSketch field={field} />
        </FormCard>
    );
}
