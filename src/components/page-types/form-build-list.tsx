import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Fragment } from 'react';

import { FormBuildCard } from '@/components/page-types/form-build-card';
import { FormCards, FormDropArea, FormDropLine, FormSheet } from '@/components/ui/form-canvas';
import { ResultEmpty } from '@/components/ui/result-empty';
import { Canvas } from '@/components/ui/workspace';
import type { FormDraft } from '@/hooks/use-form-draft';
import { FORM_SHEET } from '@/lib/form-fields';

export function FormBuildList({
    draft,
    dropAt,
    onOpen,
}: {
    draft: FormDraft;
    dropAt?: number;
    onOpen: (id?: string) => void;
}) {
    const { setNodeRef } = useDroppable({ id: FORM_SHEET });
    const { fields, title, submit } = draft.form;
    if (!fields.length)
        return (
            <Canvas align="sheet">
                <FormDropArea ref={setNodeRef} over={dropAt !== undefined}>
                    <ResultEmpty
                        title="Your form will appear here"
                        hint="Drag a field here, or press one to add it"
                    />
                </FormDropArea>
            </Canvas>
        );
    return (
        <Canvas align="sheet">
            <FormSheet
                ref={setNodeRef}
                title={title.trim()}
                submit={submit.trim() || 'Submit'}
                onEdit={() => onOpen()}
            >
                <SortableContext
                    items={fields.map((field) => field.id)}
                    strategy={verticalListSortingStrategy}
                >
                    <FormCards>
                        {fields.map((field, index) => (
                            <Fragment key={field.id}>
                                {dropAt === index ? <FormDropLine /> : null}
                                <FormBuildCard
                                    field={field}
                                    index={index}
                                    draft={draft}
                                    onOpen={onOpen}
                                />
                            </Fragment>
                        ))}
                        {dropAt === fields.length ? <FormDropLine /> : null}
                    </FormCards>
                </SortableContext>
            </FormSheet>
        </Canvas>
    );
}
