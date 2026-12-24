import { ChatGptIcon, ClaudeIcon, GoogleGeminiIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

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
import type { ToolRun } from '@/hooks/use-tool-run';
import { formatProblem } from '@/lib/field-rules';
import { qrImage } from '@/lib/qr';
import { openAssistant, openEmail } from '@/lib/share-actions';
import { createShare, revokeShare } from '@/server/share.functions';
import { EXPIRIES, type Expiry } from '@/server/share-inputs';
import { ASSISTANT_NAMES, useSetting, WORK_WITH_KEY } from '@/stores/settings';
import { useSharedLinks } from '@/stores/shared-links';

const WAYS = ['Link', 'Email', 'Work with AI'];
const ASKS: Record<string, string> = {
    'Explain this': 'Explain this result step by step',
    'Find problems': 'Find problems or mistakes in this result',
    'Summarize it': 'Summarize this result in a few lines',
    'Suggest improvements': 'Suggest how to improve this result',
};
const ASSISTANTS = [
    { name: 'ChatGPT', icon: ChatGptIcon },
    { name: 'Claude', icon: ClaudeIcon },
    { name: 'Gemini', icon: GoogleGeminiIcon },
];

type Made = { url: string; code: string; ownerToken: string; qr: string; note: string };

const lasts = (expiry: Expiry) => (expiry === 'Never' ? 'never expires' : `expires in ${expiry}`);

export function ToolShareDialog({
    title,
    phone,
    open,
    onClose,
    run,
}: {
    title: string;
    phone: boolean;
    open: boolean;
    onClose: () => void;
    run?: ToolRun;
}) {
    const [way, setWay] = useState('Link');
    const [prompt, setPrompt] = useState(ASKS['Explain this'] ?? '');
    const [locked, setLocked] = useState(false);
    const [password, setPassword] = useState('');
    const [expiry, setExpiry] = useState<Expiry>('7 days');
    const [to, setTo] = useState('');
    const [message, setMessage] = useState('');
    const [made, setMade] = useState<Made | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const [copied, setCopied] = useState(false);
    const navigate = useNavigate();
    const addLink = useSharedLinks((state) => state.add);
    const endLink = useSharedLinks((state) => state.end);
    const workWith = useSetting<string[]>(WORK_WITH_KEY, ASSISTANT_NAMES);
    const offered = ASSISTANTS.filter((assistant) => workWith.includes(assistant.name));
    const tool = run?.tool;
    const ready = Boolean(tool && run?.status === 'ready' && tool.effects !== 'secret');
    const resultText = ready && tool && run ? tool.emailText(run.result) : '';
    const carried = made?.url ?? resultText;
    const why = !run
        ? 'What this tool makes stays on this device, so there’s no link to share. Download it and send the file.'
        : tool?.effects === 'secret'
          ? 'Results with secrets are never shared.'
          : 'Paste or type something first. There’s nothing to share yet.';

    const copy = (url: string) =>
        void navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => setProblem('Copy failed. Select the link and copy it.'),
        );

    const create = async () => {
        if (!tool || !run) return;
        setBusy(true);
        setProblem('');
        try {
            const link = await createShare({
                data: {
                    tool: tool.id,
                    title,
                    content:
                        tool.input === 'files'
                            ? resultText
                            : typeof run.input === 'string'
                              ? run.input
                              : JSON.stringify(run.input ?? null),
                    options: run.options,
                    expiry,
                    password: locked ? password : undefined,
                },
            });
            const qr = await qrImage(link.url);
            const note = `${locked ? 'needs the password' : 'anyone with the link'} · ${lasts(expiry)}`;
            setMade({ ...link, qr, note });
            addLink({
                id: link.code,
                url: link.url,
                ownerToken: link.ownerToken,
                title,
                tool: title,
                password: locked,
                expiry: expiry === 'Never' ? 'Always' : expiry,
                views: 0,
                created: 'Today',
                ended: false,
            });
            copy(link.url);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be made.');
        } finally {
            setBusy(false);
        }
    };

    const stop = async () => {
        if (!made) return;
        setBusy(true);
        try {
            await revokeShare({ data: { code: made.code, ownerToken: made.ownerToken } });
            endLink(made.code);
            setMade(null);
            setCopied(false);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be stopped.');
        } finally {
            setBusy(false);
        }
    };

    const linkTab = !ready ? (
        <OverlayText kind="muted-xs">{why}</OverlayText>
    ) : made ? (
        <ShareLinkPreview
            url={made.url}
            qr={made.qr}
            note={`${copied ? 'Copied · ' : ''}${made.note}`}
            change="Stop link"
            onCopy={() => copy(made.url)}
            onChange={() => void stop()}
        />
    ) : (
        <>
            <OverlayPills
                label="Expires"
                options={EXPIRIES}
                value={expiry}
                onChange={(next) => setExpiry(next as Expiry)}
            />
            <OverlaySwitch label="Require a password" onChange={setLocked} />
            {locked ? (
                <OverlayInput
                    label="Password"
                    type="password"
                    placeholder="At least 4 characters"
                    value={password}
                    onChange={setPassword}
                    problem={formatProblem('linkPassword', password)}
                />
            ) : null}
        </>
    );

    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            placement={phone ? 'sheet' : 'center'}
            width={520}
            title={`Share ${title}`}
        >
            <OverlaySegments label="How to share" options={WAYS} value={way} onChange={setWay} />
            {problem ? <OverlayText kind="muted-xs">{problem}</OverlayText> : null}
            {way === 'Work with AI' ? (
                <>
                    <OverlayInput
                        label="What should the AI do?"
                        placeholder="Explain this and point out problems"
                        value={prompt}
                        onChange={setPrompt}
                    />
                    <OverlayPills
                        label="Suggestions"
                        options={Object.keys(ASKS)}
                        value="Explain this"
                        onChange={(ask) => setPrompt(ASKS[ask] ?? ask)}
                    />
                    <OverlayText kind="strong">Open in</OverlayText>
                    <OverlayLayout kind="grow">
                        {offered.map((assistant) => (
                            <Button
                                key={assistant.name}
                                disabled={!prompt.trim() || !carried}
                                onClick={() => {
                                    openAssistant(assistant.name, prompt, carried);
                                    onClose();
                                }}
                            >
                                <HugeiconsIcon icon={assistant.icon} />
                                {assistant.name}
                            </Button>
                        ))}
                    </OverlayLayout>
                    {offered.length ? null : (
                        <OverlayText kind="muted-xs">
                            No assistant is ticked in Settings → AI workspace → Work with.
                        </OverlayText>
                    )}
                    {!ready ? <OverlayText kind="muted-xs">{why}</OverlayText> : null}
                </>
            ) : way === 'Email' ? (
                <>
                    <OverlayField label="To">
                        <OverlayInput
                            label="Email address"
                            type="email"
                            placeholder="name@example.com"
                            value={to}
                            onChange={setTo}
                            problem={formatProblem('email', to)}
                        />
                    </OverlayField>
                    <OverlayField label="Message (optional)">
                        <OverlayInput
                            kind="area"
                            label="Message"
                            placeholder={`Here is the ${title} result.`}
                            value={message}
                            onChange={setMessage}
                        />
                    </OverlayField>
                    <OverlayLayout>
                        <OverlayText kind="muted-xs">
                            {made ? 'Sends the link' : 'Sends the result as text'}
                        </OverlayText>
                        <OverlayText kind="spacer" />
                        <Button
                            variant="primary"
                            disabled={!to.trim() || Boolean(formatProblem('email', to)) || !carried}
                            onClick={() => {
                                openEmail(
                                    to,
                                    `${title} result`,
                                    `${message.trim() || `Here is the ${title} result.`}\n\n${carried}`,
                                );
                                onClose();
                            }}
                        >
                            Send
                        </Button>
                    </OverlayLayout>
                </>
            ) : (
                <>
                    {linkTab}
                    <OverlayLayout>
                        <Button
                            variant="ghost"
                            onClick={() => {
                                onClose();
                                void navigate({ to: '/library' });
                            }}
                        >
                            View in Library
                        </Button>
                        <OverlayText kind="spacer" />
                        {ready && !made ? (
                            <Button
                                variant="primary"
                                disabled={busy || (locked && password.length < 4)}
                                onClick={() => void create()}
                            >
                                {busy ? 'Creating…' : 'Create link'}
                            </Button>
                        ) : (
                            <Button variant="primary" onClick={onClose}>
                                Done
                            </Button>
                        )}
                    </OverlayLayout>
                </>
            )}
        </OverlayDialog>
    );
}
