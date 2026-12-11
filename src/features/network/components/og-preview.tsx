import { Image01Icon, Link01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { type ReactNode, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';
import { urlError } from '@/lib/validate';

import { previewLink } from '../network.functions';
import { metaChecks, type PageMeta } from '../og';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import { ChatFrame } from './chat-frame';
import { Band, Fact, Muted } from './facts';
import { useHandedInput } from '@/features/library/paste-input';

type Result = Awaited<ReturnType<typeof previewLink>>;

const hostOf = (url: string) => {
    try {
        return new URL(url).host.replace(/^www\./, '');
    } catch {
        return url;
    }
};

/** The preview image, or a plain box when there is none or it doesn't load. */
function Picture({
    src,
    className,
    onSize,
}: {
    src: string;
    className: string;
    onSize?: (w: number, h: number) => void;
}) {
    const [failed, setFailed] = useState(false);
    if (!src || failed)
        return (
            <div
                className={cn(
                    'flex items-center justify-center bg-slate-100 text-slate-400 dark:bg-white/5',
                    className,
                )}
            >
                <HugeiconsIcon icon={Image01Icon} size={22} />
            </div>
        );
    return (
        <img
            src={src}
            alt=""
            referrerPolicy="no-referrer"
            className={cn('bg-slate-100 object-cover dark:bg-white/5', className)}
            onError={() => setFailed(true)}
            onLoad={(e) => onSize?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
        />
    );
}

const clamp = (n: number) => (n === 2 ? 'line-clamp-2' : n === 3 ? 'line-clamp-3' : 'line-clamp-1');

/** One app's preview, in our own neutral styling: the layout each app uses, not its look. */
function Mock({ app, children }: { app: string; children: ReactNode }) {
    return (
        <figure className="sec-row grid gap-1.5">
            <figcaption className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {app}
            </figcaption>
            {children}
        </figure>
    );
}

export function Previews({ m, onSize }: { m: PageMeta; onSize: (w: number, h: number) => void }) {
    const host = hostOf(m.url);
    const box =
        'overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900';
    const title = m.title || m.url;
    return (
        <div className="sec-cascade grid content-start gap-5 p-4 xl:grid-cols-2">
            <Mock app="X">
                <div className={box}>
                    <Picture src={m.image} className="aspect-[1.91/1] w-full" onSize={onSize} />
                    <div className="px-3 py-2">
                        <p className="text-xs text-slate-500">{host}</p>
                        <p className={cn('text-sm', clamp(1))}>{title}</p>
                    </div>
                </div>
            </Mock>
            <Mock app="Facebook">
                <div className={box}>
                    <Picture src={m.image} className="aspect-[1.91/1] w-full" />
                    <div className="bg-slate-50 px-3 py-2 dark:bg-white/5">
                        <p className="text-[11px] tracking-wide text-slate-500 uppercase">{host}</p>
                        <p className={cn('text-sm font-semibold', clamp(2))}>{title}</p>
                        {m.description && (
                            <p className={cn('text-xs text-slate-500', clamp(1))}>
                                {m.description}
                            </p>
                        )}
                    </div>
                </div>
            </Mock>
            <Mock app="LinkedIn">
                <div className={box}>
                    <Picture src={m.image} className="aspect-[1.91/1] w-full" />
                    <div className="px-3 py-2">
                        <p className={cn('text-sm font-semibold', clamp(2))}>{title}</p>
                        <p className="text-xs text-slate-500">{host}</p>
                    </div>
                </div>
            </Mock>
            <Mock app="Slack">
                <div className="flex gap-3 rounded-lg py-1 pl-3 shadow-[inset_3px_0_0] shadow-slate-300 dark:shadow-white/20">
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{m.siteName || host}</p>
                        <p
                            className={cn(
                                'text-sm font-semibold text-brand-700 dark:text-brand-300',
                                clamp(1),
                            )}
                        >
                            {title}
                        </p>
                        {m.description && (
                            <p
                                className={cn(
                                    'text-sm text-slate-600 dark:text-slate-300',
                                    clamp(3),
                                )}
                            >
                                {m.description}
                            </p>
                        )}
                        <Picture
                            src={m.image}
                            className="mt-2 aspect-[1.91/1] w-full max-w-sm rounded-lg"
                        />
                    </div>
                </div>
            </Mock>
            <Mock app="WhatsApp">
                <div className="max-w-sm rounded-xl bg-brand-50 p-1.5 dark:bg-brand-500/10">
                    <div className="flex overflow-hidden rounded-lg bg-white/70 dark:bg-black/20">
                        <Picture src={m.image} className="size-20 shrink-0" />
                        <div className="min-w-0 px-2.5 py-1.5">
                            <p className={cn('text-sm font-semibold', clamp(1))}>{title}</p>
                            {m.description && (
                                <p
                                    className={cn(
                                        'text-xs text-slate-600 dark:text-slate-300',
                                        clamp(2),
                                    )}
                                >
                                    {m.description}
                                </p>
                            )}
                            <p className="text-[11px] text-slate-500">{host}</p>
                        </div>
                    </div>
                    <p className="px-1.5 pt-1 text-xs break-all text-brand-700 dark:text-brand-300">
                        {m.url}
                    </p>
                </div>
            </Mock>
        </div>
    );
}

/** The tags checked (with the image's real size once it loads), then every tag found. */
export function Checklist({ r: result, size }: { r: Result; size: [number, number] | null }) {
    const checks = metaChecks(result.meta, result.image ?? undefined);
    return (
        <>
            <Band>Checklist</Band>
            <div className="sec-cascade">
                {checks.map((c) => (
                    <Fact key={c.label} label={c.label} level={c.level}>
                        <p className="text-sm break-words">{c.message}</p>
                        {c.label === 'Image' && size && (
                            <Muted>
                                {size[0]} × {size[1]} px
                                {size[0] < 600
                                    ? ': under 600 px wide, so most apps show a small card.'
                                    : ''}
                            </Muted>
                        )}
                    </Fact>
                ))}
            </div>
            <Band>Tags · {result.meta.tags.length}</Band>
            {result.meta.tags.length ? (
                <dl className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                    {result.meta.tags.map((t, i) => (
                        <div key={i} className="sec-row px-4 py-2">
                            <dt className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {t.key}
                            </dt>
                            <dd className="text-xs break-all">{t.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="px-4 py-3 text-xs text-slate-500">No meta tags in the page’s head.</p>
            )}
        </>
    );
}

/** The preview in the AI Workspace chat: the apps' previews, then the checklist and tags. */
export function OgChatView({ data }: ChatViewProps<Result>) {
    const [size, setSize] = useState<[number, number] | null>(null);
    return (
        <ChatFrame>
            <div className="border-b border-slate-200 dark:border-white/10">
                <Previews m={data.meta} onSize={(w, h) => setSize([w, h])} />
            </div>
            <Checklist r={data} size={size} />
        </ChatFrame>
    );
}

function reportText(r: Result) {
    const checks = metaChecks(result.meta, result.image ?? undefined);
    return [
        r.meta.url,
        '',
        ...checks.map(
            (c) =>
                `${c.level === 'good' ? '✓' : c.level === 'warn' ? '!' : '✗'} ${c.label}: ${c.message}`,
        ),
        '',
        ...r.meta.tags.map((t) => `${t.key}: ${t.value}`),
    ].join('\n');
}

/** How a link unfurls in apps: the previews, a checklist of the tags, and every tag found. */
export default function OgPreview({ operation }: { operation: Operation }) {
    const preview = useServerFn(previewLink);
    const [url, setUrl] = usePreference('og.url', '');
    const [result, setResult] = useState<Result | null>(null);
    const [size, setSize] = useState<[number, number] | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const invalid = urlError(url);

    const run = async () => {
        if (invalid) return;
        setBusy(true);
        setError('');
        setSize(null);
        try {
            setResult(await preview({ data: { url: url.trim() } }));
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The page couldn’t be read');
        } finally {
            setBusy(false);
        }
    };

    useHandedInput(operation.initialInput, url, setUrl, () => void run());

    const { publish } = operation;
    useEffect(() => {
        publish(
            result
                ? {
                      cards: [],
                      text: reportText(result),
                      title: `${result.meta.title || hostOf(result.meta.url)} · link preview`,
                  }
                : undefined,
        );
    }, [publish, result]);

    return (
        <Card label="Link preview">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {result && (
                            <ResultActions operation={operation} filename="link-preview.txt" />
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!invalid}
                            title={invalid || undefined}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Reading…' : 'Preview'}
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Page"
                    icon={Link01Icon}
                    type="url"
                    invalid={url.trim() ? invalid || undefined : undefined}
                    value={url}
                    onChange={setUrl}
                    onEnter={() => void run()}
                    placeholder="https://example.com/a-page"
                    mono
                    className="sm:max-w-xl"
                />
                {result && (
                    <span className="hidden text-xs text-slate-500 lg:inline dark:text-slate-400">
                        {result.time} ms
                        {result.redirects.length
                            ? ` · ${result.redirects.length} redirect${result.redirects.length === 1 ? '' : 's'}`
                            : ''}
                    </span>
                )}
            </Bar>
            <Motion
                motionKey={
                    busy
                        ? 'busy'
                        : error
                          ? 'error'
                          : result
                            ? `${result.meta.url}${result.time}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden"
            >
                {busy ? (
                    <WorkSkeleton kind="preview" label="Reading the page’s tags…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !result ? (
                    <Empty task="og-preview" title="The link previews will appear here">
                        Type a page’s address and press Preview. Its Open Graph and Twitter tags are
                        read, and shown the way chat and social apps lay them out.
                    </Empty>
                ) : (
                    <div className="grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
                        <div
                            aria-label="Previews"
                            className="min-w-0 border-b border-slate-200 lg:overflow-y-auto lg:border-b-0 dark:border-white/10"
                        >
                            <Previews m={result.meta} onSize={(w, h) => setSize([w, h])} />
                        </div>
                        <aside
                            aria-label="Tags"
                            className="min-w-0 border-slate-200 lg:overflow-y-auto lg:border-l dark:border-white/10"
                        >
                            <Checklist r={result} size={size} />
                        </aside>
                    </div>
                )}
            </Motion>
        </Card>
    );
}
