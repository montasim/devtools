import {
    Add01Icon,
    Bug01Icon,
    Certificate01Icon,
    GithubIcon,
    LifebuoyIcon,
    NewReleasesIcon,
    Note01Icon,
    Shield01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ModelList } from '@/components/app-pages/model-list';
import { SettingsCodePreview } from '@/components/app-pages/settings-code-preview';
import { SettingsControl } from '@/components/app-pages/settings-control';
import { sizeText, type SettingItem, type Settings } from '@/components/app-pages/settings-data';
import { ShortcutSearch } from '@/components/app-pages/shortcut-search';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConnBox, ConnCard, ConnText } from '@/components/ui/conn';
import { KeepCallout } from '@/components/ui/keep';
import {
    PrefsCard,
    PrefsHero,
    PrefsInfoRow,
    PrefsLinkRow,
    PrefsRow,
    PrefsStorage,
} from '@/components/ui/prefs';
import { LogoMark } from '@/components/ui/sidebar';
import { ART_HUES } from '@/lib/tool-art';
import { NEWS, VERSION } from '@/lib/whats-new';
import { t } from '@/lib/language';

const gigabytes = (bytes: number) =>
    bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;

const STORAGE_HUES = [ART_HUES.green, ART_HUES.violet, ART_HUES.blue, ART_HUES.amber];

const LINKS = [
    {
        icon: LifebuoyIcon,
        hue: ART_HUES.pink,
        label: 'Support',
        detail: 'Help keep DevTools free',
        href: 'https://www.supportkori.com/montasim',
    },
    {
        icon: Bug01Icon,
        hue: ART_HUES.red,
        label: 'Report a problem',
        detail: 'Tell us what went wrong',
        href: 'https://montasim.dev/projects/devtools/contact',
    },
    {
        icon: GithubIcon,
        hue: ART_HUES.slate,
        label: 'Source on GitHub',
        detail: 'github.com/montasim/devtools',
        href: 'https://github.com/montasim/devtools',
    },
    {
        icon: Shield01Icon,
        hue: ART_HUES.teal,
        label: 'Privacy',
        detail: 'What stays on this device',
        href: '/legal',
    },
    {
        icon: Note01Icon,
        hue: ART_HUES.blue,
        label: 'Terms',
        detail: 'Using DevTools and its API',
        href: '/legal?document=terms',
    },
    {
        icon: Certificate01Icon,
        hue: ART_HUES.amber,
        label: 'Open-source licenses',
        detail: 'Including each AI model’s license',
        href: '/settings/licences',
    },
];

export function SettingsItem({
    item,
    category,
    settings,
}: {
    item: SettingItem;
    category: string;
    settings: Settings;
}) {
    const navigate = useNavigate();
    const [note, setNote] = useState('');
    const key = settings.key(category, item.type === 'row' ? item.name : '');
    switch (item.type) {
        case 'group':
            return null;
        case 'row':
            return (
                <PrefsRow
                    title={item.name}
                    modified={settings.isModified(key)}
                    onRestore={() => settings.restore(key)}
                    description={note || (settings.live(key) ?? item.description)}
                >
                    <SettingsControl
                        control={item.control}
                        label={item.name}
                        value={settings.get(key)}
                        onChange={(value) => settings.set(key, value)}
                        onReset={settings.reset}
                        onNote={setNote}
                        nothingToClear={settings.nothingToClear}
                    />
                </PrefsRow>
            );
        case 'models-storage':
            return (
                <PrefsStorage
                    title={`${settings.modelsHere.count} ${settings.modelsHere.count === 1 ? 'model' : 'models'} · ${settings.modelsHere.size} MB`}
                    detail={
                        settings.modelsHere.quota
                            ? t('of {{a}} this browser allows', {
                                  a: gigabytes(settings.modelsHere.quota),
                              })
                            : 'kept in this browser'
                    }
                    segments={[
                        {
                            label: `Models ${settings.modelsHere.size} MB`,
                            value: settings.modelsHere.quota
                                ? (settings.modelsHere.size * 1e8) / settings.modelsHere.quota
                                : 0,
                            colour: ART_HUES.green,
                        },
                    ]}
                />
            );
        case 'models':
            return <ModelList settings={settings} />;
        case 'data-storage':
            return (
                <PrefsStorage
                    title={t('{{a}} used', { a: sizeText(settings.storage.used) })}
                    detail={
                        settings.storage.quota
                            ? t('of {{a}} this browser allows', {
                                  a: gigabytes(settings.storage.quota),
                              })
                            : 'in this browser'
                    }
                    segments={settings.storage.parts.map((part, index) => ({
                        label: `${part.label} ${sizeText(part.bytes)}`,
                        value: settings.storage.used
                            ? (part.bytes * 100) / settings.storage.used
                            : 0,
                        colour: STORAGE_HUES[index] ?? ART_HUES.slate,
                    }))}
                />
            );
        case 'code-preview':
            return <SettingsCodePreview />;
        case 'callout':
            return (
                <KeepCallout icon={Shield01Icon}>
                    <ConnText kind="strong">{t('What leaves this device.')} </ConnText>
                    {t(
                        'Only what you send on purpose: shared links and short links, files you save or share to Google Drive, API and MCP calls, the temporary email check, and the leaked password check (the first 5 characters of a hash, never the password). Other files and AI models stay here.',
                    )}
                </KeepCallout>
            );
        case 'key-search':
            return <ShortcutSearch groups={item.groups} />;
        case 'api-key':
            return (
                <ConnCard gap={10}>
                    <ConnBox kind="line-wrap">
                        <ConnText kind="strong">{t('Your API key')}</ConnText>
                        <Badge size="xs">{t('None on this device')}</Badge>
                        <ConnText kind="spacer" />
                        <Button size="sm" onClick={() => void navigate({ to: '/settings/keys' })}>
                            <HugeiconsIcon icon={Add01Icon} />
                            {t('New key')}
                        </Button>
                    </ConnBox>
                    <ConnText kind="muted-sm">
                        {t(
                            'No key is kept in this browser. A key is shown once, when it’s made: copy it then, and revoke it from the keys page.',
                        )}
                    </ConnText>
                </ConnCard>
            );
        case 'about':
            return (
                <PrefsHero
                    icon={<LogoMark size="hero" />}
                    hue={ART_HUES.green}
                    name="DevTools"
                    detail={t('Version {{a}}', { a: VERSION })}
                />
            );
        case 'news':
            return (
                <PrefsCard>
                    {NEWS.map(([title, detail]) => (
                        <PrefsInfoRow
                            key={title}
                            icon={NewReleasesIcon}
                            title={title}
                            detail={detail}
                        />
                    ))}
                </PrefsCard>
            );
        case 'links':
            return (
                <PrefsCard>
                    {LINKS.map((link) => (
                        <PrefsLinkRow key={link.label} {...link} />
                    ))}
                </PrefsCard>
            );
    }
}
