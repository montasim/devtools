import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import {
    OverlayDialog,
    OverlayField,
    OverlayInput,
    OverlayLayout,
    OverlayPills,
    OverlaySegments,
    OverlaySwitch,
    OverlayText,
    ShareLinkPreview,
} from '@/components/ui/overlays';
import { formatProblem } from '@/lib/field-rules';
import { openAssistant, openEmail } from '@/lib/share-actions';
import { t } from '@/lib/language';

const WAYS = ['Link', 'Email', 'Work with AI'];
const EXPIRY = ['1 hour', '1 day', '7 days', '30 days', 'Never'];
const ASKS: Record<string, string> = {
    'Explain this': 'Explain this JSON',
    'Find problems': 'Find problems in this JSON',
    'Summarize it': 'Summarize this JSON',
    'Suggest improvements': 'Suggest improvements to this JSON',
};
const ASSISTANTS = ['ChatGPT', 'Claude', 'Gemini'];
const LINK = 'https://devtoolsn.vercel.app/k3Lm9';

export default function SavePage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [way, setWay] = useState(state === 'err' ? 'Work with AI' : 'Link');
    const [ask, setAsk] = useState('Find problems in this JSON');
    const [to, setTo] = useState('');
    const [title, setTitle] = useState('orders-api-response');
    const [expiry, setExpiry] = useState('7 days');
    const [locked, setLocked] = useState(false);
    const ai = way === 'Work with AI';
    const form = state === 'empty' && way === 'Link';
    const terms = `Anyone with the link · ${expiry === 'Never' ? 'never expires' : `expires in ${expiry}`}${locked ? ' · password needed' : ''}`;
    return (
        <AppShell
            toolName="Save and Share"
            page=""

            overlay={(size) => (
                <OverlayDialog
                    placement={size === 'phone' ? 'sheet' : 'center'}
                    width={520}
                    title="Share this result"
                >
                    <OverlaySegments
                        label="How to share"
                        options={WAYS}
                        value={way}
                        onChange={setWay}
                    />
                    {ai ? (
                        <>
                            <OverlayText kind="strong">{t('What should the AI do?')}</OverlayText>
                            <OverlayInput
                                label="What should the AI do?"
                                placeholder={t('Explain this and point out problems')}
                                value={ask}
                                onChange={setAsk}
                            />
                            <OverlayPills
                                label="Suggestions"
                                options={Object.keys(ASKS)}
                                value="Find problems"
                                onChange={(next) => setAsk(ASKS[next] ?? next)}
                            />
                            <OverlayText kind="strong">{t('Open in')}</OverlayText>
                            <OverlayLayout kind="grow">
                                {ASSISTANTS.map((name) => (
                                    <Button
                                        key={name}
                                        disabled={!ask.trim()}
                                        onClick={() => openAssistant(name, ask, LINK)}
                                    >
                                        {name}
                                    </Button>
                                ))}
                            </OverlayLayout>
                        </>
                    ) : form ? (
                        <>
                            <OverlayLayout kind="stack">
                                <OverlayField label="Title">
                                    <OverlayInput
                                        label="Title"
                                        placeholder={t('A name to find it by')}
                                        value={title}
                                        onChange={setTitle}
                                    />
                                </OverlayField>
                                <OverlayField label="Description (optional)">
                                    <OverlayInput
                                        kind="area"
                                        label="Description"
                                        placeholder={t(
                                            'Checkout API response from staging, for the bug report',
                                        )}
                                    />
                                </OverlayField>
                                <OverlayText kind="muted-xs">{t('Link expires')}</OverlayText>
                                <OverlaySegments
                                    label="Link expires"
                                    options={EXPIRY}
                                    value={expiry}
                                    onChange={setExpiry}
                                />
                                <OverlaySwitch label="Require a password" onChange={setLocked} />
                            </OverlayLayout>
                            <OverlayLayout>
                                <OverlayText kind="muted-xs">{terms}</OverlayText>
                                <OverlayText kind="spacer" />
                                <Button
                                    variant="primary"
                                    onClick={() =>
                                        void navigate({
                                            to: '/design/pages/$pageId',
                                            params: { pageId: 'save' },
                                            search: { state: 'ready' },
                                        })
                                    }
                                >
                                    {t('Create link')}
                                </Button>
                            </OverlayLayout>
                        </>
                    ) : (
                        <>
                            {way === 'Email' ? null : (
                                <ShareLinkPreview
                                    url="devtoolsn.vercel.app/k3Lm9"
                                    href={LINK}
                                    note={t('Copied · {{a}}', {
                                        a: terms.replace('Anyone', 'anyone'),
                                    })}
                                    change="Change"
                                />
                            )}
                            <OverlayLayout kind="section">
                                <OverlayText kind="strong-sm">{t('Email this link')}</OverlayText>
                                <OverlayLayout kind="field">
                                    <OverlayInput
                                        label="Email address"
                                        placeholder="name@example.com"
                                        kind="prompt"
                                        value={to}
                                        onChange={setTo}
                                        problem={formatProblem('email', to)}
                                    />
                                    <Button
                                        disabled={!to.trim() || Boolean(formatProblem('email', to))}
                                        onClick={() =>
                                            openEmail(
                                                to,
                                                title,
                                                `Here is the JSON formatter result.\n\n${LINK}`,
                                            )
                                        }
                                    >
                                        {t('Send')}
                                    </Button>
                                </OverlayLayout>
                            </OverlayLayout>
                            <OverlayLayout>
                                <Button
                                    variant="ghost"
                                    onClick={() => void navigate({ to: '/library' })}
                                >
                                    {t('View in Library')}
                                </Button>
                                <OverlayText kind="spacer" />
                                <Button
                                    variant="primary"
                                    onClick={() =>
                                        void navigate({
                                            to: '/tools/$toolId',
                                            params: { toolId: 'json-studio' },
                                        })
                                    }
                                >
                                    {t('Done')}
                                </Button>
                            </OverlayLayout>
                        </>
                    )}
                </OverlayDialog>
            )}
        >
            {(size) => <ToolBackdrop size={size} />}
        </AppShell>
    );
}
