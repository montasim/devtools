import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    AiComputerIcon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Mail01Icon,
    ViewIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { SettingsFrame } from '@/components/app-pages/settings-frame';
import { Button } from '@/components/ui/button';

import {
    ConnBox,
    ConnCard,
    ConnCode,
    ConnField,
    ConnFormField,
    ConnIconButton,
    ConnPill,
    ConnSecret,
    ConnText,
    ConnTitle,
} from '@/components/ui/conn';
import { useSiteOrigin } from '@/hooks/use-site-origin';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { formatProblem } from '@/lib/field-rules';
import { requestKeyInput } from '@/server/key-inputs';
import { askForKey, makeKey, stopKey } from '@/server/keys.functions';
import { t } from '@/lib/language';

const STEPS = ['1 · Ask with your email', '2 · Open the link we send', '3 · Call any tool'];

const callLines = (origin: string) => [
    `curl -X POST ${origin}/api/v1/tools/json/format \\`,
    '  -H "Authorization: Bearer $DEVTOOLS_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"input":"{\\"a\\":1}"}\'',
];

const SAMPLE_KEY = 'dtk_live_8f2c0000000000000000000000000000';

const said = (error: unknown, otherwise: string) =>
    error instanceof Error && error.message ? error.message : otherwise;

const tokenInAddress = () => /^#confirm=([\w-]{20,64})$/.exec(window.location.hash)?.[1] ?? '';

export default function KeysPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const origin = useSiteOrigin();
    const [key, setKey] = useState(state === 'empty' ? '' : SAMPLE_KEY);
    const [shown, setShown] = useState(false);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [sentTo, setSentTo] = useState('');
    const [busy, setBusy] = useState(false);
    const [formNote, setFormNote] = useState('');
    const [revoking, setRevoking] = useState('');
    const [revokeNote, setRevokeNote] = useState('');
    const ready = key !== '';
    useEffect(() => {
        const token = tokenInAddress();
        if (!token) return;
        window.history.replaceState(
            window.history.state,
            '',
            window.location.pathname + window.location.search,
        );
        void makeKey({ data: token })
            .then((made) => {
                if (made) setKey(made.key);
                else setFormNote('This link was already used or has expired. Ask for a new key.');
            })
            .catch((error: unknown) => setFormNote(said(error, 'The key couldn’t be made.')));
    }, []);
    const request = async () => {
        const asked = requestKeyInput.safeParse({ name, email });
        if (!asked.success) {
            setFormNote(asked.error.issues[0]?.message ?? 'Check the name and email.');
            return;
        }
        setFormNote('');
        setBusy(true);
        try {
            await askForKey({ data: asked.data });
            setSentTo(asked.data.email);
        } catch (error) {
            setFormNote(said(error, 'The email couldn’t be sent.'));
        } finally {
            setBusy(false);
        }
    };
    const revoke = async () => {
        const typed = revoking.trim();
        const wrong = typed ? formatProblem('apiKey', typed) : 'Paste a key first.';
        if (wrong) {
            setRevokeNote(wrong);
            return;
        }
        try {
            const stopped = await stopKey({ data: typed });
            if (stopped && typed === key) setKey('');
            setRevoking('');
            setRevokeNote(
                stopped
                    ? 'Revoked. Calls with it stop within a minute.'
                    : 'This key is unknown or already revoked.',
            );
        } catch (error) {
            setRevokeNote(said(error, 'The key couldn’t be revoked.'));
        }
    };
    return (
        <SettingsFrame
            current="api"
            title="API keys"
            summary="One key for every tool’s REST API and the MCP server"
            tools={() => (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void navigate({ to: '/settings', search: { section: 'api' } })}
                >
                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                    {t('API and MCP')}
                </Button>
            )}
        >
            {() => (
                <>
                    <ConnBox kind="wrap">
                        {STEPS.map((step, index) => (
                            <ConnPill key={step} on={index === (ready ? 2 : sentTo ? 1 : 0)}>
                                {step}
                            </ConnPill>
                        ))}
                    </ConnBox>
                    {ready ? (
                        <ConnCard gap={10} accent>
                            <ConnTitle icon={CheckmarkCircle02Icon}>{t('Your new key')}</ConnTitle>
                            <ConnSecret>
                                {shown ? key : `${key.slice(0, 13)}…·····················`}
                                <ConnIconButton
                                    icon={shown ? ViewOffIcon : ViewIcon}
                                    label={shown ? 'Hide the key' : 'Show the key'}
                                    onClick={() => setShown(!shown)}
                                />
                                <ConnIconButton
                                    icon={Copy01Icon}
                                    label="Copy the key"
                                    onClick={() => void navigator.clipboard.writeText(key)}
                                />
                            </ConnSecret>
                            <ConnText kind="amber">
                                {t('Copy it now. It won’t be shown again.')}
                            </ConnText>
                            <ConnCode lines={callLines(origin)} />
                            <ConnBox kind="wrap">
                                <Button onClick={() => void navigate({ to: '/mcp' })}>
                                    <HugeiconsIcon icon={AiComputerIcon} />
                                    {t('Connect your AI assistant')}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setKey('');
                                        setSentTo('');
                                    }}
                                >
                                    {t('Ask for another key')}
                                </Button>
                            </ConnBox>
                        </ConnCard>
                    ) : sentTo ? (
                        <ConnCard gap={10} accent>
                            <ConnTitle icon={Mail01Icon}>{t('Check your email')}</ConnTitle>
                            <ConnText kind="muted">
                                {t('If')} {sentTo}{' '}
                                {t(
                                    'can have another key, a link is on its way. It works once, for 30 minutes, and shows your key.',
                                )}
                            </ConnText>
                            <ConnBox kind="wrap">
                                <Button onClick={() => setSentTo('')}>
                                    {t('Use another email')}
                                </Button>
                            </ConnBox>
                        </ConnCard>
                    ) : (
                        <ConnCard gap={10}>
                            <ConnTitle>{t('Get a key')}</ConnTitle>
                            <ConnBox kind="wrap">
                                <ConnFormField label="Key name">
                                    <ConnField
                                        wide
                                        input={{
                                            value: name,
                                            onChange: setName,
                                            placeholder: 'My app',
                                            label: 'Key name',
                                        }}
                                    />
                                </ConnFormField>
                                <ConnFormField label="Email">
                                    <ConnField
                                        wide
                                        input={{
                                            value: email,
                                            onChange: setEmail,
                                            placeholder: 'you@example.com',
                                            label: 'Email',
                                            type: 'email',
                                        }}
                                    />
                                </ConnFormField>
                            </ConnBox>
                            {formNote ? <ConnText kind="amber">{formNote}</ConnText> : null}
                            <ConnBox kind="wrap">
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => void request()}
                                >
                                    <HugeiconsIcon icon={Mail01Icon} />
                                    {t('Email me a key')}
                                </Button>
                            </ConnBox>
                        </ConnCard>
                    )}
                    <ConnCard gap={8}>
                        <ConnTitle>{t('Revoke a key')}</ConnTitle>
                        <ConnText kind="muted">{t('Paste a key to stop it working.')}</ConnText>
                        <ConnBox kind="line">
                            <ConnField
                                grow
                                input={{
                                    value: revoking,
                                    onChange: setRevoking,
                                    placeholder: 'dtk_…',
                                    label: 'Key to revoke',
                                }}
                            />
                            <ConfirmButton
                                confirmation={{
                                    title: 'Revoke the selected API key?',
                                    action: 'Revoke',
                                }}
                                variant="outline-danger"
                                onClick={() => void revoke()}
                            >
                                {t('Revoke key')}
                            </ConfirmButton>
                        </ConnBox>
                        {revokeNote ? <ConnText kind="muted">{revokeNote}</ConnText> : null}
                    </ConnCard>
                </>
            )}
        </SettingsFrame>
    );
}
