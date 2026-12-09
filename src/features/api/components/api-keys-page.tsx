import {
    Alert02Icon,
    ApiIcon,
    ArrowRight01Icon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    FileScriptIcon,
    Key01Icon,
    Mail01Icon,
    MailSend01Icon,
    PlugSocketIcon,
    SourceCodeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, type LinkProps } from '@tanstack/react-router';
import {
    type ComponentProps,
    type FormEvent,
    type ReactNode,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { taskLink } from '@/features/json/tasks/registry';
import { ConfirmDialog } from '@/features/library/components/confirm-delete-dialog';
import { ToolError } from '@/features/security/components/security-results';
import { muted, SecretField } from '@/features/security/components/security-ui';
import { useHost } from '@/hooks/use-host';
import { cn } from '@/lib/utils';

import { IconTile, KeyArt, PageHero, SentArt } from './page-art';
import { apiKeyError } from '@/lib/validate';
import { FieldError } from '@/features/utilities/components/kit';

export const CARD =
    'flex flex-col rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900';

export function Section({
    title,
    icon,
    aside,
    className,
    children,
}: {
    title: string;
    icon?: IconSvgElement;
    /** Shown at the header's right end. */
    aside?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section className={cn(CARD, className)}>
            <header className="flex min-h-11 items-center gap-2.5 border-b border-slate-200 px-4 py-2 dark:border-white/10">
                {icon && <IconTile icon={icon} />}
                <h2 className="text-sm font-semibold">{title}</h2>
                {aside && <div className="ml-auto">{aside}</div>}
            </header>
            <div className="grid flex-1 content-start gap-4 p-4">{children}</div>
        </section>
    );
}

function Notice({ ok, title, children }: { ok?: boolean; title: string; children: ReactNode }) {
    return (
        <div
            role={ok ? 'status' : 'alert'}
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
                className="status-pop mt-0.5 shrink-0"
            />
            <div className="grid gap-1">
                <p className="font-medium">{title}</p>
                <div className="opacity-90">{children}</div>
            </div>
        </div>
    );
}

/** A labelled input with its problem under it (shown after a submit). */
function Field({
    label,
    error,
    ...props
}: ComponentProps<typeof Input> & { label: string; error?: string }) {
    const id = useId();
    return (
        <div className="grid w-full gap-1.5">
            <label className="text-sm font-medium" htmlFor={id}>
                {label}
            </label>
            <Input
                id={id}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? `${id}-e` : undefined}
                {...props}
            />
            {error && (
                <p id={`${id}-e`} className="status-pop text-xs text-rose-600 dark:text-rose-400">
                    {error}
                </p>
            )}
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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_AFTER = 30;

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

/** A block of code with Copy in its corner. */
function CodeBlock({ code, what }: { code: string; what: string }) {
    return (
        <div className="relative rounded-lg border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5">
            <CopyChip text={code} what={what} className="absolute top-2 right-2" />
            <pre className="p-3 pr-24 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                {code}
            </pre>
        </div>
    );
}

/** Step 3: the email link was opened. Makes the key and shows it, once, with what to do next. */
function NewKey({ token, onRestart }: { token: string; onRestart: () => void }) {
    const [state, setState] = useState<
        | { status: 'busy' }
        | { status: 'done'; key: string; name: string }
        | { status: 'failed'; message: string }
    >({ status: 'busy' });
    const [copied, setCopied] = useState(false);
    const origin = useHost() ? window.location.origin : 'https://devtools.example';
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
    // The key can't be shown again: ask before leaving with it uncopied
    const unsaved = state.status === 'done' && !copied;
    useEffect(() => {
        if (!unsaved) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [unsaved]);

    return (
        <Section
            title={state.status === 'failed' ? 'This link can’t be used' : 'Your new key'}
            icon={state.status === 'failed' ? Alert02Icon : Key01Icon}
            className="mb-3"
        >
            <div key={state.status} className="swap-in grid gap-4">
                {state.status === 'busy' ? (
                    <div className="grid gap-3" aria-label="Making your key">
                        <span className="sk h-5 w-56 rounded" />
                        <span className="sk h-14 w-full rounded-xl" />
                        <span className="sk h-4 w-2/3 rounded" />
                        <span className="sk h-20 w-full rounded-lg" />
                    </div>
                ) : state.status === 'failed' ? (
                    <>
                        <Notice title={state.message}>
                            A link works once, for 30 minutes. If you opened it before, the key was
                            shown then and can’t be shown again. Ask for a new one: it takes a
                            minute.
                        </Notice>
                        <Button
                            variant="primary"
                            size="sm"
                            className="justify-self-start px-3"
                            onClick={onRestart}
                        >
                            <HugeiconsIcon icon={MailSend01Icon} size={14} />
                            Ask for a new key
                        </Button>
                    </>
                ) : (
                    <>
                        <div className="flex items-center gap-3">
                            <span className="status-pop grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
                                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} />
                            </span>
                            <div>
                                <p className="font-semibold text-slate-900 dark:text-white">
                                    “{state.name}” is ready
                                </p>
                                <p className={muted}>
                                    Use it in the Authorization header of every call.
                                </p>
                            </div>
                        </div>
                        <div
                            onClickCapture={() => setCopied(true)}
                            className="ak-reveal flex items-center gap-2 rounded-xl border-2 border-brand-300 bg-brand-50/60 p-2 pl-4 dark:border-brand-500/40 dark:bg-brand-500/10"
                        >
                            <code className="min-w-0 flex-1 font-mono text-sm break-all text-slate-900 sm:text-base dark:text-white">
                                {state.key}
                            </code>
                            <CopyChip text={state.key} what="API key" />
                        </div>
                        <Notice ok={copied} title={copied ? 'Copied' : 'Copy it now'}>
                            {copied
                                ? 'Keep it in an environment variable or a secret store, out of code you publish.'
                                : 'It is shown only this once: DevTools keeps only a fingerprint of it.'}
                        </Notice>
                        <div className="grid gap-2">
                            <p className="text-sm font-medium">Try it</p>
                            <CodeBlock
                                what="Example call"
                                code={`curl -X POST ${origin}/api/v1/tools/json/format \\\n  -H "Authorization: Bearer ${state.key}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"input":{"hello":"world"}}'`}
                            />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" className="px-3" asChild>
                                <Link to="/mcp">
                                    <HugeiconsIcon icon={PlugSocketIcon} size={14} />
                                    Connect your AI assistant
                                </Link>
                            </Button>
                            <Button variant="ghost" size="sm" className="px-3" onClick={onRestart}>
                                Ask for another key
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </Section>
    );
}

/** Steps 1 and 2: ask with a name and an email, then check the inbox (send again, or fix it). */
function AskForKey() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
    const [asking, setAsking] = useState(false);
    const [sentTo, setSentTo] = useState('');
    const [error, setError] = useState('');
    const [wait, setWait] = useState(0);
    useEffect(() => {
        if (!wait) return;
        const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
        return () => window.clearTimeout(id);
    }, [wait]);

    const send = async () => {
        setAsking(true);
        setError('');
        try {
            await call('/api/v1/keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name.trim(), email: email.trim() }),
            });
            setSentTo(email.trim());
            setWait(RESEND_AFTER);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setAsking(false);
        }
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        const found = {
            name: name.trim() ? undefined : 'Name the key, so you can tell it apart later.',
            email: EMAIL.test(email.trim()) ? undefined : 'Enter the address to send the link to.',
        };
        setErrors(found);
        if (!found.name && !found.email) void send();
    };

    return (
        <Section
            title={sentTo ? 'Check your inbox' : 'Get a key'}
            icon={sentTo ? MailSend01Icon : Mail01Icon}
        >
            <div key={sentTo ? 'sent' : 'form'} className="swap-in grid gap-4">
                {sentTo ? (
                    <>
                        <SentArt />
                        <div className="text-center">
                            <p className="font-semibold text-slate-900 dark:text-white">
                                We sent a link to {sentTo}
                            </p>
                            <p className={cn(muted, 'mt-1')}>
                                Open it to see your key. It works once, for 30 minutes.
                            </p>
                        </div>
                        <ul
                            className={cn(
                                muted,
                                'grid gap-1 rounded-lg bg-slate-50 p-3 dark:bg-white/5',
                            )}
                        >
                            <li>Not there? Check spam or promotions; the sender is DevTools.</li>
                            <li>An address can hold up to 5 keys.</li>
                        </ul>
                        <ToolError message={error} />
                        <div className="flex flex-wrap justify-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="px-3"
                                disabled={asking || wait > 0}
                                onClick={() => void send()}
                            >
                                {asking
                                    ? 'Sending…'
                                    : wait
                                      ? `Send again in ${wait}s`
                                      : 'Send again'}
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="px-3"
                                onClick={() => {
                                    setSentTo('');
                                    setError('');
                                }}
                            >
                                Use a different email
                            </Button>
                        </div>
                    </>
                ) : (
                    <form className="grid gap-4" noValidate onSubmit={submit}>
                        <Field
                            label="Key name"
                            placeholder="e.g. My app"
                            value={name}
                            maxLength={60}
                            error={errors.name}
                            onChange={(e) => {
                                setName(e.target.value);
                                setErrors((x) => ({ ...x, name: undefined }));
                            }}
                        />
                        <Field
                            label="Email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            error={
                                errors.email ??
                                (email.trim() && !EMAIL.test(email.trim())
                                    ? 'Not an email address, like you@example.com'
                                    : undefined)
                            }
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setErrors((x) => ({ ...x, email: undefined }));
                            }}
                        />
                        <p className={muted}>
                            We email you a link; opening it shows the key once. The key never goes
                            in the email, and your address is used for nothing else.
                        </p>
                        <ToolError message={error} />
                        <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            className="justify-self-start px-3"
                            disabled={asking || !name.trim() || !EMAIL.test(email.trim())}
                            title={
                                !name.trim()
                                    ? 'Name the key first'
                                    : !EMAIL.test(email.trim())
                                      ? 'Enter your email address'
                                      : undefined
                            }
                        >
                            <HugeiconsIcon icon={MailSend01Icon} size={14} className="hint-right" />
                            {asking ? 'Sending…' : 'Email me a key'}
                        </Button>
                    </form>
                )}
            </div>
        </Section>
    );
}

/** Revoke: paste a key, confirm, and it stops working everywhere. */
function RevokeKey() {
    const [key, setKey] = useState('');
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [revoked, setRevoked] = useState('');
    const [error, setError] = useState('');
    const trimmed = key.trim();
    const revoke = async () => {
        setAsking(false);
        setBusy(true);
        setError('');
        try {
            await call('/api/v1/keys/current', {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${trimmed}` },
            });
            setRevoked(`${trimmed.slice(0, 8)}…`);
            setKey('');
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };
    return (
        <Section title="Revoke a key" icon={Delete02Icon}>
            <form
                className="grid gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    setRevoked('');
                    if (apiKeyError(trimmed)) return setError(apiKeyError(trimmed));
                    setError('');
                    setAsking(true);
                }}
            >
                <div className="grid gap-1">
                    <SecretField
                        label="API key"
                        value={key}
                        onChange={setKey}
                        placeholder="dtk_…"
                    />
                    <FieldError message={key.trim() ? apiKeyError(key) || undefined : undefined} />
                </div>
                <p className={muted}>
                    Lost a key, or it leaked? Revoke it: it stops working within a minute,
                    everywhere, and can’t be turned back on. Ask for a new one instead.
                </p>
                {revoked && (
                    <Notice ok title="Revoked">
                        {revoked} no longer works.
                    </Notice>
                )}
                <ToolError message={error} />
                <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="justify-self-start px-3 text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    disabled={busy || !!apiKeyError(key)}
                    title={apiKeyError(key) || undefined}
                >
                    <HugeiconsIcon icon={Delete02Icon} size={14} className="hint-delete" />
                    {busy ? 'Revoking…' : 'Revoke key'}
                </Button>
            </form>
            <ConfirmDialog
                request={
                    asking
                        ? {
                              title: 'Revoke this key?',
                              body: `Apps and assistants using ${trimmed.slice(0, 8)}… stop working within a minute. This can’t be undone.`,
                              okLabel: 'Revoke key',
                          }
                        : null
                }
                onCancel={() => setAsking(false)}
                onConfirm={() => void revoke()}
            />
        </Section>
    );
}

/** Where a key takes you: each tool's API tab, the OpenAPI spec, and the MCP server. */
function WaysToUse() {
    const ways: {
        icon: IconSvgElement;
        title: string;
        body: string;
        link: LinkProps | { href: string };
    }[] = [
        {
            icon: ApiIcon,
            title: 'API tab on every tool',
            body: 'Endpoints, examples and a form to try them. Start with JSON.',
            link: taskLink('json-api'),
        },
        {
            icon: FileScriptIcon,
            title: 'OpenAPI spec',
            body: 'Import it into Postman, Insomnia or a code generator.',
            link: { href: '/api/v1/openapi.json' },
        },
        {
            icon: PlugSocketIcon,
            title: 'MCP server',
            body: 'Let Claude, Cursor or VS Code use every tool with your key.',
            link: { to: '/mcp' },
        },
    ];
    const tile =
        'group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-zinc-900 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5';
    const inner = (w: (typeof ways)[number]) => (
        <>
            <IconTile icon={w.icon} />
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {w.title}
                    <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                    />
                </span>
                <span className={cn(muted, 'mt-0.5 block')}>{w.body}</span>
            </span>
        </>
    );
    return (
        <section className="mt-3">
            <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <HugeiconsIcon icon={SourceCodeIcon} size={16} className="text-brand-600" />
                Using your key
            </h2>
            <div className="sec-cascade grid gap-3 sm:grid-cols-3">
                {ways.map((w) =>
                    'href' in w.link ? (
                        <a
                            key={w.title}
                            href={w.link.href}
                            target="_blank"
                            rel="noreferrer"
                            className={tile}
                        >
                            {inner(w)}
                        </a>
                    ) : (
                        <Link key={w.title} {...w.link} className={tile}>
                            {inner(w)}
                        </Link>
                    ),
                )}
            </div>
        </section>
    );
}

/** /api-keys — ask for a key (confirmed by email), see it once, and revoke one. */
export function ApiKeysPage() {
    // The email link carries its one-time token in the fragment (#confirm=…). Read after mount (the
    // server never sees it) and only once, then take it out of the address bar and history.
    const [token, setToken] = useState('');
    const read = useRef<string | null>(null);
    useEffect(() => {
        if (read.current === null) {
            read.current = new URLSearchParams(window.location.hash.slice(1)).get('confirm') ?? '';
            if (read.current) history.replaceState(null, '', window.location.pathname);
        }
        setToken(read.current);
    }, []);

    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <div data-enter-group>
                <PageHero
                    title="API keys"
                    lede="Use every DevTools tool from your own code or your AI assistant. A key is free and comes by email; 300 calls a minute each."
                    steps={[
                        { icon: Mail01Icon, label: 'Ask with your email' },
                        { icon: MailSend01Icon, label: 'Open the link we send' },
                        { icon: SourceCodeIcon, label: 'Call any tool' },
                    ]}
                    art={<KeyArt />}
                />
                {token && <NewKey token={token} onRestart={() => setToken('')} />}
                <div className={cn('grid grid-cols-1 gap-3', !token && 'lg:grid-cols-2')}>
                    {!token && <AskForKey />}
                    <RevokeKey />
                </div>
                <WaysToUse />
            </div>
            <SiteFooter withinPage className="pt-6" />
        </main>
    );
}
