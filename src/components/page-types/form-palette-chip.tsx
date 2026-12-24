import { useDraggable } from '@dnd-kit/core';

import { PaletteItem } from '@/components/ui/form-canvas';
import { TYPE_NAMES, type FieldType } from '@/lib/form-fields';
import { TYPE_ICONS } from '@/lib/form-icons';

export function FormPaletteChip({
    type,
    disabled,
    onAdd,
}: {
    type: FieldType;
    disabled: boolean;
    onAdd: () => void;
}) {
    const { setNodeRef, listeners } = useDraggable({ id: `new-${type}`, data: { type }, disabled });
    return (
        <PaletteItem
            {...listeners}
            onKeyDown={undefined}
            ref={setNodeRef}
            icon={TYPE_ICONS[type]}
            label={TYPE_NAMES[type]}
            disabled={disabled}
            onClick={onAdd}
        />
    );
}
