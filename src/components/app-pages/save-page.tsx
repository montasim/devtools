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

const WAYS = ['Link', 'Email', 'Work with AI'];
const EXPIRY = ['1 hour', '1 day', '7 days', '30 days', 'Never'];
const ASKS = ['Explain this', 'Find problems', 'Summarize it', 'Suggest improvements'];
const ASSISTANTS = ['ChatGPT', 'Claude', 'Gemini'];

export default function SavePage({ state }: { state: string }) {
    const ai = state === 'err';
    const form = state === 'empty';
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
                        value={ai ? 'Work with AI' : 'Link'}
                    />
                    {ai ? (
                        <>
                            <OverlayText kind="strong">What should the AI do?</OverlayText>
                            <OverlayInput
                                label="What should the AI do?"
                                value="Find problems in this JSON"
                            />
                            <OverlayPills
                                label="Suggestions"
                                options={ASKS}
                                value="Find problems"
                            />
                            <OverlayText kind="strong">Open in</OverlayText>
                            <OverlayLayout kind="grow">
                                {ASSISTANTS.map((name) => (
                                    <Button key={name}>{name}</Button>
                                ))}
                            </OverlayLayout>
                        </>
                    ) : form ? (
                        <>
                            <OverlayLayout kind="stack">
                                <OverlayField label="Title">
                                    <OverlayInput label="Title" value="orders-api-response" />
                                </OverlayField>
                                <OverlayField label="Description (optional)">
                                    <OverlayInput
                                        kind="area"
                                        label="Description"
                                        placeholder="Checkout API response from staging, for the bug report"
                                    />
                                </OverlayField>
                                <OverlayText kind="muted-xs">Link expires</OverlayText>
                                <OverlaySegments
                                    label="Link expires"
                                    options={EXPIRY}
                                    value="7 days"
                                />
                                <OverlaySwitch label="Require a password" />
                            </OverlayLayout>
                            <OverlayLayout>
                                <OverlayText kind="muted-xs">
                                    Anyone with the link · expires in 7 days
                                </OverlayText>
                                <OverlayText kind="spacer" />
                                <Button variant="primary">Create link</Button>
                            </OverlayLayout>
                        </>
                    ) : (
                        <>
                            <ShareLinkPreview
                                url="devtoolsn.vercel.app/k3Lm9"
                                note="Copied · anyone with the link · expires in 7 days"
                                change="Change"
                            />
                            <OverlayLayout kind="section">
                                <OverlayText kind="strong-sm">Email this link</OverlayText>
                                <OverlayLayout kind="field">
                                    <OverlayInput
                                        label="Email address"
                                        placeholder="name@example.com"
                                        kind="prompt"
                                    />
                                    <Button>Send</Button>
                                </OverlayLayout>
                            </OverlayLayout>
                            <OverlayLayout>
                                <Button variant="ghost">View in Library</Button>
                                <OverlayText kind="spacer" />
                                <Button variant="primary">Done</Button>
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
