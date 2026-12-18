import {
    Add01Icon,
    Bug01Icon,
    Certificate01Icon,
    Copy01Icon,
    GithubIcon,
    LifebuoyIcon,
    NewReleasesIcon,
    Note01Icon,
    Shield01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { ModelList } from '@/components/app-pages/model-list';
import { SettingsControl } from '@/components/app-pages/settings-control';
import type { SettingItem, Settings } from '@/components/app-pages/settings-data';
import { ShortcutSearch } from '@/components/app-pages/shortcut-search';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { ConnAddress, ConnBox, ConnCard, ConnMeter, ConnText } from '@/components/ui/conn';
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

const gigabytes = (bytes: number) =>
    bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;

const NEWS = [
    ['Read scanned PDF pages', 'The Document reader turns scans into text, with headings.'],
    ['Translate', '34 languages, in a tool and in the AI workspace.'],
    ['Model downloads', 'Show their speed and the time left.'],
];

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
        label: 'Open-source licences',
        detail: 'Including each AI model’s licence',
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
    const key = settings.key(category, item.type === 'row' ? item.name : '');
    switch (item.type) {
        case 'group':
            return null;
        case 'row':
            return (
                <PrefsRow
                    title={item.name}
                    isNew={item.isNew}
                    modified={settings.isModified(key)}
                    description={
                        (item.control.kind === 'buttons'
                            ? typeof settings.get(key) === 'string'
                                ? String(settings.get(key))
                                : settings.get(key) === true
                                  ? item.control.buttons.find((button) => button.clearedDescription)
                                        ?.clearedDescription
                                  : undefined
                            : undefined) ??
                        settings.live(key) ??
                        item.description
                    }
                >
                    <SettingsControl
                        control={item.control}
                        label={item.name}
                        value={settings.get(key)}
                        onChange={(value) => settings.set(key, value)}
                        onReset={settings.reset}
                    />
                </PrefsRow>
            );
        case 'models-storage':
            return (
                <PrefsStorage
                    title={`${settings.modelsHere.count} ${settings.modelsHere.count === 1 ? 'model' : 'models'} · ${settings.modelsHere.size} MB`}
                    detail={
                        settings.modelsHere.quota
                            ? `of ${gigabytes(settings.modelsHere.quota)} this browser allows`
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
                    title="104 MB used"
                    detail="of 2.1 GB this browser allows"
                    segments={[
                        { label: 'Library 31 MB', value: 30, colour: ART_HUES.green },
                        { label: 'AI models 60 MB', value: 58, colour: ART_HUES.violet },
                        { label: 'Chats 8 MB', value: 8, colour: ART_HUES.blue },
                        { label: 'Other 5 MB', value: 4, colour: ART_HUES.amber },
                    ]}
                />
            );
        case 'callout':
            return (
                <KeepCallout icon={Shield01Icon}>
                    <ConnText kind="strong">What leaves this device. </ConnText>
                    Only what you send on purpose: shared links and short links, API and MCP calls,
                    the temporary email check, and the leaked password check (the first 5 characters
                    of a hash, never the password). Files and AI models stay here.
                </KeepCallout>
            );
        case 'key-search':
            return <ShortcutSearch groups={item.groups} />;
        case 'api-key':
            return (
                <ConnCard gap={10}>
                    <ConnBox kind="line-wrap">
                        <ConnText kind="strong">Your API key</ConnText>
                        {settings.revoked ? (
                            <Badge size="xs" tone="danger">
                                Revoked
                            </Badge>
                        ) : (
                            <Badge size="xs" tone="success">
                                Active
                            </Badge>
                        )}
                        <ConnText kind="spacer" />
                        <Button size="sm" onClick={() => void navigate({ to: '/settings/keys' })}>
                            <HugeiconsIcon icon={Add01Icon} />
                            New key
                        </Button>
                    </ConnBox>
                    <ConnAddress value="dtk_••••••••••••••••a91f" icon={Copy01Icon} />
                    <ConnText kind="muted-sm">
                        Created 2 Dec · last used 2 h ago · 214 of 1,000 requests today
                    </ConnText>
                    <ConnMeter value={21} />
                    <ConnBox kind="wrap">
                        <ConfirmButton
                            confirmation={{ title: 'Revoke your API key?', action: 'Revoke' }}
                            variant="outline-danger"
                            size="sm"
                            disabled={settings.revoked}
                            onClick={settings.revoke}
                        >
                            Revoke
                        </ConfirmButton>
                        <ConnText kind="self-center">
                            The full key is shown once, when it’s made.
                        </ConnText>
                    </ConnBox>
                </ConnCard>
            );
        case 'about':
            return (
                <PrefsHero
                    icon={<LogoMark size="hero" />}
                    hue={ART_HUES.green}
                    name="DevTools"
                    detail="Version 2026.12.11 · build 251d6c8"
                >
                    <Badge tone="success">Up to date</Badge>
                </PrefsHero>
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
