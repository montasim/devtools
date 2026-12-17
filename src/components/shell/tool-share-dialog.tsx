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
import { openAssistant, openEmail } from '@/lib/share-actions';

const WAYS = ['Link', 'Email', 'Work with AI'];
const LINK = 'https://devtoolsn.vercel.app/k3Lm9';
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

export function ToolShareDialog({
    title,
    phone,
    open,
    onClose,
}: {
    title: string;
    phone: boolean;
    open: boolean;
    onClose: () => void;
}) {
    const [way, setWay] = useState('Link');
    const [prompt, setPrompt] = useState(ASKS['Explain this'] ?? '');
    const [locked, setLocked] = useState(false);
    const [password, setPassword] = useState('');
    const [to, setTo] = useState('');
    const [message, setMessage] = useState('');
    const navigate = useNavigate();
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
            {way === 'Work with AI' ? (
                <>
                    <OverlayInput
                        label="What should the AI do?"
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
                        {ASSISTANTS.map((assistant) => (
                            <Button
                                key={assistant.name}
                                disabled={!prompt.trim()}
                                onClick={() => {
                                    openAssistant(assistant.name, prompt, LINK);
                                    onClose();
                                }}
                            >
                                <HugeiconsIcon icon={assistant.icon} />
                                {assistant.name}
                            </Button>
                        ))}
                    </OverlayLayout>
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
                        <OverlayText kind="muted-xs">Sends a link, never the file</OverlayText>
                        <OverlayText kind="spacer" />
                        <Button
                            variant="primary"
                            disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())}
                            onClick={() => {
                                openEmail(
                                    to,
                                    `${title} result`,
                                    `${message.trim() || `Here is the ${title} result.`}\n\n${LINK}`,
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
                    <ShareLinkPreview
                        url="devtoolsn.vercel.app/k3Lm9"
                        note={
                            locked
                                ? 'Copied · needs the password · expires in 7 days'
                                : 'Copied · anyone with the link · expires in 7 days'
                        }
                        change="Change"
                    />
                    <OverlaySwitch label="Require a password" onChange={setLocked} />
                    {locked ? (
                        <OverlayInput
                            label="Password"
                            type="password"
                            placeholder="Choose a password"
                            value={password}
                            onChange={setPassword}
                        />
                    ) : null}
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
                        <Button
                            variant="primary"
                            disabled={locked && password.length < 4}
                            onClick={onClose}
                        >
                            Done
                        </Button>
                    </OverlayLayout>
                </>
            )}
        </OverlayDialog>
    );
}
