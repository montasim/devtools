import { Copy01Icon, LinkSquare02Icon, Share08Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { SearchSelect } from '@/components/ui/search-select';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import { HtmlPreview } from '@/features/json/components/result/html-preview';
import { renderMarkdown } from '@/features/json/engine/markdown';
import { useLibraryStore } from '@/stores/library-store';
import { SecretField } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { useCopy } from '@/hooks/use-copy';

import { detectFormat, FORMAT, SHARE_FORMATS, type ShareFormat } from '../format';
import type { Expiry } from '../schemas';
import { createShare } from '../share.functions';
import { useOwnLinks } from './own-links';
import { SharedLinks } from './shared-links';

/** "Release checklist v2.4" → "release-checklist-v2-4"; "shared" when there's no title. */
const fileName = (title: string) =>
    title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || 'shared';

/** Words, characters, lines and a reading time, for the status line. */
function counts(text: string) {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.round(words / 230));
    const lines = text ? text.split('\n').length : 0;
    const count = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
    return [
        count(words, 'word'),
        count(text.length, 'character'),
        count(lines, 'line'),
        ...(words ? [`${minutes} min read`] : []),
    ].join(' · ');
}

const EXPIRIES: { value: Expiry; label: string }[] = [
    { value: '1h', label: '1 hour' },
    { value: '1d', label: '1 day' },
    { value: '7d', label: '7 days' },
    { value: '30d', label: '30 days' },
    { value: 'never', label: 'Always' },
];
const LABEL = 'text-[11px] font-semibold tracking-wide text-subtle uppercase';

/** The rail: how long the link works, an optional password, Create link, then the link. */
function ShareRail({ text, title, format }: { text: string; title: string; format: ShareFormat }) {
    const create = useServerFn(createShare);
    const addLink = useLibraryStore((s) => s.addLink);
    const { copy } = useCopy();
    const [expiry, setExpiry] = useState<Expiry>('7d');
    const [locked, setLocked] = useState(false);
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [made, setMade] = useState<{ url: string; expiresAt: string | null }>();

    async function make() {
        if (busy || !text.trim()) return;
        setBusy(true);
        try {
            const pw = locked ? password : '';
            const res = await create({
                data: {
                    task: 'text-share',
                    title: title.trim() || undefined,
                    content: text,
                    options: { shareFormat: format },
                    expiry,
                    password: pw || undefined,
                },
            });
            addLink({
                code: res.code,
                title: title.trim() || null,
                task: 'text-share',
                createdAt: Date.now(),
                expiresAt: res.expiresAt ? Date.parse(res.expiresAt) : null,
                protected: !!pw,
                ownerToken: res.ownerToken,
                format,
            });
            setMade({ url: res.url, expiresAt: res.expiresAt });
            copy(res.url, 'Link copied');
        } catch (error) {
            toast.error((error as Error).message || 'Couldn’t create the link');
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="grid gap-4 p-4" data-guide="share-action">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <HugeiconsIcon icon={Share08Icon} size={15} />
                Share as a link
            </h2>
            {made ? (
                <div className="sec-swap grid gap-3 rounded-xl border border-brand/30 bg-brand-soft p-3">
                    <span className="text-xs font-semibold text-brand-ink">Live · copied</span>
                    <b className="truncate text-[15px] text-ink">
                        {made.url.replace(/^https?:\/\//, '')}
                    </b>
                    <span className="text-xs text-subtle">
                        {made.expiresAt
                            ? `Works until ${new Date(made.expiresAt).toLocaleString()}`
                            : 'Works until you stop it'}
                        {locked && password && ' · password protected'}
                    </span>
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent flex-1"
                            onClick={() => copy(made.url, 'Link copied')}
                        >
                            <HugeiconsIcon icon={Copy01Icon} />
                            Copy link
                        </Button>
                        <Button size="sm" asChild>
                            <a href={made.url} target="_blank" rel="noreferrer" aria-label="Open">
                                <HugeiconsIcon icon={LinkSquare02Icon} />
                            </a>
                        </Button>
                    </div>
                    <button
                        type="button"
                        className="justify-self-start text-xs text-subtle underline-offset-2 hover:text-ink hover:underline"
                        onClick={() => setMade(undefined)}
                    >
                        Make another link
                    </button>
                </div>
            ) : (
                <>
                    <div className="grid gap-1.5">
                        <span className={LABEL}>Link works for</span>
                        <Segmented
                            ariaLabel="Link works for"
                            value={expiry}
                            onChange={setExpiry}
                            items={EXPIRIES}
                            className="w-full text-xs [&>*]:flex-1 [&>*]:px-1 [&>*]:whitespace-nowrap"
                        />
                    </div>
                    <div className="grid gap-2">
                        <label className="flex items-center justify-between gap-3 text-sm text-ink">
                            <span>
                                <span className="block font-medium">Password</span>
                                <span className="block text-xs text-subtle">
                                    Ask for it before showing the text
                                </span>
                            </span>
                            <Switch checked={locked} onCheckedChange={setLocked} />
                        </label>
                        {locked && (
                            <SecretField
                                label="Password"
                                value={password}
                                onChange={setPassword}
                                placeholder="Choose a password"
                            />
                        )}
                    </div>
                    <Button
                        variant="primary"
                        className="btn-accent"
                        disabled={!text.trim() || busy || (locked && !password)}
                        onClick={() => void make()}
                    >
                        <HugeiconsIcon icon={Share08Icon} />
                        {busy ? 'Creating…' : 'Create link'}
                    </Button>
                    {!text.trim() && (
                        <p className="-mt-2 text-center text-xs text-subtle">
                            Add some text to create a link
                        </p>
                    )}
                </>
            )}
        </div>
    );
}

/**
 * A writing page: the title and the text as a document with Write and Preview, and a rail that
 * turns it into a read-only link with an expiry and an optional password. Your recent links,
 * with their views, are under the rail.
 */
export default function ShareText({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('share.text', '');
    const [title, setTitle] = usePreference('share.title', '');
    const [picked, setPicked] = usePreference<'auto' | ShareFormat>('share.format', 'auto');
    const [view, setView] = useState<'write' | 'preview'>('write');
    const detected = useMemo(() => detectFormat(text), [text]);
    const format: ShareFormat = picked === 'auto' ? detected : picked;
    const { links, stats, stop, clearEnded } = useOwnLinks('text-share');

    const { publish } = operation;
    useEffect(() => {
        publish(
            text.trim()
                ? {
                      cards: [{ label: title.trim() || FORMAT[format].label, text }],
                      text,
                      file: `${fileName(title)}.${FORMAT[format].ext}`,
                      shareOptions: { shareFormat: format },
                      ...(title.trim() && { title: title.trim() }),
                  }
                : undefined,
        );
    }, [format, publish, text, title]);

    return (
        <div
            data-enter-group
            className="grid h-full min-h-[480px] bg-surface @min-[56rem]/workspace:grid-cols-[minmax(0,1fr)_22rem]"
        >
            <section data-enter aria-label="Text" className="flex min-h-[420px] min-w-0 flex-col">
                <div className="mx-auto flex w-full max-w-[760px] min-h-0 flex-1 flex-col px-5 pt-6 pb-3">
                    <input
                        data-guide="share-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        maxLength={80}
                        aria-label="Title"
                        placeholder="Untitled"
                        title="The link’s title, the name in Library and the file name"
                        className="w-full bg-transparent text-[28px] font-semibold tracking-tight text-ink outline-hidden placeholder:text-subtle"
                    />
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Segmented
                            ariaLabel="Write or preview"
                            value={view}
                            onChange={setView}
                            items={[
                                { value: 'write', label: 'Write' },
                                { value: 'preview', label: 'Preview' },
                            ]}
                        />
                        <div data-guide="share-format">
                            <SearchSelect
                                label="Format"
                                placeholder="Search formats…"
                                empty="No format matches"
                                value={picked}
                                onChange={setPicked}
                                options={[
                                    {
                                        value: 'auto',
                                        label: text.trim()
                                            ? `Auto (${FORMAT[detected].label})`
                                            : 'Auto',
                                    },
                                    ...SHARE_FORMATS.map((f) => ({
                                        value: f,
                                        label: FORMAT[f].label,
                                    })),
                                ]}
                            />
                        </div>
                        <span className="ml-auto text-xs text-subtle tabular-nums">
                            {counts(text)}
                        </span>
                    </div>
                    {view === 'write' ? (
                        <textarea
                            aria-label="Text to share"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            onDragOver={(e) =>
                                e.dataTransfer.types.includes('Files') && e.preventDefault()
                            }
                            onDrop={(e) => {
                                const file = e.dataTransfer.files[0];
                                if (!file) return;
                                e.preventDefault();
                                void file.text().then(setText);
                            }}
                            placeholder={
                                'Write or paste anything: notes, code, a log, a config.\nIt becomes a read-only page anyone with the link can open. Markdown and code are shown formatted.\n\nOr drop a text file here.'
                            }
                            spellCheck={format === 'markdown' || format === 'text'}
                            className="mt-4 min-h-0 flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-ink outline-hidden placeholder:text-subtle data-[code=true]:font-mono data-[code=true]:text-[13px]"
                            data-code={format !== 'markdown' && format !== 'text'}
                        />
                    ) : !text.trim() ? (
                        <p className="mt-6 text-sm text-subtle">
                            Nothing to preview yet: write something first.
                        </p>
                    ) : format === 'markdown' ? (
                        <HtmlPreview html={renderMarkdown(text)} className="mt-4 flex-1" />
                    ) : (
                        <pre className="mt-4 min-h-0 flex-1 overflow-auto rounded-lg bg-surface-2 p-4 font-mono text-[13px] whitespace-pre-wrap text-ink">
                            {text}
                        </pre>
                    )}
                </div>
            </section>
            <aside
                data-enter
                aria-label="Share as a link"
                className="flex min-h-0 flex-col border-line max-@min-[56rem]/workspace:border-t @min-[56rem]/workspace:border-l"
            >
                <ShareRail text={text} title={title} format={format} />
                <div
                    data-guide="share-links"
                    className="flex min-h-0 flex-1 flex-col border-t border-line"
                >
                    <div className="flex items-center justify-between px-4 pt-3 pb-2">
                        <span className="text-[11px] font-semibold tracking-wide text-subtle uppercase">
                            Your recent links
                            <span className="ml-1.5 font-normal tabular-nums">{links.length}</span>
                        </span>
                        <Link
                            to="/library"
                            hash="shared"
                            className="text-xs text-subtle hover:text-ink"
                        >
                            All in Library
                        </Link>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {links.length ? (
                            <SharedLinks
                                links={links}
                                stats={stats}
                                onStop={(l) => void stop(l)}
                                onClearEnded={clearEnded}
                            />
                        ) : (
                            <p className="px-4 pb-4 text-[13px] text-subtle">
                                None yet. Links you create appear here with their views.
                            </p>
                        )}
                    </div>
                </div>
            </aside>
        </div>
    );
}
