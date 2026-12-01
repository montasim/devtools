import { useEffect, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { TaskId } from '@/features/json/tasks/registry';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, muted, Panel, SPLIT, WorkForm } from '@/features/security/components/security-ui';
import type { Operation, Report } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { useHost } from '@/hooks/use-host';
import { cn } from '@/lib/utils';

interface Field {
    name: string;
    label: string;
    initial: string;
    multiline?: boolean;
}
export interface ApiSpec {
    task: TaskId;
    endpoint: string;
    description: string;
    /** "name · type, required" lines for the request and response bodies. */
    request: [string, string][];
    response: [string, string][];
    /** The Try it form; its values are the request body. */
    fields: Field[];
    exampleResponse: object;
    rateLimit: string;
}

function Snippet({ text }: { text: string }) {
    return (
        <pre className="overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono text-xs leading-relaxed dark:bg-black/25">
            <code>{text}</code>
        </pre>
    );
}

const exampleBody = (spec: ApiSpec) =>
    Object.fromEntries(spec.fields.filter((f) => f.initial).map((f) => [f.name, f.initial]));
const shell = (spec: ApiSpec, origin: string) => `curl -X POST ${origin}${spec.endpoint} \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(exampleBody(spec)).replace(/'/g, "'\\''")}'`;
const javascript = (spec: ApiSpec) => `const response = await fetch('${spec.endpoint}', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(${JSON.stringify(exampleBody(spec))}),
});
const result = await response.json();`;

/** What Save / Share keep: the endpoint, the request examples and the last response. */
function apiReport(spec: ApiSpec, origin: string, response: string): Report {
    const cards = [
        {
            label: 'Endpoint',
            text: `POST ${spec.endpoint}`,
            detail: `Body: ${spec.request.map(([n]) => n).join(', ')} · Response: ${spec.response.map(([n]) => n).join(', ')}`,
        },
        { label: 'cURL', text: shell(spec, origin) },
        { label: 'JavaScript', text: javascript(spec) },
        ...(response ? [{ label: 'Last response', text: response }] : []),
    ];
    return {
        cards,
        text: cards
            .map(({ label, text, detail }) => [label, ...(detail ? [detail] : []), text].join('\n'))
            .join('\n\n'),
    };
}

/** An endpoint's reference (body, responses, examples) next to a form that calls it. */
export function ApiPage({ spec, operation }: { spec: ApiSpec; operation: Operation }) {
    const host = useHost();
    const origin = host ? window.location.origin : 'http://localhost:3100';
    const [language, setLanguage] = useState<'curl' | 'js'>('curl');
    const [values, setValues] = useState(() =>
        Object.fromEntries(spec.fields.map((f) => [f.name, f.initial])),
    );
    const [output, setOutput] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const example = language === 'curl' ? shell(spec, origin) : javascript(spec);
    const { publish } = operation;
    useEffect(() => {
        publish(apiReport(spec, origin, output));
    }, [origin, output, publish, spec]);

    const body = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
    const run = async () => {
        setOutput('');
        setError('');
        setBusy(true);
        try {
            const response = await fetch(spec.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            setOutput(JSON.stringify(await response.json(), null, 2));
            if (!response.ok) setError(`HTTP ${response.status}`);
        } catch {
            setError('The request could not be completed.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                title="Endpoint"
                actions={<CopyChip text={spec.endpoint} what="endpoint" />}
            >
                <div className="grid gap-5 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-brand-50 px-2 py-1 font-mono text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                            POST
                        </span>
                        <code className="text-sm break-all">{spec.endpoint}</code>
                    </div>
                    <p className={muted}>{spec.description}</p>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        {(
                            [
                                ['Request body', spec.request],
                                ['Response body', spec.response],
                            ] as const
                        ).map(([title, rows]) => (
                            <div
                                key={title}
                                className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                            >
                                <dt className="font-medium">{title}</dt>
                                {rows.map(([name, about]) => (
                                    <dd key={name} className={muted}>
                                        <code>{name}</code> · {about}
                                    </dd>
                                ))}
                            </div>
                        ))}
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
                        <Snippet text={JSON.stringify(spec.exampleResponse, null, 2)} />
                    </section>
                    <p className={cn(muted, 'text-xs')}>{spec.rateLimit}</p>
                </div>
            </Panel>
            <Panel fill title="Try it">
                <WorkForm
                    action="Send request"
                    busy={busy}
                    disabled={!Object.keys(body).length}
                    run={() => void run()}
                >
                    <fieldset disabled={busy} className="grid w-full gap-3">
                        {spec.fields.map((f) => (
                            <label key={f.name} className="grid gap-1.5 text-sm">
                                <span className="font-medium">
                                    {f.label} <code className={cn(muted, 'text-xs')}>{f.name}</code>
                                </span>
                                {f.multiline ? (
                                    <textarea
                                        value={values[f.name]}
                                        onChange={(e) =>
                                            setValues({ ...values, [f.name]: e.target.value })
                                        }
                                        rows={4}
                                        className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:bg-white dark:border-white/10 dark:bg-white/5"
                                    />
                                ) : (
                                    <input
                                        value={values[f.name]}
                                        onChange={(e) =>
                                            setValues({ ...values, [f.name]: e.target.value })
                                        }
                                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm outline-none focus:border-brand-400 focus:bg-white dark:border-white/10 dark:bg-white/5"
                                    />
                                )}
                            </label>
                        ))}
                    </fieldset>
                </WorkForm>
                {!error && !output && (
                    <div className="flex flex-1 border-t border-slate-200 dark:border-white/10">
                        {busy ? (
                            <WorkSkeleton kind="response" label="Sending the request…" />
                        ) : (
                            <Empty
                                task={spec.task}
                                title="The response will appear here"
                                onSample={() => void run()}
                            >
                                Send the request to see what the API returns.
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

export const TEMP_EMAIL_API: ApiSpec = {
    task: 'temp-email-api',
    endpoint: '/api/temp-email/check',
    description:
        'Checks whether an address or domain belongs to a disposable (temporary) email provider. Send an email or a domain; subdomains count as their parent.',
    request: [
        ['email', 'string — an address; its domain is checked'],
        ['domain', 'string — or a domain on its own'],
    ],
    response: [
        ['disposable', 'boolean'],
        ['domain', 'string — the domain that was checked'],
    ],
    fields: [
        { name: 'email', label: 'Email address', initial: 'user@mailinator.com' },
        { name: 'domain', label: 'Domain', initial: '' },
    ],
    exampleResponse: { disposable: true, domain: 'mailinator.com' },
    rateLimit: 'Up to 100 requests a minute from one address. Nothing you send is stored.',
};

export const SPAM_API: ApiSpec = {
    task: 'spam-api',
    endpoint: '/api/spam-words/check',
    description:
        'Finds spam trigger words in a subject line or message, with a risk level from the number and density of triggers.',
    request: [['text', 'string, required — up to 100,000 characters']],
    response: [
        ['spam', 'boolean — any trigger found'],
        ['risk', "'none' | 'low' | 'medium' | 'high'"],
        ['words', '{ word, category, count }[]'],
    ],
    fields: [
        {
            name: 'text',
            label: 'Text',
            multiline: true,
            initial: 'Act now! Get rich quick with this 100% free offer.',
        },
    ],
    exampleResponse: {
        spam: true,
        risk: 'medium',
        words: [{ word: 'act now', category: 'Urgency', count: 1 }],
    },
    rateLimit: 'Up to 100 requests a minute from one address. Nothing you send is stored.',
};
