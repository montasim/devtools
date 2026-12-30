import { Search01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DownloadAllModels } from '@/components/app-pages/download-all-models';
import {
    SETTINGS,
    SETTINGS_CATEGORIES,
    SHORTCUT_COUNT,
    sizeText,
    type SettingItem,
    type SettingRow,
    useSettings,
} from '@/components/app-pages/settings-data';
import { SettingsFrame } from '@/components/app-pages/settings-frame';
import { SettingsHistory } from '@/components/app-pages/settings-history';
import { SettingsItem } from '@/components/app-pages/settings-item';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { KeepField, KeepSectionLabel } from '@/components/ui/keep';
import { NoMatch } from '@/components/ui/launcher';
import { PrefsCard, PrefsLayout } from '@/components/ui/prefs';
import { VERSION } from '@/lib/whats-new';
import { foundIn, t } from '@/lib/language';

type Block = { label?: string; runs: { rows: boolean; items: SettingItem[] }[] };

function blocksOf(items: SettingItem[]) {
    const blocks: Block[] = [];
    for (const item of items) {
        if (item.type === 'group' || blocks.length === 0)
            blocks.push({ label: item.type === 'group' ? item.label : undefined, runs: [] });
        if (item.type === 'group') continue;
        const block = blocks[blocks.length - 1];
        const last = block.runs[block.runs.length - 1];
        const rows = item.type === 'row';
        if (last && rows && last.rows) last.items.push(item);
        else block.runs.push({ rows, items: [item] });
    }
    return blocks;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export default function SettingsPage({ state }: { state: string }) {
    const settings = useSettings();
    const [query, setQuery] = useState(state === 'empty' ? 'zzz' : '');
    const category = SETTINGS_CATEGORIES.find((one) => one.key === state) ?? SETTINGS_CATEGORIES[0];
    const wanted = query.trim().toLowerCase();
    const found = SETTINGS_CATEGORIES.map((one) => ({
        category: one,
        rows: SETTINGS[one.key].filter(
            (item): item is SettingRow =>
                item.type === 'row' &&
                foundIn(wanted, [one.label, item.name, item.description ?? '']),
        ),
    })).filter((entry) => entry.rows.length > 0);
    const total = found.reduce((sum, entry) => sum + entry.rows.length, 0);
    const rows = SETTINGS[category.key].filter((item) => item.type === 'row');
    const changed = rows.filter((item) =>
        settings.isModified(settings.key(category.label, item.name)),
    ).length;
    const summary = wanted
        ? `${total} found`
        : category.key === 'models'
          ? `${settings.modelsHere.count} on this device · ${settings.modelsHere.size} MB`
          : category.key === 'about'
            ? `Version ${VERSION}`
            : category.key === 'storage'
              ? `${sizeText(settings.storage.used)}${settings.storage.quota ? ` of ${sizeText(settings.storage.quota)}` : ''} in this browser`
              : category.key === 'keys'
                ? `${SHORTCUT_COUNT} shortcuts · press keys to find one`
                : category.key === 'apps'
                  ? settings.driveConnected
                      ? 'Google Drive is connected'
                      : 'Nothing connected yet'
                  : `${plural(rows.length, 'setting')}${changed ? ` · ${changed} modified` : ''}`;
    const item = (entry: SettingItem, label: string, index: number) => (
        <SettingsItem key={index} item={entry} category={label} settings={settings} />
    );
    return (
        <SettingsFrame
            current={wanted ? null : category.key}
            title={wanted ? 'Search results' : category.label}
            summary={summary}
            tools={() => (
                <>
                    <KeepField
                        icon={Search01Icon}
                        width="library"
                        label="Search settings"
                        value={query}
                        onValueChange={setQuery}
                    >
                        {t('Search every setting')}
                    </KeepField>
                    <ConfirmButton
                        confirmation={{
                            title: t('Restore {{a}} to the default?', {
                                a: plural(settings.modifiedCount, 'setting'),
                            }),
                            action: 'Restore defaults',
                            description:
                                'What you typed in the tools, your Library and models stay. Each change is kept in History.',
                        }}
                        disabled={settings.modifiedCount === 0}
                        onClick={settings.restoreAll}
                    >
                        {t('Restore defaults')}
                    </ConfirmButton>
                    <SettingsHistory settings={settings} />
                </>
            )}
        >
            {() =>
                wanted ? (
                    total === 0 ? (
                        <NoMatch
                            icon={Search01Icon}
                            title={t('No settings match “{{a}}”', { a: query.trim() })}
                            detail="Try “theme”, “model” or “shortcut”."
                        >
                            <Button onClick={() => setQuery('')}>{t('Clear the search')}</Button>
                        </NoMatch>
                    ) : (
                        found.map((entry, index) => (
                            <PrefsLayout key={entry.category.key} kind="block" order={index}>
                                <KeepSectionLabel inset="group">
                                    {t(entry.category.label)}
                                </KeepSectionLabel>
                                <PrefsCard>
                                    {entry.rows.map((row, at) =>
                                        item(row, entry.category.label, at),
                                    )}
                                </PrefsCard>
                            </PrefsLayout>
                        ))
                    )
                ) : (
                    blocksOf(SETTINGS[category.key]).map((block, index) => (
                        <PrefsLayout key={`${category.key}-${index}`} kind="block" order={index}>
                            {block.label ? (
                                <PrefsLayout kind="heading">
                                    <KeepSectionLabel inset="group">
                                        {t(block.label)}
                                    </KeepSectionLabel>
                                    {block.runs[0]?.items[0]?.type === 'models' ? (
                                        <DownloadAllModels settings={settings} />
                                    ) : null}
                                </PrefsLayout>
                            ) : null}
                            {block.runs.map((run, at) =>
                                run.rows ? (
                                    <PrefsCard key={at}>
                                        {run.items.map((entry, n) =>
                                            item(entry, category.label, n),
                                        )}
                                    </PrefsCard>
                                ) : (
                                    run.items.map((entry) => item(entry, category.label, at))
                                ),
                            )}
                        </PrefsLayout>
                    ))
                )
            }
        </SettingsFrame>
    );
}
