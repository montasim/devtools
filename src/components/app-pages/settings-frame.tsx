import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import {
    SETTINGS,
    SETTINGS_CATEGORIES,
    SHORTCUT_COUNT,
    type SettingsKey,
    useSettings,
} from '@/components/app-pages/settings-data';
import { AppShell } from '@/components/shell/app-shell';
import {
    KeepHeading,
    KeepLayout,
    KeepMenuField,
    KeepNavItem,
    KeepSectionLabel,
    KeepStorage,
    KeepText,
    KeepTileIcon,
} from '@/components/ui/keep';
import { PrefsLayout } from '@/components/ui/prefs';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

const GROUPS = [...new Set(SETTINGS_CATEGORIES.map((category) => category.group))];

const ROWS = (key: SettingsKey) => SETTINGS[key].filter((item) => item.type === 'row').length;

export function SettingsFrame({
    current,
    title,
    summary,
    tools,
    children,
}: {
    current: SettingsKey | null;
    title: string;
    summary: ReactNode;
    tools?: (size: WorkspaceSize) => ReactNode;
    children: (size: WorkspaceSize) => ReactNode;
}) {
    const navigate = useNavigate();
    const settings = useSettings();
    const category = SETTINGS_CATEGORIES.find((one) => one.key === current);
    const count = (key: SettingsKey) =>
        key === 'models'
            ? `${settings.modelsHere.count} of 10`
            : key === 'keys'
              ? SHORTCUT_COUNT
              : key === 'about'
                ? undefined
                : ROWS(key);
    const open = (key: SettingsKey) => void navigate({ to: '/settings', search: { section: key } });
    return (
        <AppShell toolName="Settings" page="Settings">
            {(size) => {
                const phone = size === 'phone';
                const bar = tools?.(size);
                return (
                    <KeepLayout kind="row">
                        {phone ? null : (
                            <KeepLayout kind="library-nav">
                                {GROUPS.map((group) => (
                                    <PrefsLayout key={group} kind="nav-group">
                                        <KeepSectionLabel inset="nav">{group}</KeepSectionLabel>
                                        {SETTINGS_CATEGORIES.filter(
                                            (one) => one.group === group,
                                        ).map((one) => (
                                            <KeepNavItem
                                                key={one.key}
                                                icon={one.icon}
                                                label={one.label}
                                                count={count(one.key)}
                                                current={one.key === current}
                                                onSelect={() => open(one.key)}
                                            />
                                        ))}
                                    </PrefsLayout>
                                ))}
                                <KeepText kind="spacer" />
                                <KeepStorage
                                    label="Stored in this browser"
                                    detail="104 MB of 2.1 GB"
                                    percent={5}
                                />
                            </KeepLayout>
                        )}
                        <KeepLayout kind="column">
                            <KeepLayout kind="library-head">
                                {phone ? (
                                    <KeepMenuField
                                        width="stretch"
                                        label="Settings section"
                                        value={category?.label ?? title}
                                        options={SETTINGS_CATEGORIES.map((one) => one.label)}
                                        onValueChange={(label) => {
                                            const next = SETTINGS_CATEGORIES.find(
                                                (one) => one.label === label,
                                            );
                                            if (next) open(next.key);
                                        }}
                                    />
                                ) : null}
                                {phone && category?.label === title ? null : (
                                    <PrefsLayout kind="title">
                                        {category && !phone ? (
                                            <KeepTileIcon icon={category.icon} hue={category.hue} />
                                        ) : null}
                                        <PrefsLayout kind="title-text">
                                            <KeepHeading size="title">{title}</KeepHeading>
                                            <KeepText kind="muted-sm">{summary}</KeepText>
                                        </PrefsLayout>
                                    </PrefsLayout>
                                )}
                                {bar ? <KeepLayout kind="library-tools">{bar}</KeepLayout> : null}
                            </KeepLayout>
                            <KeepLayout kind="scroll">
                                <PrefsLayout kind="column">{children(size)}</PrefsLayout>
                            </KeepLayout>
                        </KeepLayout>
                    </KeepLayout>
                );
            }}
        </AppShell>
    );
}
