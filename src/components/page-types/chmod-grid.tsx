import { Button } from '@/components/ui/button';
import { ControlRow } from '@/components/ui/figures';
import { Input } from '@/components/ui/input';
import { PermissionGrid } from '@/components/ui/permission-grid';
import { InspectorField } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { chmodMode } from '@/lib/dev-calc';

const WHO = ['Owner', 'Group', 'Others'];
const CAN = ['Read', 'Write', 'Execute'];
const SPECIAL = ['Setuid', 'Setgid', 'Sticky'];
const PRESETS = ['644', '755', '600', '700', '775', '777'];

const octalOf = (mode: number) =>
    mode >> 9 ? mode.toString(8).padStart(4, '0') : mode.toString(8).padStart(3, '0');

export function ChmodGrid() {
    const ctx = useToolValues();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const { mode } = chmodMode(values);
    const setMode = (next: number) => ctx?.set('octal', octalOf(next & 0o7777));
    const bit = (row: number, column: number) => 1 << (8 - row * 3 - column);
    const special = (column: number) => 1 << (11 - column);
    return (
        <>
            <PermissionGrid
                rows={WHO}
                columns={CAN}
                checked={WHO.map((_, r) => CAN.map((__, c) => (mode & bit(r, c)) !== 0))}
                onToggle={(r, c, on) => setMode(on ? mode | bit(r, c) : mode & ~bit(r, c))}
            />
            <PermissionGrid
                rows={['Special']}
                columns={SPECIAL}
                checked={[SPECIAL.map((_, c) => (mode & special(c)) !== 0)]}
                onToggle={(_, c, on) => setMode(on ? mode | special(c) : mode & ~special(c))}
            />
            <ControlRow>
                {PRESETS.map((preset) => (
                    <Button
                        key={preset}
                        size="field"
                        aria-pressed={octalOf(mode) === preset}
                        onClick={() => setMode(parseInt(preset, 8))}
                    >
                        {preset}
                    </Button>
                ))}
            </ControlRow>
            <InspectorField label="Octal">
                <Input
                    aria-label="Octal"
                    value={String(ctx?.values.octal ?? octalOf(mode))}
                    onChange={(event) => ctx?.set('octal', event.target.value)}
                />
            </InspectorField>
            <InspectorField label="File">
                <Input
                    aria-label="File"
                    value={String(values.file ?? '')}
                    onChange={(event) => ctx?.set('file', event.target.value)}
                />
            </InspectorField>
        </>
    );
}
