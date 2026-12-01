import {
    AiChat02Icon,
    ArrowDown01Icon,
    ChatGptIcon,
    ClaudeIcon,
    GoogleGeminiIcon,
    CheckmarkCircle02Icon,
    GoogleIcon,
    MicrosoftIcon,
    Clock01Icon,
    Copy01Icon,
    FolderLibraryIcon,
    Link01Icon,
    LinkSquare01Icon,
    Mail01Icon,
    MailSend01Icon,
    Share08Icon,
    SquareLock02Icon,
    Tick02Icon,
    ViewIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Segmented } from '@/components/ui/segmented';
import { TASKS, type TaskId, TOOLS } from '@/features/json/tasks/registry';
import { sizeLabel } from '@/features/json/tasks/run-task';
import type { OwnedLink } from '@/features/library/model';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { aiLaunch, aiPrompt, type AiProvider } from '../ai-prompt';
import {
    COMPOSE_LIMIT,
    composeUrl,
    contentDraft,
    linkDraft,
    type MailProvider,
} from '../compose-email';
import { type Expiry, MAX_EMAIL_CONTENT, type ShareOptions } from '../schemas';
import { createShare, emailContent, emailShare } from '../share.functions';

interface ShareDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    task: TaskId;
    content: string;
    contentB?: string;
    options: ShareOptions;
    onCreated: (link: OwnedLink) => void;
    /** What "Email" sends as the body (the result as text); defaults to `content`. */
    emailText?: string;
}

type Mode = 'link' | 'email' | 'ai';

const EXPIRY_LABEL: Record<Expiry, string> = {
    '1h': 'In 1 hour',
    '1d': 'In 1 day',
    '7d': 'In 7 days',
    '30d': 'In 30 days',
    never: 'Never',
};
type Created = {
    code: string;
    url: string;
    ownerToken: string;
    expiresAt: string | null;
    title: string;
    expiry: Expiry;
    protected: boolean;
};

const FIELD =
    'mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-800';

/** Two steps: 1 Details (title, expiry, password) → 2 Your link (copy, open, email). */
export function ShareDialog({
    open,
    onOpenChange,
    task,
    content,
    contentB,
    options,
    onCreated,
    emailText = content,
}: ShareDialogProps) {
    const create = useServerFn(createShare);
    const { copy, copied } = useCopy();

    const [title, setTitle] = useState('');
    const [expiry, setExpiry] = useState<Expiry>('1d');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [busy, setBusy] = useState(false);
    const [created, setCreated] = useState<Created | null>(null);
    const [mode, setMode] = useState<Mode>('link');

    useEffect(() => {
        if (!open) return;
        setTitle('');
        setExpiry('1d');
        setPassword('');
        setShowPw(false);
        setCreated(null);
        setMode('link');
    }, [open]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const t = title.trim();
            const res = await create({
                data: {
                    task,
                    title: t || undefined,
                    content,
                    contentB,
                    options,
                    expiry,
                    password: password || undefined,
                },
            });
            setCreated({ ...res, title: t, expiry, protected: !!password });
            onCreated({
                code: res.code,
                title: t || null,
                task,
                createdAt: Date.now(),
                expiresAt: res.expiresAt ? Date.parse(res.expiresAt) : null,
                protected: !!password,
                ownerToken: res.ownerToken,
            });
        } catch (err) {
            toast.error((err as Error).message || 'Could not create the link');
        } finally {
            setBusy(false);
        }
    };

    const step = created ? 2 : 1;
    const pwLabel = showPw ? 'Hide password' : 'Show password';
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,572px)]">
                <DialogHeader icon={<HugeiconsIcon icon={Share08Icon} size={20} />}>
                    <DialogTitle>Share this result</DialogTitle>
                    <DialogDescription className="text-slate-500 dark:text-slate-400">
                        {mode === 'email'
                            ? 'Send it straight to an inbox — no link, nothing stored.'
                            : mode === 'ai'
                              ? 'Open it in an AI assistant with what you want done.'
                              : 'Anyone with the link can view it.'}
                    </DialogDescription>
                </DialogHeader>

                {/* A link, or the content itself by email; hidden once a link exists */}
                {!created && (
                    <Segmented
                        variant="tabs"
                        className="mt-5"
                        ariaLabel="Share as"
                        value={mode}
                        onChange={setMode}
                        items={[
                            {
                                value: 'link',
                                label: 'Link',
                                icon: <HugeiconsIcon icon={Link01Icon} size={14} />,
                            },
                            {
                                value: 'email',
                                label: 'Email',
                                icon: <HugeiconsIcon icon={Mail01Icon} size={14} />,
                            },
                            {
                                value: 'ai',
                                label: 'Work with AI',
                                icon: <HugeiconsIcon icon={AiChat02Icon} size={14} />,
                            },
                        ]}
                    />
                )}

                {mode === 'email' && !created ? (
                    <EmailContentForm
                        task={task}
                        text={emailText}
                        onSent={() => onOpenChange(false)}
                    />
                ) : mode === 'ai' && !created ? (
                    <AiForm task={task} text={emailText} />
                ) : (
                    <StepIndicator step={step} />
                )}

                {mode !== 'link' && !created ? null : !created ? (
                    <form
                        id="share-form"
                        onSubmit={submit}
                        className="share-step-1 mt-5 space-y-4 text-sm"
                    >
                        <label className="block">
                            <span className="font-medium">
                                Title <span className="font-normal text-slate-500">(optional)</span>
                            </span>
                            <Input
                                type="text"
                                maxLength={80}
                                autoComplete="off"
                                autoFocus
                                placeholder="e.g. Checkout API response"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className={FIELD}
                            />
                        </label>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="block">
                                <span id="share-expiry-label" className="font-medium">
                                    Expires
                                </span>
                                <Select
                                    value={expiry}
                                    onValueChange={(v) => setExpiry(v as Expiry)}
                                >
                                    <SelectTrigger
                                        aria-labelledby="share-expiry-label"
                                        className={cn(FIELD, 'pr-10 pl-3')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(Object.keys(EXPIRY_LABEL) as Expiry[]).map((k) => (
                                            <SelectItem key={k} value={k}>
                                                {EXPIRY_LABEL[k]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <label className="block">
                                <span className="font-medium">
                                    Password{' '}
                                    <span className="font-normal text-slate-500">(optional)</span>
                                </span>
                                <span className="relative mt-1.5 block">
                                    <Input
                                        type={showPw ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        placeholder="No password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className={cn(FIELD, 'mt-0 pr-10 pl-3')}
                                    />
                                    <PasswordToggle
                                        shown={showPw}
                                        label={pwLabel}
                                        onToggle={() => setShowPw(!showPw)}
                                    />
                                </span>
                            </label>
                        </div>
                    </form>
                ) : (
                    <div className="share-step-2 mt-5 space-y-3 text-sm" aria-live="polite">
                        <LinkCard
                            created={created}
                            copied={copied}
                            onCopy={() => copy(created.url, 'Link copied')}
                        />
                        <EmailLinkForm created={created} taskLabel={TASKS[task].label} />
                    </div>
                )}

                <div className="mt-6 flex items-center gap-2">
                    {step === 2 && (
                        <Link
                            to="/library"
                            hash="shared"
                            onClick={() => onOpenChange(false)}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                        >
                            <HugeiconsIcon icon={FolderLibraryIcon} size={14} />
                            View in My library
                        </Link>
                    )}
                    <span className="flex-1" />
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant={step === 2 ? 'primary' : 'ghost'}
                            className="h-9 px-3.5"
                        >
                            {step === 2 ? 'Done' : mode === 'link' ? 'Cancel' : 'Close'}
                        </Button>
                    </DialogClose>
                    {step === 1 && mode === 'link' && (
                        <Button
                            type="submit"
                            form="share-form"
                            disabled={busy}
                            className="h-9 px-3.5"
                        >
                            <HugeiconsIcon icon={Link01Icon} size={14} />
                            {busy ? 'Creating…' : 'Create link'}
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** "1 Details ── 2 Your link": done steps get a tick, the bar fills when the link exists. */
function StepIndicator({ step }: { step: 1 | 2 }) {
    const dot = (n: 1 | 2, label: string) => {
        const done = n < step;
        const current = n === step;
        return (
            <li className="flex items-center gap-2" aria-current={current ? 'step' : undefined}>
                <span
                    className={cn(
                        'step-dot grid size-6 place-items-center rounded-full text-[11px] font-semibold',
                        done || current
                            ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30'
                            : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400',
                    )}
                >
                    {done ? <HugeiconsIcon icon={Tick02Icon} size={12} className="step-tick" /> : n}
                </span>
                <span
                    className={
                        current
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-500 dark:text-slate-400'
                    }
                >
                    {label}
                </span>
            </li>
        );
    };
    return (
        <ol aria-label="Progress" className="mt-5 flex items-center gap-2 text-xs font-medium">
            {dot(1, 'Details')}
            <li
                aria-hidden
                className="h-0.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
            >
                <span
                    className="block h-full rounded-full bg-brand-300 transition-all duration-300 dark:bg-brand-500/60"
                    style={{ width: step === 2 ? '100%' : '0%' }}
                />
            </li>
            {dot(2, 'Your link')}
        </ol>
    );
}

const WHEN: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
};

/**
 * The new link at a glance: what it is (its title — wrapping to two lines — or "Your link is ready"), the link
 * with Copy/Open, and only the facts that apply: when it expires, and "Password protected" only if one was set.
 */
function LinkCard({
    created,
    copied,
    onCopy,
}: {
    created: Created;
    copied: boolean;
    onCopy: () => void;
}) {
    return (
        <section
            aria-labelledby="share-ready"
            className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
        >
            <h3
                id="share-ready"
                className="flex items-start gap-2 font-semibold text-slate-900 dark:text-white"
            >
                <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={18}
                    className="share-ok-icon mt-px shrink-0 text-brand-600 dark:text-brand-400"
                />
                <span
                    className="line-clamp-2 min-w-0 break-words"
                    title={created.title || undefined}
                >
                    {created.title || 'Your link is ready'}
                </span>
            </h3>
            <div className="mt-3 flex gap-2">
                <label htmlFor="share-link" className="sr-only">
                    Your link
                </label>
                <input
                    id="share-link"
                    readOnly
                    value={created.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs dark:border-white/10 dark:bg-white/5"
                />
                <Button
                    type="button"
                    variant="primary"
                    autoFocus
                    onClick={onCopy}
                    className={cn('h-10 px-3 text-sm', copied && 'copied')}
                >
                    <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={14} />
                    {copied ? 'Copied' : 'Copy'}
                </Button>
                <a
                    href={created.url}
                    target="_blank"
                    rel="noopener"
                    title="Open the shared page in a new tab"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                >
                    <HugeiconsIcon
                        icon={LinkSquare01Icon}
                        size={14}
                        className="hv-icon hv-link-out"
                    />
                    Open
                </a>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                    <HugeiconsIcon icon={Clock01Icon} size={13} />
                    {created.expiresAt ? (
                        <>
                            Expires {EXPIRY_LABEL[created.expiry].toLowerCase()}
                            <span className="text-slate-400 dark:text-slate-500">
                                · {new Date(created.expiresAt).toLocaleString(undefined, WHEN)}
                            </span>
                        </>
                    ) : (
                        'Never expires'
                    )}
                </span>
                {created.protected && (
                    <span className="inline-flex items-center gap-1.5">
                        <HugeiconsIcon icon={SquareLock02Icon} size={13} />
                        Password protected
                    </span>
                )}
            </p>
        </section>
    );
}

/** Eye button inside a password field (same look on the Share dialog and the shared page's unlock form). */
export function PasswordToggle({
    shown,
    label,
    onToggle,
    className,
}: {
    shown: boolean;
    label: string;
    onToggle: () => void;
    className?: string;
}) {
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-label={label}
            title={label}
            className={cn(
                'absolute top-1 right-1 grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-white',
                className,
            )}
        >
            <HugeiconsIcon icon={shown ? ViewOffIcon : ViewIcon} size={16} />
        </button>
    );
}

/** Send the new link by email (server-side; the recipient gets the link and an optional note). */
const OWN_MAIL: { id: MailProvider; label: string; icon: typeof Mail01Icon; hint: string }[] = [
    {
        id: 'gmail',
        label: 'Gmail',
        icon: GoogleIcon,
        hint: 'Open a filled-in draft in Gmail (new tab)',
    },
    {
        id: 'outlook',
        label: 'Outlook',
        icon: MicrosoftIcon,
        hint: 'Open a filled-in draft in Outlook on the web (new tab)',
    },
    {
        id: 'mailto',
        label: 'Mail app',
        icon: Mail01Icon,
        hint: "Open a filled-in draft in your computer's email app",
    },
];

function EmailLinkForm({ created, taskLabel }: { created: Created; taskLabel: string }) {
    const { code, ownerToken } = created;
    const email = useServerFn(emailShare);
    const [to, setTo] = useState('');
    const [note, setNote] = useState('');
    const [sending, setSending] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [open, setOpen] = useState(false);

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!to || sending) return;
        setSending(true);
        try {
            await email({ data: { code, ownerToken, to, note: note || undefined } });
            setSentTo(to);
            setTo('');
            setNote('');
            toast.success(`Link sent to ${to}`);
        } catch (err) {
            toast.error((err as Error).message || 'Could not send the email');
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="rounded-xl border border-slate-200 dark:border-white/10">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-controls="share-email"
                className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-left font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
            >
                <HugeiconsIcon
                    icon={Mail01Icon}
                    size={16}
                    className="text-slate-500 dark:text-slate-400"
                />
                Email this link
                {sentTo && !open && (
                    <span className="min-w-0 truncate font-normal text-brand-700 dark:text-brand-300">
                        · sent to {sentTo}
                    </span>
                )}
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={16}
                    className={cn(
                        'ml-auto shrink-0 text-slate-400 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open && (
                <form
                    id="share-email"
                    onSubmit={send}
                    className="border-t border-slate-200 p-4 motion-safe:animate-[drop-in_.25s_ease-out] dark:border-white/10"
                >
                    <label
                        htmlFor="share-to"
                        className="text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                        Send to
                    </label>
                    <Input
                        id="share-to"
                        type="email"
                        required
                        autoFocus
                        placeholder="name@example.com"
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                        className={cn(FIELD, 'px-3')}
                    />
                    <label
                        htmlFor="share-note"
                        className="mt-3 block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                        Note <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <textarea
                        id="share-note"
                        rows={3}
                        maxLength={500}
                        placeholder="Add a short message for them"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className={cn(
                            FIELD,
                            'block h-auto min-h-20 resize-y px-3 py-2 text-sm leading-5 text-slate-800 placeholder:text-slate-400 dark:text-slate-100',
                        )}
                    />
                    <div className="mt-4">
                        <p
                            id="share-send-with"
                            className="text-xs font-medium text-slate-600 dark:text-slate-300"
                        >
                            Send with
                        </p>
                        <div
                            role="group"
                            aria-labelledby="share-send-with"
                            className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                        >
                            <Button
                                type="submit"
                                variant="primary"
                                className="h-9 w-full px-3"
                                disabled={sending || !to}
                                title={
                                    to
                                        ? `DevTools emails the link to ${to} now`
                                        : 'Type an address in “Send to” first'
                                }
                            >
                                <HugeiconsIcon icon={Mail01Icon} size={14} />
                                {sending ? 'Sending…' : 'DevTools'}
                            </Button>
                            {OWN_MAIL.map((m) => (
                                <Button
                                    key={m.id}
                                    asChild
                                    variant="primary"
                                    className="h-9 w-full px-3"
                                >
                                    <a
                                        href={composeUrl(
                                            m.id,
                                            linkDraft(
                                                {
                                                    url: created.url,
                                                    title: created.title || null,
                                                    taskLabel,
                                                    expiresAt: created.expiresAt,
                                                    protectedByPassword: created.protected,
                                                    note,
                                                },
                                                to,
                                            ),
                                        )}
                                        {...(m.id === 'mailto'
                                            ? {}
                                            : { target: '_blank', rel: 'noopener noreferrer' })}
                                        title={m.hint}
                                    >
                                        <HugeiconsIcon icon={m.icon} size={14} />
                                        {m.label}
                                    </a>
                                </Button>
                            ))}
                        </div>
                        <p
                            className="mt-2 text-xs text-slate-500 dark:text-slate-400"
                            aria-live="polite"
                        >
                            {sentTo ? (
                                <span className="font-medium text-brand-700 dark:text-brand-300">
                                    Sent to {sentTo}.{' '}
                                </span>
                            ) : null}
                            DevTools emails it now · the others open a draft in your mailbox
                        </p>
                    </div>
                </form>
            )}
        </div>
    );
}

/**
 * Email the content itself — no link. DevTools sends it now; Gmail, Outlook and the mail app open a
 * filled-in draft (when it is short enough to fit in one).
 */
function EmailContentForm({
    task,
    text,
    onSent,
}: {
    task: TaskId;
    text: string;
    onSent: () => void;
}) {
    const send = useServerFn(emailContent);
    const [to, setTo] = useState('');
    const [note, setNote] = useState('');
    const [title, setTitle] = useState('');
    const [sending, setSending] = useState(false);
    const def = TASKS[task];
    const source = `${TOOLS[def.tool].name} · ${def.label}`;
    const tooLong = text.length > MAX_EMAIL_CONTENT;
    const lines = text ? text.split('\n').length : 0;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!to || sending || tooLong) return;
        setSending(true);
        try {
            await send({
                data: {
                    to,
                    task,
                    content: text,
                    note: note || undefined,
                    title: title.trim() || undefined,
                },
            });
            toast.success(`Sent to ${to}`);
            onSent();
        } catch (err) {
            toast.error((err as Error).message || 'Could not send the email');
        } finally {
            setSending(false);
        }
    };

    const draft = contentDraft({ source, title, note, text }, to);
    return (
        <form
            id="share-email-content"
            onSubmit={submit}
            className="share-step-1 mt-5 space-y-4 text-sm"
        >
            <label className="block">
                <span className="font-medium">Send to</span>
                <Input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    placeholder="name@example.com (your own address works too)"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className={cn(FIELD, 'px-3')}
                />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                    <span className="font-medium">
                        Subject <span className="font-normal text-slate-500">(optional)</span>
                    </span>
                    <Input
                        type="text"
                        maxLength={80}
                        autoComplete="off"
                        placeholder={`${source} result`}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className={cn(FIELD, 'px-3')}
                    />
                </label>
                <label className="block">
                    <span className="font-medium">
                        Note <span className="font-normal text-slate-500">(optional)</span>
                    </span>
                    <Input
                        type="text"
                        maxLength={500}
                        autoComplete="off"
                        placeholder="A line above the content"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className={cn(FIELD, 'px-3')}
                    />
                </label>
            </div>
            <div>
                <p id="share-content-with" className="font-medium">
                    Send with
                </p>
                <div
                    role="group"
                    aria-labelledby="share-content-with"
                    className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                    <Button
                        type="submit"
                        variant="primary"
                        className="h-9 w-full px-3"
                        disabled={sending || !to || tooLong}
                        title={
                            tooLong
                                ? 'Too long to email: download it or share a link'
                                : to
                                  ? `DevTools emails it to ${to} now`
                                  : 'Type an address in “Send to” first'
                        }
                    >
                        <HugeiconsIcon icon={MailSend01Icon} size={14} />
                        {sending ? 'Sending…' : 'DevTools'}
                    </Button>
                    {OWN_MAIL.map((m) => {
                        const href = composeUrl(m.id, draft);
                        return href.length <= COMPOSE_LIMIT[m.id] ? (
                            <Button
                                key={m.id}
                                asChild
                                variant="primary"
                                className="h-9 w-full px-3"
                            >
                                <a
                                    href={href}
                                    {...(m.id === 'mailto'
                                        ? {}
                                        : { target: '_blank', rel: 'noopener noreferrer' })}
                                    title={m.hint}
                                >
                                    <HugeiconsIcon icon={m.icon} size={14} />
                                    {m.label}
                                </a>
                            </Button>
                        ) : (
                            <Button
                                key={m.id}
                                type="button"
                                variant="primary"
                                className="h-9 w-full px-3"
                                disabled
                                title={`Too long for a ${m.label} draft: send with DevTools instead`}
                            >
                                <HugeiconsIcon icon={m.icon} size={14} />
                                {m.label}
                            </Button>
                        );
                    })}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {tooLong ? (
                        <span className="font-medium text-rose-600 dark:text-rose-400">
                            {sizeLabel(text)} is too long to email. Download it or share a link
                            instead.
                        </span>
                    ) : (
                        <>
                            Sends the result as text ({lines.toLocaleString('en-US')}{' '}
                            {lines === 1 ? 'line' : 'lines'}). DevTools emails it now · the others
                            open a draft in your mailbox.
                        </>
                    )}
                </p>
            </div>
        </form>
    );
}

const AI_PROVIDERS: { id: AiProvider; label: string; icon: typeof Mail01Icon }[] = [
    { id: 'chatgpt', label: 'ChatGPT', icon: ChatGptIcon },
    { id: 'claude', label: 'Claude', icon: ClaudeIcon },
    { id: 'gemini', label: 'Gemini', icon: GoogleGeminiIcon },
];
/** One-click requests; the field below takes anything else. */
const AI_ASKS = ['Explain this', 'Find problems', 'Summarize it', 'Suggest improvements'];

/**
 * Work with AI: the result, with what to do with it, opened in ChatGPT, Claude or Gemini (a new tab).
 * Where the provider can't take the prompt in its address, it is copied for pasting.
 */
function AiForm({ task, text }: { task: TaskId; text: string }) {
    const def = TASKS[task];
    const source = `${TOOLS[def.tool].name} · ${def.label}`;
    const [ask, setAsk] = useState(AI_ASKS[0]);
    const prompt = aiPrompt(ask, source, text);
    const lines = text ? text.split('\n').length : 0;

    const open = (provider: AiProvider, label: string) => {
        const { url, paste } = aiLaunch(provider, prompt);
        // Copy before opening: once the new tab has focus, the browser refuses clipboard writes here.
        // Both happen inside the click, so neither the copy nor the new tab is blocked.
        const copied = paste ? navigator.clipboard.writeText(prompt) : null;
        window.open(url, '_blank', 'noopener,noreferrer');
        copied?.then(
            () => toast.success(`Prompt copied — paste it into ${label} (Ctrl+V)`),
            () => toast.error('Could not copy the prompt — use Copy on the result instead'),
        );
    };

    return (
        <div className="share-step-1 mt-5 space-y-4 text-sm">
            <div>
                <label htmlFor="ai-ask" className="font-medium">
                    What should the AI do?
                </label>
                <div
                    className="mt-1.5 flex flex-wrap gap-1.5"
                    role="group"
                    aria-label="Quick requests"
                >
                    {AI_ASKS.map((a) => (
                        <button
                            key={a}
                            type="button"
                            aria-pressed={ask === a}
                            onClick={() => setAsk(a)}
                            className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5 dark:aria-pressed:border-brand-500/40 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                        >
                            {a}
                        </button>
                    ))}
                </div>
                <Input
                    id="ai-ask"
                    type="text"
                    maxLength={500}
                    autoComplete="off"
                    placeholder="Or ask anything, e.g. “Turn this into TypeScript types”"
                    value={ask}
                    onChange={(e) => setAsk(e.target.value)}
                    className={cn(FIELD, 'px-3')}
                />
            </div>
            <div>
                <p id="ai-open-in" className="font-medium">
                    Open in
                </p>
                <div
                    role="group"
                    aria-labelledby="ai-open-in"
                    className="mt-1.5 grid grid-cols-3 gap-2"
                >
                    {AI_PROVIDERS.map((p) => {
                        const paste = aiLaunch(p.id, prompt).paste;
                        return (
                            <Button
                                key={p.id}
                                type="button"
                                variant="primary"
                                className="h-10 w-full px-3"
                                disabled={!text}
                                onClick={() => open(p.id, p.label)}
                                title={
                                    paste
                                        ? `Opens ${p.label} in a new tab and copies the prompt for you to paste`
                                        : `Opens ${p.label} in a new tab with the prompt filled in`
                                }
                            >
                                <HugeiconsIcon icon={p.icon} size={16} />
                                {p.label}
                            </Button>
                        );
                    })}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {text ? (
                        <>
                            Sends your request with the result ({lines.toLocaleString('en-US')}{' '}
                            {lines === 1 ? 'line' : 'lines'}) to the assistant you pick, in a new
                            tab. Gemini, and very long results, get the prompt copied for pasting.
                        </>
                    ) : (
                        'Make a result first — there is nothing to send yet.'
                    )}
                </p>
            </div>
        </div>
    );
}
