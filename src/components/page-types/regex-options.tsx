import { Book02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ControlRow } from '@/components/ui/figures';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingControl, SettingFields } from '@/components/ui/tool-settings';
import { useToolValues } from '@/hooks/use-tool-values';
import { ownFields, type SettingField } from '@/lib/tool-settings';
import { t } from '@/lib/language';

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
    const show = (field: SettingField) =>
        field.key === 'flags' ? (
            <ControlRow key="flags">
                <ToggleGroup
                    type="multiple"
                    value={[...flags]}
                    onValueChange={(next) =>
                        values?.set('flags', FLAGS.filter((flag) => next.includes(flag)).join(''))
                    }
                    aria-label={t('Flags')}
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
                    aria-label={t('Pattern reference')}
                    aria-pressed={reference}
                    onClick={onReference}
                >
                    <HugeiconsIcon icon={Book02Icon} />
                </Button>
            </ControlRow>
        ) : field.k === 'text' ? (
            <SettingControl field={field} place="form" />
        ) : undefined;
    return <SettingFields fields={ownFields('regex-tester')} render={show} />;
}
