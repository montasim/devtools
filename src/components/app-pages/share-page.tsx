import { ConfirmButton } from '@/components/ui/confirm-button';
import { Switch } from '@/components/ui/switch';
import {
    Alert02Icon,
    Copy01Icon,
    FileEditIcon,
    Globe02Icon,
    InformationCircleIcon,
    Link01Icon,
    SquareLock02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { WideOnly } from '@/components/ui/workspace';
import { useState, type ReactNode } from 'react';

import { sharedDetail } from '@/components/app-pages/link-data';
import { LinkResultCard } from '@/components/app-pages/link-result-card';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code';
import {
    KeepCallout,
    KeepCodeEditor,
    KeepField,
    KeepHeading,
    KeepLayout,
    KeepLineBreak,
    KeepMenuField,
    KeepRecentRow,
    KeepRouteLink,
    KeepSecretMark,
    KeepStats,
    KeepText,
    KeepTextButton,
} from '@/components/ui/keep';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useShareLink } from '@/hooks/use-share-link';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import type { Expiry } from '@/server/share-inputs';
import { useSharedLinks } from '@/stores/shared-links';
import { useToolValuesStore } from '@/stores/tool-values';
import { formatProblem } from '@/lib/field-rules';
import { SECRET_MASK } from '@/lib/secret-mask';
import { maskSecretText, secretLine } from '@/lib/share-secrets';
import { t } from '@/lib/language';

const EXPIRY = ['1 hour', '1 day', '7 days', '30 days', 'Always'];

const FORMATS = ['Auto', 'Markdown', 'Code', 'Plain text'];

const FORMAT_KEYS: Record<string, string> = {
    Auto: 'auto',
    Markdown: 'markdown',
    Code: 'code',
    'Plain text': 'text',
};

const SHARE_LIMIT = 1_000_000;

const serverExpiry = (expiry: string): Expiry =>
    expiry === 'Always' ? 'Never' : (expiry as Expiry);

function detect(text: string) {
    if (/^\s*[{[<]/.test(text)) return 'Code';
    if (/^(#{1,6} |\s*([-*]|\d+\.) )/m.test(text)) return 'Markdown';
    return 'Plain text';
}

export default function SharePage() {
    const navigate = useNavigate();
    const draft = useToolValuesStore((store) => store.tools['share-text']?.text);
    const remember = useToolValuesStore((store) => store.set);
    const text = typeof draft === 'string' ? draft : '';
    const setText = (next: string) => remember('share-text', 'text', next);
    const [mode, setMode] = useState('write');
    const [format, setFormat] = useState('Auto');
    const [expiry, setExpiry] = useState('7 days');
    const [password, setPassword] = useState(false);
    const [withSecrets, setWithSecrets] = useState(false);
    const [secretWord, setSecretWord] = useState('');
    const [sharedText, setSharedText] = useState('');
    const share = useShareLink('share-text', 'Share');
    const link = share.made;
    const recent = useSharedLinks((store) => store.links);

    const typing = text.trim() !== '';
    const rows = text.split('\n');
    const masked = maskSecretText(text);
    const secret = masked !== text;
    const title =
        rows
            .find((row) => row.startsWith('# '))
            ?.slice(2)
            .trim() || 'Untitled';
    const lines: ReactNode[] = rows.map((row) => {
        const match = secretLine(row);
        return match ? (
            <>
                {match[1]}
                <KeepSecretMark>{match[2]}</KeepSecretMark>
            </>
        ) : (
            row
        );
    });
    const tooLong = text.length > SHARE_LIMIT;
    const wordTooShort =
        password && (!secretWord || Boolean(formatProblem('linkPassword', secretWord)));
    const ready = typing && !tooLong && !wordTooShort && !share.busy;
    const copyLink = (url: string) =>
        void navigator.clipboard.writeText(url).catch(() => undefined);
    const openLink = (code: string) => void navigate({ to: '/s/$id', params: { id: code } });
    const create = () => {
        setSharedText(text);
        void share.create({
            title: title === 'Untitled' ? '' : title.slice(0, 80),
            content: withSecrets ? text : masked,
            options: { format: FORMAT_KEYS[format] ?? 'auto' },
            expiry: serverExpiry(expiry),
            password: password ? secretWord : undefined,
            secrets: secret && withSecrets ? { shown: true, items: [] } : undefined,
        });
    };
    const stop = () => void share.stop();
    const replace = async () => {
        if (share.busy) return;
        if (await share.stop()) create();
    };

    const secretsChoice = (
        <KeepLayout kind="option-row">
            <KeepText kind="grow">
                <KeepText kind="medium">{t('Include secrets')}</KeepText>
                <KeepLineBreak />
                <KeepText kind="muted-xs">
                    {withSecrets
                        ? t('Anyone with the link can read the marked passwords and keys.')
                        : t('The marked passwords and keys show as {{a}}.', { a: SECRET_MASK })}
                </KeepText>
            </KeepText>
            <Switch
                aria-label={t('Include secrets')}
                checked={withSecrets}
                onCheckedChange={setWithSecrets}
            />
        </KeepLayout>
    );
    const recentList = (
        <KeepLayout kind="recent">
            <KeepLayout kind="recent-head">
                <KeepText kind="label">{t('Your recent links')}</KeepText>
                <KeepText kind="spacer" />
                <KeepRouteLink kind="link" to="/library" search={{ view: 'shared' }}>
                    {t('All in Library')} <HugeiconsIcon icon={ArrowRight01Icon} />
                </KeepRouteLink>
            </KeepLayout>
            {recent.length === 0 ? (
                <KeepText kind="muted-pad">{t('None yet')}</KeepText>
            ) : (
                recent
                    .slice(0, 2)
                    .map((row) => (
                        <KeepRecentRow
                            key={row.id}
                            title={row.title}
                            detail={sharedDetail(row)}
                            faded={row.ended}
                            icon={Copy01Icon}
                            onCopy={row.ended ? undefined : () => copyLink(row.url)}
                        />
                    ))
            )}
        </KeepLayout>
    );
    const hint = (
        <KeepLayout kind="editor-hint">
            <KeepText kind="hint-lg">
                {t('Write or paste anything: notes, code, a log, a config.')}
            </KeepText>
            <KeepText>
                {t(
                    'It becomes a read-only page anyone with the link can open. Markdown and code are shown formatted.',
                )}
            </KeepText>
            <WideOnly>
                <KeepText>{t('Or drop a text file up to 1 MB here.')}</KeepText>
            </WideOnly>
        </KeepLayout>
    );
    return (
        <AppShell toolName="Share text" page="Share">
            {(size) => {
                const phone = size === 'phone';
                const editor = (
                    <KeepLayout kind="column">
                        <KeepLayout kind={phone ? 'editor-head-phone' : 'editor-head'}>
                            <KeepHeading
                                size={phone ? 'doc-phone' : 'doc'}
                                tone={typing ? 'default' : 'muted'}
                            >
                                {title}
                            </KeepHeading>
                            <KeepLayout kind="editor-tools">
                                <ToggleGroup
                                    type="single"
                                    value={mode}
                                    onValueChange={(value) => {
                                        if (value) setMode(value);
                                    }}
                                >
                                    <ToggleGroupItem value="write">{t('Write')}</ToggleGroupItem>
                                    <ToggleGroupItem value="preview">
                                        {t('Preview')}
                                    </ToggleGroupItem>
                                </ToggleGroup>
                                <KeepMenuField
                                    icon={FileEditIcon}
                                    label="Format"
                                    value={format}
                                    options={FORMATS}
                                    onValueChange={setFormat}
                                >
                                    {format !== 'Auto'
                                        ? format
                                        : typing
                                          ? t('{{a}} · detected', { a: detect(text) })
                                          : t('Auto')}
                                </KeepMenuField>
                                <KeepText kind="spacer" />
                                <KeepText kind="muted-xs">
                                    {typing
                                        ? t('{{a}} lines · {{b}} characters', {
                                              a: rows.length,
                                              b: text.length,
                                          })
                                        : null}
                                </KeepText>
                            </KeepLayout>
                        </KeepLayout>
                        <KeepLayout kind={phone ? 'editor-body-phone' : 'editor-body'}>
                            {mode === 'preview' ? (
                                typing ? (
                                    <CodeBlock lines={lines} />
                                ) : (
                                    hint
                                )
                            ) : (
                                <KeepCodeEditor
                                    label="Text to share"
                                    value={text}
                                    onValueChange={setText}
                                    lines={lines}
                                    hint={hint}
                                />
                            )}
                        </KeepLayout>
                    </KeepLayout>
                );
                const passwordField = (
                    <KeepLayout kind="field-group">
                        <KeepField
                            width="full"
                            label="Password for the link"
                            secret
                            tone={secretWord && wordTooShort ? 'invalid' : undefined}
                            value={secretWord}
                            onValueChange={setSecretWord}
                        >
                            {t('At least 4 characters')}
                        </KeepField>
                        <KeepText kind="muted-xs">
                            {t(
                                '4 to 200 characters. It isn’t kept on this device; send it separately.',
                            )}
                        </KeepText>
                    </KeepLayout>
                );
                const notes =
                    share.problem || tooLong ? (
                        <KeepCallout tone="warning" icon={Alert02Icon}>
                            {tooLong
                                ? t(
                                      'A link holds up to 1,000,000 characters; this text has {{a}}.',
                                      { a: text.length.toLocaleString('en') },
                                  )
                                : share.problem}
                        </KeepCallout>
                    ) : null;
                const stopButton = (
                    <ConfirmButton
                        confirmation={{ title: 'Stop this shared link?', action: 'Stop link' }}
                        variant="outline-danger"
                        onClick={stop}
                    >
                        {t('Stop the link')}
                    </ConfirmButton>
                );
                const createButton = (
                    <Button variant="primary" disabled={!ready} onClick={create}>
                        <HugeiconsIcon icon={Link01Icon} />
                        {t('Create link')}
                    </Button>
                );
                if (phone) {
                    return (
                        <KeepLayout kind="column">
                            {editor}
                            {secret && !link ? (
                                <KeepLayout kind="warning-slot">{secretsChoice}</KeepLayout>
                            ) : null}
                            {link ? (
                                <KeepLayout kind="phone-sheet">
                                    <LinkResultCard
                                        href={link.url}
                                        detail={link.note}
                                        phone
                                        onOpen={() => openLink(link.code)}
                                    />
                                    {stopButton}
                                </KeepLayout>
                            ) : (
                                <KeepLayout kind="phone-bar">
                                    <KeepMenuField
                                        label="Link works for"
                                        value={expiry}
                                        options={EXPIRY}
                                        onValueChange={setExpiry}
                                    />
                                    <KeepField
                                        icon={SquareLock02Icon}
                                        label="Password"
                                        onClick={() => setPassword(!password)}
                                    >
                                        {password ? t('On') : t('Off')}
                                    </KeepField>
                                    <KeepText kind="spacer" />
                                    {createButton}
                                </KeepLayout>
                            )}
                            {!link && password ? (
                                <KeepLayout kind="warning-slot">{passwordField}</KeepLayout>
                            ) : null}
                            {notes ? <KeepLayout kind="warning-slot">{notes}</KeepLayout> : null}
                        </KeepLayout>
                    );
                }
                return (
                    <KeepLayout kind="row">
                        {editor}
                        <KeepLayout kind="side-panel">
                            {link ? (
                                <KeepLayout kind="panel">
                                    <KeepHeading size="md">{t('Link')}</KeepHeading>
                                    <LinkResultCard
                                        href={link.url}
                                        detail={link.note}
                                        onOpen={() => openLink(link.code)}
                                    />
                                    <KeepStats
                                        items={[
                                            {
                                                label: 'Works for',
                                                value: expiry === 'Always' ? 'Always' : expiry,
                                            },
                                            { label: 'Password', value: password ? 'On' : 'Off' },
                                            { label: 'Made', value: 'Just now' },
                                        ]}
                                    />
                                    {text !== sharedText ? (
                                        <KeepCallout icon={InformationCircleIcon}>
                                            {t('Your edits aren’t in this link.')}{' '}
                                            <KeepTextButton
                                                kind="underline"
                                                onClick={() => void replace()}
                                            >
                                                {t('Replace the link')}
                                            </KeepTextButton>{' '}
                                            {t('to share them; the old one stops.')}
                                        </KeepCallout>
                                    ) : null}
                                    {stopButton}
                                    {notes}
                                    {recentList}
                                </KeepLayout>
                            ) : (
                                <KeepLayout kind="panel">
                                    <KeepHeading size="md">{t('Share as a link')}</KeepHeading>
                                    <KeepLayout kind="field-group">
                                        <KeepText kind="label">{t('Link works for')}</KeepText>
                                        <ToggleGroup
                                            type="single"
                                            value={expiry}
                                            onValueChange={(value) => {
                                                if (value) setExpiry(value);
                                            }}
                                        >
                                            {EXPIRY.map((option) => (
                                                <ToggleGroupItem key={option} value={option}>
                                                    {option}
                                                </ToggleGroupItem>
                                            ))}
                                        </ToggleGroup>
                                    </KeepLayout>
                                    <KeepLayout kind="option-row">
                                        <KeepText kind="grow">
                                            <KeepText kind="medium">{t('Password')}</KeepText>
                                            <KeepLineBreak />
                                            <KeepText kind="muted-xs">
                                                {t('Ask for it before showing the text')}
                                            </KeepText>
                                        </KeepText>
                                        <Switch
                                            aria-label={t('Password')}
                                            checked={password}
                                            onCheckedChange={setPassword}
                                        />
                                    </KeepLayout>
                                    <KeepLayout kind="meta-row">
                                        <HugeiconsIcon icon={Globe02Icon} size={17} />
                                        {t(
                                            'Anyone with the link can read it. Nobody can change it.',
                                        )}
                                    </KeepLayout>
                                    {password ? passwordField : null}
                                    {secret ? secretsChoice : null}
                                    {createButton}
                                    {notes}
                                    {typing ? null : (
                                        <KeepText kind="muted-center">
                                            {t('Add some text to create a link')}
                                        </KeepText>
                                    )}
                                    {recentList}
                                </KeepLayout>
                            )}
                        </KeepLayout>
                    </KeepLayout>
                );
            }}
        </AppShell>
    );
}
