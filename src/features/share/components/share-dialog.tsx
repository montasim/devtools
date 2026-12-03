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
    PencilEdit02Icon,
    Globe02Icon,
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
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
import { createShare, designedEmail, emailContent, emailShare } from '../share.functions';
import { emailError } from '@/lib/validate';
import { FieldError } from '@/features/utilities/components/kit';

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
    /** What the title starts as (the page's own title field, say). */
    defaultTitle?: string;
    /** The input usually holds secrets: show "Include the values" (the caller masks what is sent). */
    secrets?: { include: boolean; onInclude: (include: boolean) => void };
}

type Mode = 'link' | 'email' | 'ai';

const EXPIRY_LABEL: Record<Expiry, string> = {
    '1h': 'In 1 hour',
    '1d': 'In 1 day',
    '7d': 'In 7 days',
    '30d': 'In 30 days',
    never: 'Never',
};
const EXPIRY_SHORT: Record<Expiry, string> = {
    '1h': '1 hour',
    '1d': '1 day',
    '7d': '7 days',
    '30d': '30 days',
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

/** For inputs that usually hold secrets (.env files): values stay out unless this is ticked. */
export function SecretsNotice({
    include,
    onInclude,
}: {
    include: boolean;
    onInclude: (include: boolean) => void;
}) {
    return (
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100">
            <Checkbox checked={include} onCheckedChange={onInclude} className="mt-0.5" />
            <span>
                <span className="font-medium">Include the values</span>
                <span className="mt-0.5 block text-xs text-amber-800 dark:text-amber-200/80">
                    This looks like it holds secrets. Left unticked, the names are kept and every
                    value becomes ••••.
                </span>
            </span>
        </label>
    );
}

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
    defaultTitle = '',
    secrets,
}: ShareDialogProps) {
    const create = useServerFn(createShare);
    const { copy, copied } = useCopy();

    const [title, setTitle] = useState('');
    const [expiry, setExpiry] = useState<Expiry>('1d');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [locked, setLocked] = useState(false);
    const [busy, setBusy] = useState(false);
    const [created, setCreated] = useState<Created | null>(null);
    const [mode, setMode] = useState<Mode>('link');

    useEffect(() => {
        if (!open) return;
        setTitle(defaultTitle);
        setExpiry('1d');
        setPassword('');
        setShowPw(false);
        setLocked(false);
        setCreated(null);
        setMode('link');
    }, [open, defaultTitle]);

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
                ...(options.shareFormat && { format: options.shareFormat }),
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
                        {created
                            ? 'Copy it, scan it, or send it on.'
                            : mode === 'email'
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

                {secrets && !created && <SecretsNotice {...secrets} />}

                {mode === 'email' && !created ? (
                    <EmailContentForm
                        task={task}
                        text={emailText}
                        onSent={() => onOpenChange(false)}
                    />
                ) : mode === 'ai' && !created ? (
                    <AiForm task={task} text={emailText} />
                ) : !created ? (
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
                        <div>
                            <span id="share-expiry-label" className="font-medium">
                                Link expires
                            </span>
                            <div
                                role="radiogroup"
                                aria-labelledby="share-expiry-label"
                                className="mt-1.5 grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/5"
                            >
                                {(Object.keys(EXPIRY_SHORT) as Expiry[]).map((k) => (
                                    <button
                                        key={k}
                                        type="button"
                                        role="radio"
                                        aria-checked={expiry === k}
                                        title={EXPIRY_LABEL[k]}
                                        onClick={() => setExpiry(k)}
                                        className="h-8 rounded-md text-xs font-medium whitespace-nowrap text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 aria-checked:bg-white aria-checked:text-slate-900 aria-checked:shadow-xs dark:text-slate-400 dark:hover:text-white dark:aria-checked:bg-zinc-800 dark:aria-checked:text-white"
                                    >
                                        {EXPIRY_SHORT[k]}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-white/10">
                            <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5">
                                <Checkbox
                                    checked={locked}
                                    onCheckedChange={(on) => {
                                        setLocked(on);
                                        if (!on) setPassword('');
                                    }}
                                />
                                <HugeiconsIcon
                                    icon={SquareLock02Icon}
                                    size={14}
                                    className="text-slate-500 dark:text-slate-400"
                                />
                                <span className="font-medium">Require a password</span>
                                <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
                                    {locked ? 'Only people you tell' : 'Off'}
                                </span>
                            </label>
                            {locked && (
                                <span className="relative block border-t border-slate-200 p-2 motion-safe:animate-[drop-in_.2s_ease-out] dark:border-white/10">
                                    <label htmlFor="share-password" className="sr-only">
                                        Password
                                    </label>
                                    <Input
                                        id="share-password"
                                        type={showPw ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        autoFocus
                                        required
                                        placeholder="Choose a password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className={cn(FIELD, 'mt-0 pr-10 pl-3')}
                                    />
                                    <PasswordToggle
                                        shown={showPw}
                                        label={pwLabel}
                                        onToggle={() => setShowPw(!showPw)}
                                        className="top-3 right-3"
                                    />
                                </span>
                            )}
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
                            View in Library
                        </Link>
                    )}
                    {step === 1 && mode === 'link' && (
                        // The link this will make, in words
                        <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:inline-flex dark:text-slate-400">
                            <HugeiconsIcon
                                icon={locked ? SquareLock02Icon : Globe02Icon}
                                size={13}
                            />
                            {locked ? 'Password only' : 'Anyone with the link'} ·{' '}
                            {expiry === 'never'
                                ? 'never expires'
                                : `expires ${EXPIRY_LABEL[expiry].toLowerCase()}`}
                        </span>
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
    const [qr, setQr] = useState('');
    useEffect(() => {
        let live = true;
        QRCode.toDataURL(created.url, { margin: 1, width: 240, errorCorrectionLevel: 'M' }).then(
            (data) => live && setQr(data),
            () => live && setQr(''),
        );
        return () => {
            live = false;
        };
    }, [created.url]);

    return (
        <section
            aria-labelledby="share-ready"
            className="flex gap-4 rounded-xl border border-slate-200 p-4 dark:border-white/10"
        >
            {/* Scan it to open on a phone; hidden on narrow screens where the dialog is the phone */}
            {qr && (
                <img
                    src={qr}
                    alt="QR code for the link"
                    title="Scan to open it on a phone"
                    className="hidden size-28 shrink-0 rounded-lg border border-slate-200 bg-white p-1 sm:block dark:border-white/10"
                />
            )}
            <div className="min-w-0 flex-1">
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
                        aria-label={copied ? 'Link copied' : 'Copy link'}
                        title={copied ? 'Copied' : 'Copy link'}
                        className={cn('size-10 px-0', copied && 'copied')}
                    >
                        <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={16} />
                    </Button>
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
            </div>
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

/**
 * How it goes out: one main action (DevTools sends it now), then the drafts in your own mailbox as
 * lighter links. A draft that would be too long for its address is shown but not offered.
 */
function SendRow({
    sending,
    to,
    sentTo,
    blocked,
    draft,
    note,
    designed,
}: {
    sending: boolean;
    to: string;
    sentTo?: string | null;
    /** Why sending is off (too long to email, say). */
    blocked?: string;
    draft: (m: MailProvider) => string;
    note?: React.ReactNode;
    /** Renders the designed email (as Send now sends it) for copying into a draft. */
    designed: () => Promise<{ html: string; text: string }>;
}) {
    const [copied, setCopied] = useState(false);
    // The clipboard write starts inside the click (browsers require that); its content follows
    const copyDesigned = () => {
        const mail = designed();
        navigator.clipboard
            .write([
                new ClipboardItem({
                    'text/html': mail.then((m) => new Blob([m.html], { type: 'text/html' })),
                    'text/plain': mail.then((m) => new Blob([m.text], { type: 'text/plain' })),
                }),
            ])
            .then(
                () => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2500);
                    toast.success('Designed email copied: open a draft and paste it in (Ctrl+V)');
                },
                (err: unknown) =>
                    toast.error(
                        err instanceof Error && err.message
                            ? err.message
                            : 'Couldn’t copy the email. Try again, or use Send now.',
                    ),
            );
    };
    return (
        <div className="mt-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Button
                    type="submit"
                    variant="primary"
                    className="h-9 px-3.5"
                    disabled={sending || !!emailError(to) || !!blocked}
                    title={
                        blocked ??
                        (emailError(to)
                            ? to.trim()
                                ? 'Not an email address, like name@example.com'
                                : 'Type an address in “Send to” first'
                            : `DevTools emails it to ${to} now`)
                    }
                >
                    <HugeiconsIcon icon={MailSend01Icon} size={14} />
                    {sending ? 'Sending…' : 'Send now'}
                </Button>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    or open a draft in
                </span>
                <span className="flex flex-wrap items-center gap-1">
                    {OWN_MAIL.map((m) => {
                        const href = draft(m.id);
                        const fits = href.length <= COMPOSE_LIMIT[m.id];
                        const look =
                            'inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium';
                        return fits ? (
                            <a
                                key={m.id}
                                href={href}
                                {...(m.id === 'mailto'
                                    ? {}
                                    : { target: '_blank', rel: 'noopener noreferrer' })}
                                title={m.hint}
                                className={cn(
                                    look,
                                    'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white',
                                )}
                            >
                                <HugeiconsIcon icon={m.icon} size={14} />
                                {m.label}
                            </a>
                        ) : (
                            <span
                                key={m.id}
                                title={`Too long for a ${m.label} draft: use Send now instead`}
                                className={cn(
                                    look,
                                    'cursor-not-allowed text-slate-400 dark:text-slate-500',
                                )}
                            >
                                <HugeiconsIcon icon={m.icon} size={14} />
                                {m.label}
                            </span>
                        );
                    })}
                </span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                {sentTo && (
                    <span className="font-medium text-brand-700 dark:text-brand-300">
                        Sent to {sentTo}.{' '}
                    </span>
                )}
                {blocked ? (
                    <span className="font-medium text-rose-600 dark:text-rose-400">{blocked}</span>
                ) : (
                    note
                )}
            </p>
            {/* A draft opened from a link can only hold plain text; a pasted email keeps its design */}
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                <span className="min-w-0 flex-1 basis-56">
                    Drafts open as plain text. To keep the design, copy it, open a draft and paste
                    it in.
                </span>
                <button
                    type="button"
                    onClick={copyDesigned}
                    disabled={!!blocked}
                    className={cn(
                        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/5',
                        copied && 'copied',
                    )}
                >
                    <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={14} />
                    {copied ? 'Copied' : 'Copy designed email'}
                </button>
            </div>
        </div>
    );
}

function EmailLinkForm({ created, taskLabel }: { created: Created; taskLabel: string }) {
    const { code, ownerToken } = created;
    const email = useServerFn(emailShare);
    const render = useServerFn(designedEmail);
    const [to, setTo] = useState('');
    const [note, setNote] = useState('');
    const [sending, setSending] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [open, setOpen] = useState(false);

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (emailError(to) || sending) return;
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
                    <FieldError
                        className="mt-1"
                        message={to.trim() ? emailError(to) || undefined : undefined}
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
                    <SendRow
                        sending={sending}
                        to={to}
                        sentTo={sentTo}
                        designed={() =>
                            render({
                                data: { kind: 'link', code, ownerToken, note: note || undefined },
                            })
                        }
                        note="They get the link and your note. The content stays behind the link."
                        draft={(m) =>
                            composeUrl(
                                m,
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
                            )
                        }
                    />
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
    const render = useServerFn(designedEmail);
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
        if (emailError(to) || sending || tooLong) return;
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

    const draft = contentDraft({ source, title, note, text, origin: window.location.origin }, to);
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
                <FieldError
                    className="mt-1"
                    message={to.trim() ? emailError(to) || undefined : undefined}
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
            <SendRow
                sending={sending}
                to={to}
                designed={() =>
                    render({
                        data: {
                            kind: 'content',
                            task,
                            content: text,
                            note: note || undefined,
                            title: title.trim() || undefined,
                        },
                    })
                }
                blocked={
                    tooLong
                        ? `${sizeLabel(text)} is too long to email. Download it or share a link instead.`
                        : undefined
                }
                draft={(m) => composeUrl(m, draft)}
                note={`The result goes in the email itself, as text (${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'}).`}
            />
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
    const [ask, setAsk] = useState('');
    // Left empty, the first quick request is what goes
    const prompt = aiPrompt(ask.trim() || AI_ASKS[0], source, text);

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
                {/* A message box: you type in it, and the quick picks along its foot fill it in */}
                <div className="mt-1.5 rounded-lg border border-slate-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800">
                    <div className="flex items-start gap-2 px-3 pt-2.5">
                        <HugeiconsIcon
                            icon={PencilEdit02Icon}
                            size={16}
                            className="mt-0.5 shrink-0 text-slate-400"
                        />
                        <textarea
                            id="ai-ask"
                            rows={2}
                            maxLength={500}
                            autoFocus
                            placeholder="Type your request, e.g. “Turn this into TypeScript types”"
                            value={ask}
                            onChange={(e) => setAsk(e.target.value)}
                            className="block min-h-11 w-full resize-none bg-transparent text-sm leading-5 text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
                        />
                    </div>
                    <div
                        role="group"
                        aria-label="Quick requests"
                        className="flex flex-wrap items-center gap-1.5 px-2 pt-1 pb-2"
                    >
                        <span className="px-1 text-xs text-slate-500 dark:text-slate-400">
                            Or pick:
                        </span>
                        {AI_ASKS.map((a) => (
                            <button
                                key={a}
                                type="button"
                                aria-pressed={ask === a}
                                onClick={() => setAsk(a)}
                                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:aria-pressed:border-brand-500/40 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                            >
                                {a}
                            </button>
                        ))}
                    </div>
                </div>
                {!ask.trim() && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Left empty, it asks to “{AI_ASKS[0]}”.
                    </p>
                )}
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
                            <button
                                key={p.id}
                                type="button"
                                disabled={!text}
                                onClick={() => open(p.id, p.label)}
                                title={
                                    paste
                                        ? `Opens ${p.label} in a new tab and copies the prompt for you to paste`
                                        : `Opens ${p.label} in a new tab with the prompt filled in`
                                }
                                className="group flex flex-col items-start gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:pointer-events-none disabled:opacity-50 dark:border-white/10 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5"
                            >
                                <span className="flex w-full items-center justify-between">
                                    <HugeiconsIcon
                                        icon={p.icon}
                                        size={20}
                                        className="text-slate-700 dark:text-slate-200"
                                    />
                                    <HugeiconsIcon
                                        icon={LinkSquare01Icon}
                                        size={14}
                                        className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                    />
                                </span>
                                <span>
                                    <span className="block font-medium text-slate-900 dark:text-white">
                                        {p.label}
                                    </span>
                                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                                        {paste ? 'Prompt copied to paste' : 'Prompt filled in'}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
                {!text && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        Make a result first. There is nothing to send yet.
                    </p>
                )}
            </div>
        </div>
    );
}
