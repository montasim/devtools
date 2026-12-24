import { FormPaletteChip } from '@/components/page-types/form-palette-chip';
import { PaletteGrid } from '@/components/ui/form-canvas';
import { FIELD_TYPES, type FieldType } from '@/lib/form-fields';

export function FormPalette({
    strip,
    full,
    onAdd,
}: {
    strip?: boolean;
    full: boolean;
    onAdd: (type: FieldType) => void;
}) {
    return (
        <PaletteGrid strip={strip}>
            {FIELD_TYPES.map((type) => (
                <FormPaletteChip key={type} type={type} disabled={full} onAdd={() => onAdd(type)} />
            ))}
        </PaletteGrid>
    );
}
