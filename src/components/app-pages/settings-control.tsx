import { Copy01Icon, Delete02Icon, Download04Icon, Upload04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { DriveConnection } from '@/components/app-pages/drive-connection';
import { runSettingAction } from '@/components/app-pages/setting-actions';
import type {
    SettingAction,
    SettingControl,
    SettingValue,
} from '@/components/app-pages/settings-data';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { ConnAddress, ConnBox, ConnCheck, ConnSelect, ConnSwatches } from '@/components/ui/conn';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { t } from '@/lib/language';

const ICONS = { download: Download04Icon, upload: Upload04Icon, trash: Delete02Icon };

export function SettingsControl({
    control,
    label,
    value,
    onChange,
    onReset,
    onNote,
    nothingToClear,
}: {
    control: SettingControl;
    label: string;
    value: SettingValue | undefined;
    onChange: (value: SettingValue) => void;
    onReset: () => void;
    onNote: (note: string) => void;
    nothingToClear: (action: SettingAction | undefined) => boolean;
}) {
    const navigate = useNavigate();
    if (control.kind === 'seg') {
        return (
            <ToggleGroup
                type="single"
                value={String(value)}
                onValueChange={(next) => (next ? onChange(next) : undefined)}
                aria-label={t(label)}
            >
                {control.options.map((option) =>
                    typeof option === 'string' ? (
                        <ToggleGroupItem key={option} value={option}>
                            {option}
                        </ToggleGroupItem>
                    ) : (
                        <ToggleGroupItem key={option.label} value={option.label}>
                            <HugeiconsIcon icon={option.icon} />
                            {t(option.label)}
                        </ToggleGroupItem>
                    ),
                )}
            </ToggleGroup>
        );
    }
    if (control.kind === 'switch')
        return <Switch checked={value === true} onCheckedChange={onChange} aria-label={t(label)} />;
    if (control.kind === 'select')
        return (
            <ConnSelect
                value={String(value)}
                options={control.options}
                label={label}
                onChange={onChange}
                width={control.width}
            />
        );
    if (control.kind === 'swatches')
        return (
            <ConnSwatches
                paints={control.paints}
                label={label}
                colors={control.colours}
                selected={control.colours.indexOf(String(value))}
                onSelect={(index) => onChange(control.colours[index])}
                custom={control.custom ? { value: String(value), onChange: onChange } : undefined}
            />
        );
    if (control.kind === 'address') {
        return (
            <ConnAddress
                value={control.value}
                icon={Copy01Icon}
                narrow
                onCopy={() => void navigator.clipboard.writeText(control.value)}
            />
        );
    }
    if (control.kind === 'drive') return <DriveConnection onNote={onNote} />;
    if (control.kind === 'checks') {
        const checked = Array.isArray(value) ? value : [];
        return (
            <ConnBox kind="wrap">
                {control.items.map((item) => (
                    <ConnCheck
                        key={item}
                        checked={checked.includes(item)}
                        label={item}
                        onChange={(on) =>
                            onChange(
                                control.items.filter((other) =>
                                    other === item ? on : checked.includes(other),
                                ),
                            )
                        }
                    />
                ))}
            </ConnBox>
        );
    }
    return (
        <ConnBox kind="wrap">
            {control.buttons.map((button) => (
                <ConfirmButton
                    confirmation={button.confirmation}
                    disabled={nothingToClear(button.action)}
                    key={button.label}
                    variant={button.confirmation ? 'outline-danger' : 'outline'}
                    size="sm"
                    onClick={
                        button.action
                            ? () => runSettingAction(button.action, onNote)
                            : button.href
                              ? () => void navigate({ href: button.href })
                              : button.reset
                                ? onReset
                                : undefined
                    }
                >
                    {button.icon ? <HugeiconsIcon icon={ICONS[button.icon]} /> : null}
                    {t(button.label)}
                </ConfirmButton>
            ))}
        </ConnBox>
    );
}
