import { ConfirmButton } from '@/components/ui/confirm-button';
import { Switch } from '@/components/ui/switch';
import {
    Alert02Icon,
    ArrowRight01Icon,
    Copy01Icon,
    FileEditIcon,
    Globe02Icon,
    InformationCircleIcon,
    Link01Icon,
    SquareLock02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';

import { SHARED_LINKS, sharedDetail, sharedHref } from '@/components/app-pages/link-data';
import { LinkResultCard, newLinkId } from '@/components/app-pages/link-result-card';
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

const DRAFT = [
    '# Deploy checklist',
    '',
    'Before Friday’s release:',
    '',
    '1. Run the migrations on staging',
    '2. Turn on the new-checkout flag for 10%',
    '3. Watch the error rate for 15 min',
].join('\n');

const SAMPLE_SECRET = '\n\nDB_PASSWORD=hunter2-prod';

const SECRET_LINE =
    /^(\s*(?:export\s+)?[\w.-]*(?:pass(?:word|wd)?|secret|token|api[_-]?key)[\w.-]*\s*[=:]\s*)(\S.*)$/i;

const EXPIRY = ['1 hour', '1 day', '7 days', '30 days', 'Always'];

const FORMATS = ['Auto', 'Markdown', 'Code', 'Plain text'];

const SAMPLE_LINK = {
    id: 'k3Lm9',
    href: 'https://devtoolsn.vercel.app/k3Lm9',
    expires: 'Expires 19 Dec',
    left: 'in 7 days',
    password: false,
    text: DRAFT,
};

type Made = typeof SAMPLE_LINK;

function expiryText(expiry: string) {
    if (expiry === 'Always') return { expires: 'Never expires', left: 'never' };
    const [amount = '1', unit = 'day'] = expiry.split(' ');
    const hours = Number(amount) * (unit.startsWith('hour') ? 1 : 24);
    const end = new Date(Date.now() + hours * 3600 * 1000);
    return {
        expires: `Expires ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
        left: `in ${expiry}`,
    };
}

function detect(text: string) {
    if (/^\s*[{[<]/.test(text)) return 'Code';
    if (/^(#{1,6} |\s*([-*]|\d+\.) )/m.test(text)) return 'Markdown';
    return 'Plain text';
}

export default function SharePage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [text, setText] = useState(
        state === 'empty' ? '' : state === 'secret' ? DRAFT + SAMPLE_SECRET : DRAFT,
    );
    const [mode, setMode] = useState('write');
    const [format, setFormat] = useState('Auto');
    const [expiry, setExpiry] = useState('7 days');
    const [password, setPassword] = useState(false);
    const [link, setLink] = useState<Made | null>(state === 'made' ? SAMPLE_LINK : null);
    const [recent, setRecent] = useState(state === 'empty' ? [] : SHARED_LINKS);

    const typing = text.trim() !== '';
    const rows = text.split('\n');
    const secretAt = rows.findIndex((row) => SECRET_LINE.test(row));
    const secret = secretAt >= 0;
    const title =
        rows
            .find((row) => row.startsWith('# '))
            ?.slice(2)
            .trim() || 'Untitled';
    const lines: ReactNode[] = rows.map((row) => {
        const match = SECRET_LINE.exec(row);
        return match ? (
            <>
                {match[1]}
                <KeepSecretMark>{match[2]}</KeepSecretMark>
            </>
        ) : (
            row
        );
    });
    const copyLink = (id: string) => void navigator.clipboard.writeText(sharedHref(id));
    const openLink = (id: string) => void navigate({ to: '/s/$id', params: { id } });
    const create = () => {
        const id = newLinkId();
        const href = sharedHref(id);
        setLink({ id, href, password, text, ...expiryText(expiry) });
        setRecent((all) => [
            {
                id,
                title,
                tool: 'Share',
                password,
                expiry,
                views: 0,
                created: 'Just now',
                ended: false,
            },
            ...all.filter((row) => row.id !== id),
        ]);
        void navigator.clipboard.writeText(href).catch(() => undefined);
    };
    const stop = () => {
        if (!link) return;
        setRecent((all) => all.map((row) => (row.id === link.id ? { ...row, ended: true } : row)));
        setLink(null);
    };
    const removeSecret = () => setText(rows.filter((_, index) => index !== secretAt).join('\n'));

    const warning = (
        <KeepCallout tone="warning" icon={Alert02Icon}>
            <KeepText kind="strong">Line {secretAt + 1} looks like a password.</KeepText> Anyone
            with the link would see it.{' '}
            <ConfirmButton
                size="sm"
                variant="outline-danger"
                confirmation={{
                    title: `Remove line ${secretAt + 1} from the shared text?`,
                    action: 'Remove line',
                }}
                onClick={removeSecret}
            >
                Remove the line
            </ConfirmButton>{' '}
            or share anyway.
        </KeepCallout>
    );
    const recentList = (
        <KeepLayout kind="recent">
            <KeepLayout kind="recent-head">
                <KeepText kind="label">Your recent links</KeepText>
                <KeepText kind="spacer" />
                <KeepRouteLink kind="link" to="/library" search={{ view: 'shared' }}>
                    All in Library <HugeiconsIcon icon={ArrowRight01Icon} />
                </KeepRouteLink>
            </KeepLayout>
            {recent.length === 0 ? (
                <KeepText kind="muted-pad">None yet</KeepText>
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
                            onCopy={row.ended ? undefined : () => copyLink(row.id)}
                        />
                    ))
            )}
        </KeepLayout>
    );
    const hint = (
        <KeepLayout kind="editor-hint">
            <KeepText kind="hint-lg">
                Write or paste anything: notes, code, a log, a config.
            </KeepText>
            <KeepText>
                It becomes a read-only page anyone with the link can open. Markdown and code are
                shown formatted.
            </KeepText>
            <KeepText>Or drop a text file up to 1 MB here.</KeepText>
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
                                    <ToggleGroupItem value="write">Write</ToggleGroupItem>
                                    <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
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
                                          ? `${detect(text)} · detected`
                                          : 'Auto'}
                                </KeepMenuField>
                                <KeepText kind="spacer" />
                                <KeepText kind="muted-xs">
                                    {typing
                                        ? `${rows.length} lines · ${text.length} characters`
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
                const createButton = (
                    <Button variant="primary" disabled={!typing} onClick={create}>
                        <HugeiconsIcon icon={Link01Icon} />
                        {secret ? 'Share anyway' : 'Create link'}
                    </Button>
                );
                if (phone) {
                    return (
                        <KeepLayout kind="column">
                            {editor}
                            {secret && !link ? (
                                <KeepLayout kind="warning-slot">{warning}</KeepLayout>
                            ) : null}
                            {link ? (
                                <KeepLayout kind="phone-sheet">
                                    <LinkResultCard
                                        href={link.href}
                                        detail={`${link.expires} · 0 views`}
                                        phone
                                        onOpen={() => openLink(link.id)}
                                    />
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
                                        {password ? 'On' : 'Off'}
                                    </KeepField>
                                    <KeepText kind="spacer" />
                                    {createButton}
                                </KeepLayout>
                            )}
                        </KeepLayout>
                    );
                }
                return (
                    <KeepLayout kind="row">
                        {editor}
                        <KeepLayout kind="side-panel">
                            {link ? (
                                <KeepLayout kind="panel">
                                    <KeepHeading size="md">Link</KeepHeading>
                                    <LinkResultCard
                                        href={link.href}
                                        detail={`${link.expires} · password ${link.password ? 'on' : 'off'}`}
                                        onOpen={() => openLink(link.id)}
                                    />
                                    <KeepStats
                                        items={[
                                            { label: 'Views', value: '0' },
                                            { label: 'Expires', value: link.left },
                                            { label: 'Made', value: 'just now' },
                                        ]}
                                    />
                                    <KeepCallout icon={InformationCircleIcon}>
                                        Edits from now on aren’t in this link.{' '}
                                        <KeepTextButton
                                            kind="underline"
                                            onClick={() => setLink({ ...link, text })}
                                        >
                                            Update the link
                                        </KeepTextButton>{' '}
                                        to share them.
                                    </KeepCallout>
                                    <ConfirmButton
                                        confirmation={{
                                            title: 'Stop this shared link?',
                                            action: 'Stop link',
                                        }}
                                        variant="outline-danger"
                                        onClick={stop}
                                    >
                                        Stop the link
                                    </ConfirmButton>
                                    {recentList}
                                </KeepLayout>
                            ) : (
                                <KeepLayout kind="panel">
                                    <KeepHeading size="md">Share as a link</KeepHeading>
                                    <KeepLayout kind="field-group">
                                        <KeepText kind="label">Link works for</KeepText>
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
                                            <KeepText kind="medium">Password</KeepText>
                                            <KeepLineBreak />
                                            <KeepText kind="muted-xs">
                                                Ask for it before showing the text
                                            </KeepText>
                                        </KeepText>
                                        <Switch
                                            aria-label="Password"
                                            checked={password}
                                            onCheckedChange={setPassword}
                                        />
                                    </KeepLayout>
                                    <KeepLayout kind="meta-row">
                                        <HugeiconsIcon icon={Globe02Icon} size={17} />
                                        Anyone with the link can read it. Nobody can change it.
                                    </KeepLayout>
                                    {secret ? warning : null}
                                    {createButton}
                                    {typing ? null : (
                                        <KeepText kind="muted-center">
                                            Add some text to create a link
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
