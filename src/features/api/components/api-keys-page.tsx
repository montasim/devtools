import { Alert02Icon, CheckmarkCircle02Icon, Mail01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { taskLink } from '@/features/json/tasks/registry';
import { ToolError } from '@/features/security/components/security-results';
import { muted, SecretField, TextField } from '@/features/security/components/security-ui';
import { cn } from '@/lib/utils';

export const CARD =
    'flex flex-col rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900';

export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className={CARD}>
            <header className="flex min-h-11 items-center border-b border-slate-200 px-4 dark:border-white/10">
                <h2 className="text-sm font-semibold">{title}</h2>
            </header>
            <div className="grid flex-1 content-start gap-4 p-4">{children}</div>
        </section>
    );
}

function Notice({ ok, title, children }: { ok?: boolean; title: string; children: ReactNode }) {
    return (
        <div
            aria-live="polite"
            className={cn(
                'sec-swap flex gap-3 rounded-lg border p-3 text-sm',
                ok
                    ? 'border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-100'
                    : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100',
            )}
        >
            <HugeiconsIcon
                icon={ok ? CheckmarkCircle02Icon : Alert02Icon}
                size={18}
                className="mt-0.5 shrink-0"
            />
            <div className="grid gap-1">
                <p className="font-medium">{title}</p>
                <div className="opacity-90">{children}</div>
            </div>
        </div>
    );
}

async function call(path: string, init: RequestInit) {
    const response = await fetch(path, init);
    const data = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
    } & Record<string, unknown>;
    if (!response.ok) throw new Error(data.error?.message ?? `HTTP ${response.status}`);
    return data;
}

// A token works once: one request per token, shared by every render that asks (React may run the
// effect twice), or the second call would fail and hide the key the first one made
const confirmations = new Map<string, Promise<Record<string, unknown>>>();
const confirm = (token: string) => {
    let p = confirmations.get(token);
    if (!p) {
        p = call('/api/v1/keys/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
        });
        confirmations.set(token, p);
    }
    return p;
};

/** The new key, shown once after the email link is opened. */
function NewKey({ token, onRestart }: { token: string; onRestart: () => void }) {
    const [state, setState] = useState<
        | { status: 'busy' }
        | { status: 'done'; key: string; name: string }
        | { status: 'failed'; message: string }
    >({ status: 'busy' });
    useEffect(() => {
        let live = true;
        confirm(token)
            .then(
                (d) =>
                    live && setState({ status: 'done', key: String(d.key), name: String(d.name) }),
            )
            .catch((e: Error) => live && setState({ status: 'failed', message: e.message }));
        return () => {
            live = false;
        };
    }, [token]);

    if (state.status === 'busy')
        return (
            <div className="grid gap-3" aria-label="Making your key">
                <span className="sk h-4 w-40 rounded" />
                <span className="sk h-10 w-full rounded-lg" />
            </div>
        );
    if (state.status === 'failed')
        return (
            <div className="grid gap-3">
                <Notice title="This link can’t be used">{state.message}</Notice>
                <Button
                    variant="outline"
                    size="sm"
                    className="justify-self-start"
                    onClick={onRestart}
                >
                    Ask for a new key
                </Button>
            </div>
        );
    return (
        <div className="grid gap-3">
            <Notice ok title={`Your key “${state.name}” is ready`}>
                Copy it now: it is shown only this once, and DevTools keeps only a fingerprint of
                it.
            </Notice>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5 pl-3 dark:border-white/10 dark:bg-white/5">
                <code className="min-w-0 flex-1 truncate font-mono text-sm">{state.key}</code>
                <CopyChip text={state.key} what="API key" />
            </div>
            <p className={muted}>
                Send it as <code>Authorization: Bearer {state.key.slice(0, 8)}…</code> with every
                call. Keep it out of code you publish; store it as an environment variable.
            </p>
        </div>
    );
}

/** /api-keys — ask for a key (confirmed by email), see it once, and revoke one. */
export function ApiKeysPage() {
    // The email link carries its one-time token in the fragment (#confirm=…). Read after mount (the
    // server never sees it) and only once, then take it out of the address bar and history.
    // null: not read yet.
    const [token, setToken] = useState<string | null>(null);
    const read = useRef<string | null>(null);
    useEffect(() => {
        if (read.current === null) {
            read.current = new URLSearchParams(window.location.hash.slice(1)).get('confirm') ?? '';
            if (read.current) history.replaceState(null, '', window.location.pathname);
        }
        setToken(read.current);
    }, []);

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [asking, setAsking] = useState(false);
    const [sent, setSent] = useState('');
    const [askError, setAskError] = useState('');
    const ask = async () => {
        setAsking(true);
        setAskError('');
        try {
            const d = await call('/api/v1/keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email }),
            });
            setSent(String(d.message));
        } catch (e) {
            setAskError((e as Error).message);
        } finally {
            setAsking(false);
        }
    };

    const [revokeKey, setRevokeKey] = useState('');
    const [revoking, setRevoking] = useState(false);
    const [revoked, setRevoked] = useState(false);
    const [revokeError, setRevokeError] = useState('');
    const revoke = async () => {
        setRevoking(true);
        setRevokeError('');
        setRevoked(false);
        try {
            await call('/api/v1/keys/current', {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${revokeKey.trim()}` },
            });
            setRevoked(true);
            setRevokeKey('');
        } catch (e) {
            setRevokeError((e as Error).message);
        } finally {
            setRevoking(false);
        }
    };

    return (
        <main
            id="main"
            className="min-h-0 flex-1 overflow-y-auto pointer-fine:[scrollbar-gutter:stable]"
        >
            <div data-enter-group className="px-6 py-6 sm:px-8 pointer-fine:sm:pr-[22px]">
                <header className="mb-6">
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                        API keys
                    </h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Use the DevTools tools from your own code. A key is free; it comes by email.
                    </p>
                </header>
                <div className="grid gap-3 lg:grid-cols-2">
                    <Section title={token ? 'Your new key' : 'Get a key'}>
                        {token ? (
                            <NewKey token={token} onRestart={() => setToken('')} />
                        ) : sent ? (
                            <>
                                <Notice ok title="Check your email">
                                    {sent}
                                </Notice>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="justify-self-start"
                                    onClick={() => setSent('')}
                                >
                                    Ask for another key
                                </Button>
                            </>
                        ) : (
                            <form
                                className="grid gap-4"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    void ask();
                                }}
                            >
                                <TextField
                                    label="Key name"
                                    placeholder="e.g. My app"
                                    value={name}
                                    maxLength={60}
                                    onChange={(e) => setName(e.target.value)}
                                />
                                <TextField
                                    label="Email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                                <p className={muted}>
                                    <HugeiconsIcon
                                        icon={Mail01Icon}
                                        size={14}
                                        className="mr-1 inline align-[-2px]"
                                    />
                                    We email you a link; opening it shows the key once. Your address
                                    is kept with the key and used for nothing else.
                                </p>
                                <ToolError message={askError} />
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="sm"
                                    className="justify-self-start"
                                    disabled={asking || !name.trim() || !email.trim()}
                                >
                                    {asking ? 'Sending…' : 'Email me a key'}
                                </Button>
                            </form>
                        )}
                    </Section>
                    <Section title="Revoke a key">
                        <form
                            className="grid gap-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                void revoke();
                            }}
                        >
                            <SecretField
                                label="API key"
                                value={revokeKey}
                                onChange={setRevokeKey}
                                placeholder="dtk_…"
                            />
                            <p className={muted}>
                                A revoked key stops working within a minute, everywhere. It can’t be
                                turned back on; ask for a new one instead.
                            </p>
                            {revoked && (
                                <Notice ok title="Revoked">
                                    That key no longer works.
                                </Notice>
                            )}
                            <ToolError message={revokeError} />
                            <Button
                                type="submit"
                                variant="outline"
                                size="sm"
                                className="justify-self-start"
                                disabled={revoking || !revokeKey.trim().startsWith('dtk_')}
                            >
                                {revoking ? 'Revoking…' : 'Revoke key'}
                            </Button>
                        </form>
                    </Section>
                </div>
                <section className={cn(CARD, 'mt-3 p-4')}>
                    <h2 className="text-sm font-semibold">Using the API</h2>
                    <p className={cn(muted, 'mt-1')}>
                        Each tool has an <strong className="font-medium">API</strong> tab with its
                        endpoints, examples and a form to try them. Start with{' '}
                        <Link
                            {...taskLink('json-api')}
                            className="text-brand-700 hover:underline dark:text-brand-300"
                        >
                            the JSON API
                        </Link>
                        , or import the{' '}
                        <a
                            href="/api/v1/openapi.json"
                            target="_blank"
                            rel="noreferrer"
                            className="text-brand-700 hover:underline dark:text-brand-300"
                        >
                            OpenAPI spec
                        </a>{' '}
                        into Postman or a code generator.
                    </p>
                </section>
            </div>
            <SiteFooter />
        </main>
    );
}
