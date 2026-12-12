import {
    Clock01Icon,
    GitCompareIcon,
    Home01Icon,
    Link01Icon,
    PencilEdit02Icon,
    SquareLock02Icon,
    SquareUnlock02Icon,
    TextIcon,
    Tick02Icon,
    Unlink02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { useHost } from '@/hooks/use-host';
import { useNow } from '@/hooks/use-now';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { CodeView } from '@/features/json/components/result/code-view';
import {
    ChangeDetail,
    ChangeKindLabel,
    changeBar,
} from '@/features/json/components/result/compare-view';
import { editorColour } from '@/features/json/components/code-editor';
import { CardsView } from '@/features/json/components/result/cards-view';
import { EmojiView } from '@/features/json/components/result/emoji-view';
import { HtmlPreview } from '@/features/json/components/result/html-preview';
import { MediaView } from '@/features/json/components/result/media-view';
import { JsValidateView, ValidateView } from '@/features/json/components/result/report-views';
import { useEngineReady } from '@/features/json/hooks/use-engine';
import { TableView } from '@/features/json/components/result/table-view';
import { UnicodeView } from '@/features/json/components/result/unicode-view';
import { TreeView } from '@/features/json/components/result/tree-view';
import {
    parseCsv,
    parseEnv,
    parseJson,
    parseToml,
    parseXml,
    parseYaml,
} from '@/features/json/engine';
import { usePastedInput } from '@/features/library/paste-input';
import {
    INPUT_COPY,
    isSecurityTask,
    type InputKind,
    resultActions,
    TASKS,
    taskLink,
    TOOLS,
} from '@/features/json/tasks/registry';
import { sizeLabel } from '@/features/json/tasks/run-task';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { useCopy } from '@/hooks/use-copy';
import { DownloadAction } from '@/features/security/components/security-ui';
import { cn } from '@/lib/utils';

import { FORMAT } from '../format';
import { type SharedView, unlockShare } from '../share.functions';
import { PasswordToggle } from './share-dialog';
import { PaneCopyButton, PaneIcon, PaneLetter, PaneStatus, SharedPane } from './shared-pane';
import { inputKindOf, type SharedResult, sharedResult } from './shared-result';

const ago = (iso: string) => {
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    const d = Math.round(s / 86400);
    return `${d} day${d === 1 ? '' : 's'} ago`;
};
const until = (iso: string | null) => {
    if (!iso) return 'Never expires';
    const s = (Date.parse(iso) - Date.now()) / 1000;
    if (s < 3600) return `Expires in ${Math.max(1, Math.round(s / 60))} min`;
    if (s < 86400) return `Expires in ${Math.round(s / 3600)} h`;
    const d = Math.round(s / 86400);
    return `Expires in ${d} day${d === 1 ? '' : 's'}`;
};

const TONE_NEUTRAL = 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300';

/** Centred message card for every state that isn't the shared content itself. */
function StateCard({
    icon,
    tone,
    title,
    body,
    children,
}: {
    icon: IconSvgElement;
    tone: string;
    title: ReactNode;
    body: ReactNode;
    children?: ReactNode;
}) {
    return (
        <main
            id="main"
            data-enter-group
            aria-live="polite"
            className="page-scroll relative min-h-0 flex-1 overflow-y-auto"
        >
            {/* The page's shape, blurred: something is here, but nothing of it can be read */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid content-start gap-3 p-6 opacity-60 blur-[6px]"
            >
                <div className="flex gap-1.5">
                    <span className="h-6 w-28 rounded-full bg-surface-2" />
                    <span className="h-6 w-20 rounded-full bg-surface-2" />
                </div>
                <span className="h-7 w-80 max-w-full rounded-md bg-surface-2" />
                <span className="h-3 w-56 rounded bg-surface-2" />
                <div className="grid h-[55dvh] gap-3 md:grid-cols-[2fr_3fr]">
                    <span className="rounded-xl border border-line bg-surface" />
                    <span className="rounded-xl border border-line bg-surface" />
                </div>
            </div>
            <div className="relative grid min-h-full place-items-center p-6">
                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-soft dark:border-white/10 dark:bg-zinc-900">
                    <span
                        className={cn('mx-auto grid size-14 place-items-center rounded-2xl', tone)}
                    >
                        <HugeiconsIcon icon={icon} size={24} />
                    </span>
                    <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
                        {title}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{body}</p>
                    {children}
                </div>
            </div>
        </main>
    );
}

const HomeButton = () => (
    <Button asChild className="mt-6 h-9 gap-2 px-4 text-sm">
        <Link to="/">
            <HugeiconsIcon icon={Home01Icon} size={14} />
            Go to DevTools
        </Link>
    </Button>
);

/** /:code — a read-only copy of someone's JSON and result. */
export function SharedPage({ initial, code }: { initial: SharedView; code: string }) {
    const [view, setView] = useState(initial);
    const host = useHost();
    if (view.status === 'not-found')
        return (
            <StateCard
                icon={Unlink02Icon}
                tone={TONE_NEUTRAL}
                title="This link doesn’t exist"
                body={
                    <>
                        Check that{' '}
                        <code className="font-mono">
                            {host}/{code}
                        </code>{' '}
                        was copied correctly. It may also have been removed by the person who shared
                        it.
                    </>
                }
            >
                <HomeButton />
            </StateCard>
        );
    if (view.status === 'expired' || view.status === 'revoked')
        return (
            <StateCard
                icon={Clock01Icon}
                tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                title="This link has expired"
                body="It’s no longer available — shared links stop working after their expiry date, or when the owner revokes them. Ask them for a new link."
            >
                <HomeButton />
            </StateCard>
        );
    if (view.status === 'locked') return <Unlock code={view.code} onOpen={setView} />;
    return view.status === 'open' ? <SharedContent view={view} /> : null;
}

function Unlock({ code, onOpen }: { code: string; onOpen: (v: SharedView) => void }) {
    const unlock = useServerFn(unlockShare);
    const input = useRef<HTMLInputElement>(null);
    const [pw, setPw] = useState('');
    const [show, setShow] = useState(false);
    const [error, setError] = useState('');
    const [shake, setShake] = useState(0);
    const [busy, setBusy] = useState(false);

    // Restart the shake each time a wrong password is entered
    useEffect(() => {
        const el = input.current;
        if (!el || !shake) return;
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
    }, [shake]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pw) return setError('Enter the password to continue.');
        setBusy(true);
        const res = await unlock({ data: { code, password: pw } }).catch(() => ({
            ok: false as const,
        }));
        setBusy(false);
        if (res.ok) return onOpen(res.view);
        setError('That password isn’t right. Check with the person who shared the link.');
        input.current?.select();
        setShake((n) => n + 1);
    };

    return (
        <StateCard
            icon={SquareLock02Icon}
            tone={TONE_NEUTRAL}
            title={
                <>
                    This link is <span className="whitespace-nowrap">password-protected</span>
                </>
            }
            body="Enter the password the person who shared it gave you."
        >
            <form onSubmit={submit} noValidate className="mt-6 text-left">
                <label htmlFor="pw" className="text-sm font-medium">
                    Password
                </label>
                <span className="relative mt-1.5 block">
                    <Input
                        ref={input}
                        id="pw"
                        type={show ? 'text' : 'password'}
                        autoFocus
                        required
                        autoComplete="current-password"
                        value={pw}
                        onChange={(e) => setPw(e.target.value)}
                        aria-describedby="pw-error"
                        className="h-10 border-slate-200 bg-white pr-10 pl-3 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-800"
                    />
                    <PasswordToggle
                        shown={show}
                        label={show ? 'Hide password' : 'Show password'}
                        onToggle={() => setShow(!show)}
                    />
                </span>
                {/* key: a new message settles in again */}
                <p
                    key={`${error}${shake}`}
                    id="pw-error"
                    role="alert"
                    hidden={!error}
                    className="pw-error mt-1.5 text-xs text-rose-600 dark:text-rose-400"
                >
                    {error}
                </p>
                <Button type="submit" disabled={busy} className="mt-4 h-10 w-full gap-2 text-sm">
                    <HugeiconsIcon icon={SquareUnlock02Icon} size={14} />
                    {busy ? 'Checking…' : 'Unlock'}
                </Button>
            </form>
        </StateCard>
    );
}

/** Small labelled tag in the top bar (tool, Read-only, expiry, password). */
function Tag({
    icon,
    children,
    tone,
    tip,
}: {
    icon: IconSvgElement;
    children: ReactNode;
    tone?: string;
    tip?: string;
}) {
    return (
        <span
            title={tip}
            className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
                tone ?? 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300',
            )}
        >
            <HugeiconsIcon icon={icon} size={11} />
            {children}
        </span>
    );
}

type OpenView = Extract<SharedView, { status: 'open' }>;

function SharedContent({ view }: { view: OpenView }) {
    const navigate = useNavigate();
    const { copy: copyLink, copied: linkCopied } = useCopy();
    const { copy: copyResult } = useCopy();
    const def = TASKS[view.task];
    const isCompare = !!def.twoInputs;
    const isSecurity = isSecurityTask(view.task);
    const toolName = TOOLS[def.tool].name;
    const kind = inputKindOf(view.task);
    const engine = useEngineReady(kind);
    const res = useMemo(
        () => sharedResult(view.task, view.content, view.contentB ?? '', view.options),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `engine` re-runs once terser is in
        [view, engine],
    );
    const isText = view.task === 'text-share';
    // An untitled text is named by its first line ("# Hello" → Hello)
    const firstLine = isText
        ? (view.content
              .split('\n')
              .map((l) => l.replace(/^[#>*\-\s]+/, '').trim())
              .find(Boolean)
              ?.slice(0, 80) ?? '')
        : '';
    const title = view.title || firstLine || `Shared ${toolName}`;
    const mainLabel = isText
        ? 'Edit a copy'
        : isSecurity
          ? 'Open in workspace'
          : `Open in ${toolName}`;
    const [show, setShow] = useState<'result' | 'input' | 'side'>('side');
    const now = useNow();
    const soon = !!view.expiresAt && now > 0 && Date.parse(view.expiresAt) - now < 3_600_000;

    useEffect(() => {
        document.title = `${title} · Shared · DevTools`;
    }, [title]);
    // Ctrl/Cmd + Shift + C copies the result, as in the workspace
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
                e.preventDefault();
                void copyResult(res.copy, 'Result copied');
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [copyResult, res.copy]);

    const editCopy = () => {
        // Security-style pages (Share text among them) take their input from the paste hand-off
        if (isSecurity) usePastedInput.getState().open(view.task, view.content);
        else loadIntoWorkspace({ task: view.task, content: view.content, contentB: view.contentB });
        navigate(taskLink(view.task));
    };

    // Same rule as the workspace; Base64 → file has no file to save here, so nothing for it
    const act = resultActions(view.task);
    const canSave = act.download && res.kind !== 'view';
    const resultActionsNode =
        act.copy || canSave ? (
            <>
                {act.copy && <PaneCopyButton text={res.copy} what="Result copied" />}
                {canSave && <DownloadAction text={res.copy} file={res.file} title={title} />}
            </>
        ) : null;
    const resultStatus =
        res.kind === 'failed' ? (
            <PaneStatus tone="err">Couldn’t process</PaneStatus>
        ) : (
            <PaneStatus tone="info">Read-only copy</PaneStatus>
        );
    const resultMeta =
        res.kind === 'compare'
            ? `${res.changes.length} difference${res.changes.length === 1 ? '' : 's'}`
            : sizeLabel(res.copy);

    return (
        <>
            {/* A slim bar: whose page this is, the link, and the one main action */}
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-4">
                <span className="text-[13px] font-medium text-subtle">Shared with you</span>
                <span className="flex-1" />
                <Button
                    size="sm"
                    title="Copy this page’s link"
                    onClick={() => copyLink(window.location.href, 'Link copied')}
                    className={cn(linkCopied && 'copied')}
                >
                    <HugeiconsIcon icon={linkCopied ? Tick02Icon : Link01Icon} size={14} />
                    <span className="max-sm:hidden">Copy link</span>
                </Button>
                <Button
                    variant="primary"
                    size="sm"
                    className="btn-accent"
                    title={`Opens your own editable copy in ${toolName}; the original stays unchanged`}
                    onClick={editCopy}
                >
                    <HugeiconsIcon icon={PencilEdit02Icon} size={14} />
                    <span className="max-sm:hidden">{mainLabel}</span>
                    <span className="sm:hidden">Open</span>
                </Button>
            </div>
            <header className="shrink-0 px-(--page-gutter) pt-5 pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    <Tag
                        icon={def.icon}
                        tone="border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
                        tip="The tool and task used for the result"
                    >
                        {toolName} ·{' '}
                        {view.task === 'text-share' && view.options.shareFormat
                            ? FORMAT[view.options.shareFormat].label
                            : def.label}
                    </Tag>
                    <Tag icon={ViewIcon} tip="You can view and copy, but not change the original">
                        Read-only
                    </Tag>
                    {view.protected && <Tag icon={SquareLock02Icon}>Password</Tag>}
                </div>
                <h1 className="mt-2 text-xl font-semibold text-ink">{title}</h1>
                <p className="mt-1 text-xs text-subtle">
                    Shared {ago(view.createdAt)} · {view.views} view{view.views === 1 ? '' : 's'} ·{' '}
                    <span className={cn(soon && 'font-medium text-warn')}>
                        {until(view.expiresAt)}
                    </span>
                </p>
            </header>

            <main
                id="main"
                data-enter-group
                aria-live="polite"
                className="page-scroll min-h-0 flex-1 overflow-y-auto"
            >
                <div className="h-full">
                    {isText ? (
                        <SharedDocument text={view.content} res={res} title={title} />
                    ) : isSecurity ? (
                        <ResultPane
                            id="r"
                            title={`${toolName} result`}
                            badge={<PaneIcon icon={def.icon} />}
                            res={res}
                            actions={resultActionsNode}
                            status={resultStatus}
                            meta={resultMeta}
                            className="h-full"
                        />
                    ) : isCompare ? (
                        <div className="space-y-3">
                            <div className="grid gap-3 md:grid-cols-2">
                                <InputPane
                                    id="a"
                                    title="Original version"
                                    badge={
                                        <PaneLetter
                                            letter="A"
                                            className="bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                                        />
                                    }
                                    text={view.content}
                                    kind={kind}
                                    className="h-[55dvh]"
                                    wrapByDefault={false}
                                />
                                <InputPane
                                    id="b"
                                    title="Changed version"
                                    badge={
                                        <PaneLetter
                                            letter="B"
                                            className="bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                                        />
                                    }
                                    text={view.contentB ?? ''}
                                    kind={kind}
                                    className="h-[55dvh]"
                                    wrapByDefault={false}
                                />
                            </div>
                            <ResultPane
                                id="r"
                                title="Compare"
                                badge={<PaneIcon icon={GitCompareIcon} />}
                                res={res}
                                actions={resultActionsNode}
                                status={resultStatus}
                                meta={resultMeta}
                                className="h-[55dvh]"
                            />
                        </div>
                    ) : (
                        <div className="grid gap-3 px-(--page-gutter) pb-(--page-gutter)">
                            <Segmented
                                ariaLabel="Show"
                                value={show}
                                onChange={setShow}
                                items={[
                                    { value: 'result', label: 'Result' },
                                    { value: 'input', label: 'Input' },
                                    { value: 'side', label: 'Side by side' },
                                ]}
                                className="justify-self-start"
                            />
                            <div
                                className={cn(
                                    'grid gap-3',
                                    show === 'side' && 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
                                )}
                            >
                                <InputPane
                                    id="a"
                                    title={`Shared ${INPUT_COPY[kind].noun}`}
                                    badge={<PaneIcon icon={INPUT_COPY[kind].icon} />}
                                    text={view.content}
                                    kind={kind}
                                    className={cn('h-[60dvh]', show === 'result' && 'hidden')}
                                    wrapByDefault
                                />
                                <ResultPane
                                    id="r"
                                    title={def.label}
                                    badge={<PaneIcon icon={def.icon} />}
                                    res={res}
                                    actions={resultActionsNode}
                                    status={resultStatus}
                                    meta={resultMeta}
                                    className={cn('h-[60dvh]', show === 'input' && 'hidden')}
                                />
                            </div>
                            {/* What made it, and an offer to do the same with this input */}
                            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4">
                                <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-ink">
                                    <HugeiconsIcon icon={def.icon} size={18} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <b className="block text-sm font-semibold text-ink">
                                        Made with {toolName} · {def.label}
                                    </b>
                                    <span className="text-xs text-subtle">{def.description}</span>
                                </span>
                                <Button size="sm" onClick={editCopy}>
                                    Open {toolName} with this input
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </>
    );
}

/** A shared text, read as a document: Formatted (rendered) or Plain text, with Copy and Download. */
function SharedDocument({ text, res, title }: { text: string; res: SharedResult; title: string }) {
    const [plain, setPlain] = useState<'formatted' | 'plain'>('formatted');
    return (
        <article className="mx-auto grid w-full max-w-[760px] gap-3 px-(--page-gutter) pb-(--page-gutter)">
            <div className="flex flex-wrap items-center gap-2">
                <Segmented
                    ariaLabel="Show as"
                    value={plain}
                    onChange={setPlain}
                    items={[
                        { value: 'formatted', label: 'Formatted' },
                        { value: 'plain', label: 'Plain text' },
                    ]}
                />
                <span className="flex-1" />
                <PaneCopyButton text={text} what="Text copied" />
                <DownloadAction text={text} file={res.file} title={title} />
            </div>
            <div className="min-h-[50dvh] overflow-hidden rounded-xl border border-line bg-surface">
                {plain === 'plain' ? (
                    <pre className="p-5 font-mono text-[13px] leading-6 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
                        {text}
                    </pre>
                ) : (
                    <ResultBody res={res} wrap />
                )}
            </div>
        </article>
    );
}

function inputStatus(text: string, kind: InputKind) {
    if (kind === 'text')
        return (
            <PaneStatus tone="info" icon={TextIcon}>
                Text
            </PaneStatus>
        );
    if (kind === 'toon') return <PaneStatus tone="ok">Valid TOON</PaneStatus>;
    // SQL depends on the dialect and Markdown is always readable: just name the language
    if (!editorColour(kind) || kind === 'sql' || kind === 'markdown')
        return (
            <PaneStatus tone="info" icon={TextIcon}>
                {INPUT_COPY[kind].noun}
            </PaneStatus>
        );
    const p =
        kind === 'xml'
            ? parseXml(text)
            : kind === 'yaml'
              ? parseYaml(text)
              : kind === 'toml'
                ? parseToml(text)
                : kind === 'env'
                  ? parseEnv(text)
                  : kind === 'csv'
                    ? parseCsv(text)
                    : parseJson(text);
    return p.ok ? (
        <PaneStatus tone="ok">Valid {INPUT_COPY[kind].noun}</PaneStatus>
    ) : (
        <PaneStatus tone="err">Problem on line {!p.empty ? p.error.line : 1}</PaneStatus>
    );
}

interface InputPaneProps {
    id: string;
    title: string;
    badge: ReactNode;
    text: string;
    kind: InputKind;
    className: string;
    wrapByDefault: boolean;
}

/** The shared input (or A / B when comparing), with its own Copy and Wrap lines. */
function InputPane({ id, title, badge, text, kind, className, wrapByDefault }: InputPaneProps) {
    const [wrap, setWrap] = useState(wrapByDefault);
    return (
        <SharedPane
            id={id}
            title={title}
            badge={badge}
            className={className}
            actions={<PaneCopyButton text={text} what="Input copied" />}
            status={inputStatus(text, kind)}
            meta={sizeLabel(text)}
            wrap={{ on: wrap, set: setWrap }}
        >
            <CodeView text={text} language={editorColour(kind) || 'text'} wrap={wrap} />
        </SharedPane>
    );
}

interface ResultPaneProps {
    id: string;
    title: string;
    badge: ReactNode;
    res: SharedResult;
    actions: ReactNode;
    status: ReactNode;
    meta: string;
    className: string;
}

function ResultPane({ id, title, badge, res, actions, status, meta, className }: ResultPaneProps) {
    const [wrap, setWrap] = useState(false);
    return (
        <SharedPane
            id={id}
            title={title}
            badge={badge}
            className={className}
            actions={actions}
            status={status}
            meta={meta}
            wrap={res.kind === 'code' ? { on: wrap, set: setWrap } : undefined}
        >
            <ResultBody res={res} wrap={wrap} />
        </SharedPane>
    );
}

function ResultBody({ res, wrap }: { res: SharedResult; wrap: boolean }) {
    switch (res.kind) {
        case 'code':
            return (
                <CodeView
                    text={res.text}
                    language={res.language}
                    wrap={wrap || !!res.forceWrap}
                    numbers={!wrap}
                />
            );
        case 'tree':
            return <TreeView value={res.value} />;
        case 'html':
            return <HtmlPreview html={res.html} />;
        case 'view': {
            const v = res.view;
            if (v.kind === 'cards')
                return <CardsView cards={v.cards} layout={v.layout} empty={v.empty} />;
            if (v.kind === 'unicode') return <UnicodeView entries={v.entries} empty={v.empty} />;
            if (v.kind === 'emoji')
                return <EmojiView query={v.query} category={v.category} tone={v.tone} />;
            if (v.kind === 'media') return <MediaView info={v.info} code={v.code} />;
            if (v.kind === 'table')
                return (
                    <TableView cols={v.cols} rows={v.rows} numbered={v.numbered} note={v.note} />
                );
            if (v.kind === 'validate') return <ValidateView report={v.report} noun={v.noun} />;
            if (v.kind === 'js-validate')
                return <JsValidateView lines={v.lines} chars={v.chars} size={v.size} />;
            return null;
        }
        case 'failed':
            return (
                <p className="p-6 text-sm text-rose-600 dark:text-rose-400">
                    This shared input couldn’t be processed: {res.message}
                </p>
            );
        case 'compare':
            return res.changes.length ? (
                <ul>
                    {res.changes.map((c) => (
                        <li
                            key={`${c.kind}${c.path}`}
                            className={cn(
                                'flex flex-col gap-1 border-t border-l-4 border-t-slate-100 px-4 py-3 first:border-t-0 dark:border-t-white/5',
                                changeBar(c.kind),
                            )}
                        >
                            <span className="flex items-center gap-3">
                                <ChangeKindLabel kind={c.kind} />
                                <code className="truncate font-mono text-xs">{c.path}</code>
                            </span>
                            <span className="pl-[6.75rem] text-sm break-all text-slate-600 dark:text-slate-300">
                                <ChangeDetail change={c} />
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="p-6 text-center text-sm text-slate-500">
                    No differences — both versions are the same.
                </p>
            );
    }
}
