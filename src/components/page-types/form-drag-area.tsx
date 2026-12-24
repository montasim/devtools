import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MouseSensor,
    pointerWithin,
    TouchSensor,
    useSensor,
    useSensors,
    type Announcements,
    type CollisionDetection,
    type DragMoveEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useState, type ReactNode } from 'react';

import { PaletteItem } from '@/components/ui/form-canvas';
import { FORM_SHEET, TYPE_NAMES, type FieldType, type FormFieldDef } from '@/lib/form-fields';
import { TYPE_ICONS } from '@/lib/form-icons';

const typeOf = (data: unknown) => (data as { type?: FieldType } | undefined)?.type;

const findTarget: CollisionDetection = (args) => {
    const cards = args.droppableContainers.filter(({ id }) => id !== FORM_SHEET);
    const inSheet = pointerWithin(args).some(({ id }) => id === FORM_SHEET);
    if (typeOf(args.active.data.current) && !inSheet) return [];
    return cards.length
        ? closestCenter({ ...args, droppableContainers: cards })
        : pointerWithin(args);
};

export function FormDragArea({
    fields,
    onLift,
    onDropAt,
    onAdd,
    onMove,
    children,
}: {
    fields: FormFieldDef[];
    onLift: () => void;
    onDropAt: (at?: number) => void;
    onAdd: (type: FieldType, at: number) => void;
    onMove: (from: number, to: number) => void;
    children: ReactNode;
}) {
    const [lifted, setLifted] = useState<FieldType>();
    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );
    const indexOf = (id: unknown) => fields.findIndex((field) => field.id === id);
    const placeOf = ({ active, over }: DragMoveEvent) => {
        if (!over) return undefined;
        const index = indexOf(over.id);
        const dragged = active.rect.current.translated;
        if (index < 0 || !dragged) return fields.length;
        const below = dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;
        return below ? index + 1 : index;
    };
    const nameOf = (id: unknown) => {
        const type = Object.keys(TYPE_NAMES).find((key) => `new-${key}` === id);
        return type ? TYPE_NAMES[type as FieldType] : (fields[indexOf(id)]?.label ?? 'The field');
    };
    const announcements: Announcements = {
        onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
        onDragOver: ({ active, over }) =>
            over && indexOf(over.id) >= 0
                ? `${nameOf(active.id)} is at place ${indexOf(over.id) + 1} of ${fields.length}.`
                : undefined,
        onDragEnd: ({ active, over }) =>
            over ? `Dropped ${nameOf(active.id)}.` : `${nameOf(active.id)} was not moved.`,
        onDragCancel: ({ active }) => `${nameOf(active.id)} was not moved.`,
    };
    const finish = () => {
        setLifted(undefined);
        onDropAt(undefined);
    };
    return (
        <DndContext
            id={FORM_SHEET}
            sensors={sensors}
            collisionDetection={findTarget}
            accessibility={{ announcements }}
            onDragStart={({ active }) => {
                const type = typeOf(active.data.current);
                if (!type) return;
                setLifted(type);
                onLift();
            }}
            onDragMove={(event) => {
                if (typeOf(event.active.data.current)) onDropAt(placeOf(event));
            }}
            onDragCancel={finish}
            onDragEnd={(event) => {
                const type = typeOf(event.active.data.current);
                const at = placeOf(event);
                finish();
                if (type) {
                    if (at !== undefined) onAdd(type, at);
                } else if (event.over) onMove(indexOf(event.active.id), indexOf(event.over.id));
            }}
        >
            {children}
            <DragOverlay dropAnimation={null}>
                {lifted ? (
                    <PaletteItem lifted icon={TYPE_ICONS[lifted]} label={TYPE_NAMES[lifted]} />
                ) : null}
            </DragOverlay>
        </DndContext>
    );
}
