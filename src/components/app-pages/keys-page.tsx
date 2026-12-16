import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    AiComputerIcon,
    ArrowLeft02Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Mail01Icon,
    ViewIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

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

const STEPS = ['1 · Ask with your email', '2 · Open the link we send', '3 · Call any tool'];

const CALL = [
    'curl -X POST https://devtoolsn.vercel.app/api/v1/tools/json/format \\',
    '  -H "Authorization: Bearer $DEVTOOLS_KEY" \\',
    '  -d \'{"input":"{\\"a\\":1}"}\'',
];

const SAMPLE_KEY = 'dtk_live_8f2c0000000000000000000000000000';

const makeKey = () =>
    `dtk_live_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, '0'),
    ).join('')}`;

export default function KeysPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [key, setKey] = useState(state === 'empty' ? '' : SAMPLE_KEY);
    const [shown, setShown] = useState(false);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [formNote, setFormNote] = useState('');
    const [revoking, setRevoking] = useState('');
    const [revokeNote, setRevokeNote] = useState('');
    const ready = key !== '';
    const request = () => {
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setFormNote('Enter the email to send the key to.');
            return;
        }
        setFormNote('');
        setShown(false);
        setKey(makeKey());
    };
    const revoke = () => {
        const typed = revoking.trim();
        if (!typed) {
            setRevokeNote('Paste a key first.');
            return;
        }
        if (typed === key) setKey('');
        setRevoking('');
        setRevokeNote(
            typed === key ? 'Revoked. It stopped working at once.' : 'No key of yours matches it.',
        );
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
                    API and MCP
                </Button>
            )}
        >
            {() => (
                <>
                    <ConnBox kind="wrap">
                        {STEPS.map((step, index) => (
                            <ConnPill key={step} on={index === (ready ? 2 : 0)}>
                                {step}
                            </ConnPill>
                        ))}
                    </ConnBox>
                    {ready ? (
                        <ConnCard gap={10} accent>
                            <ConnTitle icon={CheckmarkCircle02Icon}>Your new key</ConnTitle>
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
                            <ConnText kind="amber">Copy it now. It won’t be shown again.</ConnText>
                            <ConnCode lines={CALL} />
                            <ConnBox kind="wrap">
                                <Button onClick={() => void navigate({ to: '/mcp' })}>
                                    <HugeiconsIcon icon={AiComputerIcon} />
                                    Connect your AI assistant
                                </Button>
                                <Button onClick={() => setKey('')}>Ask for another key</Button>
                            </ConnBox>
                        </ConnCard>
                    ) : (
                        <ConnCard gap={10}>
                            <ConnTitle>Get a key</ConnTitle>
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
                                <Button variant="primary" size="sm" onClick={request}>
                                    <HugeiconsIcon icon={Mail01Icon} />
                                    Email me a key
                                </Button>
                            </ConnBox>
                        </ConnCard>
                    )}
                    <ConnCard gap={8}>
                        <ConnTitle>Revoke a key</ConnTitle>
                        <ConnText kind="muted">Paste a key to stop it working at once.</ConnText>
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
                                onClick={revoke}
                            >
                                Revoke key
                            </ConfirmButton>
                        </ConnBox>
                        {revokeNote ? <ConnText kind="muted">{revokeNote}</ConnText> : null}
                    </ConnCard>
                </>
            )}
        </SettingsFrame>
    );
}
