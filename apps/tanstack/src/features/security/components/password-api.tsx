import { useEffect, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { useHost } from '@/hooks/use-host';

import { ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, muted, Panel, SecretField, SPLIT, WorkForm } from './security-ui';
import { WorkSkeleton } from './skeletons';

const endpoint = '/api/password/check-leaked';
const shellExample = (origin: string) => `curl -X POST ${origin}${endpoint} \\
  -H "Content-Type: application/json" \\
  -d '{"password":"password123"}'`;
const javascript = `const response = await fetch('${endpoint}', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: 'password123' }),
});
const { leaked } = await response.json();`;

function Snippet({ text }: { text: string }) {
    return (
        <pre className="overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono text-xs leading-relaxed dark:bg-black/25">
            <code>{text}</code>
        </pre>
    );
}

/** What Save / Share keep: the endpoint, both request examples and the last response (never the typed password). */
function apiReport(origin: string, response: string): Report {
    const cards = [
        {
            label: 'Endpoint',
            text: `POST ${endpoint}`,
            detail: 'Body: { password: string } · Response: { leaked: boolean }',
        },
        { label: 'cURL', text: shellExample(origin) },
        { label: 'JavaScript', text: javascript },
        ...(response ? [{ label: 'Last response', text: response }] : []),
    ];
    return {
        cards,
        text: cards
            .map(({ label, text, detail }) => [label, ...(detail ? [detail] : []), text].join('\n'))
            .join('\n\n'),
    };
}

export default function PasswordApi({ operation }: { operation: Operation }) {
    const host = useHost();
    const origin = host ? window.location.origin : 'http://localhost:3100';
    const [language, setLanguage] = useState<'curl' | 'js'>('curl');
    const [password, setPassword] = useState('password123');
    const [output, setOutput] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const example = language === 'curl' ? shellExample(origin) : javascript;
    const { publish } = operation;
    useEffect(() => {
        publish(apiReport(origin, output));
    }, [origin, output, publish]);
    const run = async () => {
        setOutput('');
        setError('');
        setBusy(true);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });
            const body = await response.json();
            setOutput(JSON.stringify(body, null, 2));
            if (!response.ok) setError(`HTTP ${response.status}`);
        } catch {
            setError('The request could not be completed.');
        } finally {
            setBusy(false);
        }
    };
    return (
        <div data-enter-group className={SPLIT}>
            <Panel fill title="Endpoint" actions={<CopyChip text={endpoint} what="endpoint" />}>
                <div className="grid gap-5 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-brand-50 px-2 py-1 font-mono text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                            POST
                        </span>
                        <code className="text-sm break-all">{endpoint}</code>
                    </div>
                    <p className={muted}>
                        Checks whether a password appears in known data breaches. Send it as JSON;
                        the answer is a single boolean.
                    </p>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
                            <dt className="font-medium">Request body</dt>
                            <dd className={muted}>
                                <code>password</code> · string, required
                            </dd>
                        </div>
                        <div className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
                            <dt className="font-medium">Response body</dt>
                            <dd className={muted}>
                                <code>leaked</code> · boolean
                            </dd>
                        </div>
                    </dl>
                    <section className="grid gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-medium">Example request</h3>
                            <div className="flex items-center gap-2">
                                <Segmented
                                    variant="options"
                                    ariaLabel="Example language"
                                    value={language}
                                    onChange={setLanguage}
                                    items={[
                                        { value: 'curl', label: 'cURL' },
                                        { value: 'js', label: 'JavaScript' },
                                    ]}
                                />
                                <CopyChip text={example} what="request example" iconOnly />
                            </div>
                        </div>
                        <Snippet text={example} />
                    </section>
                    <section className="grid gap-2">
                        <h3 className="text-sm font-medium">Example response</h3>
                        <Snippet text={JSON.stringify({ leaked: true }, null, 2)} />
                    </section>
                </div>
            </Panel>
            <Panel fill title="Try it">
                <WorkForm
                    action="Send request"
                    busy={busy}
                    disabled={!password}
                    run={() => void run()}
                >
                    <fieldset disabled={busy} className="w-full">
                        <SecretField
                            label="Sample password"
                            value={password}
                            onChange={setPassword}
                        />
                    </fieldset>
                    <p className={muted}>
                        Use a sample value: this request sends it to the server.
                    </p>
                </WorkForm>
                {/* Before the first request: what will show up here, instead of an empty panel */}
                {!error && !output && (
                    <div className="flex flex-1 border-t border-slate-200 dark:border-white/10">
                        {busy ? (
                            <WorkSkeleton kind="response" label="Sending the request…" />
                        ) : (
                            <Empty
                                task="password-api"
                                title="The response will appear here"
                                onSample={() => void run()}
                            >
                                Send the request to see what the API returns: a JSON body with{' '}
                                <code>leaked</code> set to true or false.
                            </Empty>
                        )}
                    </div>
                )}
                {(error || output) && (
                    <div
                        key={output || error}
                        aria-live="polite"
                        className="sec-swap grid gap-3 border-t border-slate-200 p-4 dark:border-white/10"
                    >
                        <ToolError message={error} />
                        {output && (
                            <>
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-medium">Response</h3>
                                    <CopyChip text={output} what="response" />
                                </div>
                                <Snippet text={output} />
                            </>
                        )}
                    </div>
                )}
            </Panel>
        </div>
    );
}
