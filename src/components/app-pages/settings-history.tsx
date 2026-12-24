import type { Settings, SettingValue } from '@/components/app-pages/settings-data';
import { ChangeHistoryMenu } from '@/components/ui/history';
import { colorName } from '@/lib/setting-colors';
import { useSettingsHistoryStore } from '@/stores/settings-history';

function valueText(value: SettingValue | undefined) {
    if (value === undefined) return 'Default';
    if (typeof value === 'boolean') return value ? 'On' : 'Off';
    if (Array.isArray(value)) return value.join(', ') || 'None';
    return colorName(value);
}

export function SettingsHistory({ settings }: { settings: Settings }) {
    const changes = useSettingsHistoryStore((state) => state.changes);
    return (
        <ChangeHistoryMenu
            entries={changes.map((change) => {
                const [section, ...name] = change.key.split(': ');
                return {
                    id: change.id,
                    at: new Date(change.at),
                    label: name.join(': '),
                    detail: `${section} · ${valueText(change.from)} → ${valueText(change.to)}`,
                    undo: `Put ${name.join(': ')} back to ${valueText(change.from)}`,
                    onUndo: () => settings.putBack(change.key, change.from),
                };
            })}
        />
    );
}
