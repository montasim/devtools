import { Book02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ControlRow } from '@/components/ui/figures';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingControl } from '@/components/ui/tool-settings';
import { InspectorField } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { ownFields } from '@/lib/tool-settings';

const FLAGS = ['g', 'i', 'm', 's', 'u', 'y'];

export function RegexOptions({
    reference,
    onReference,
}: {
    reference: boolean;
    onReference: () => void;
}) {
    const values = useToolValues();
    const flags = String(values?.values.flags ?? 'g');
    return ownFields('regex-tester').map((field) =>
        field.key === 'flags' ? (
            <ControlRow key="flags">
                <ToggleGroup
                    type="multiple"
                    value={[...flags]}
                    onValueChange={(next) =>
                        values?.set('flags', FLAGS.filter((flag) => next.includes(flag)).join(''))
                    }
                    aria-label="Flags"
                >
                    {FLAGS.map((flag) => (
                        <ToggleGroupItem key={flag} value={flag}>
                            {flag}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Pattern reference"
                    aria-pressed={reference}
                    onClick={onReference}
                >
                    <HugeiconsIcon icon={Book02Icon} />
                </Button>
            </ControlRow>
        ) : field.k === 'text' ? (
            <InspectorField key={field.key} label={field.l}>
                <Input
                    width="full"
                    aria-label={field.l}
                    placeholder={values?.hints?.[field.key]}
                    spellCheck={false}
                    autoComplete="off"
                    value={String(values?.values[field.key] ?? field.i ?? '')}
                    onChange={(event) => values?.set(field.key, event.target.value)}
                />
            </InspectorField>
        ) : (
            <SettingControl key={field.key} field={field} place="panel" />
        ),
    );
}
