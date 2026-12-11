import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { TokenList } from '@/features/json/components/result/token-list';
import { ValueRows } from '@/features/utilities/components/kit';

import type { SocialTextSlug } from './specs';
import type { socialOutput } from './text';

type Social = ReturnType<typeof socialOutput>;

/** A social text tool's result: limits per platform, thread posts, a cleaned URL, or the text. */
export function SocialResult({ slug, data }: { slug: SocialTextSlug; data: Social }) {
    const output = data.output;
    return 'limits' in data ? (
        <div className="grid gap-3 p-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
                {data.characters} characters · {data.words} words · {data.reading} read
            </p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] gap-2">
                {data.limits.map(({ label, used, limit, note }) => (
                    <div
                        key={label}
                        className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span>{label}</span>
                            <span
                                className={
                                    used > limit
                                        ? 'font-mono text-rose-700 dark:text-rose-300'
                                        : 'font-mono text-slate-500'
                                }
                            >
                                {used.toLocaleString()} / {limit.toLocaleString()}
                            </span>
                        </div>
                        <progress
                            aria-label={label}
                            value={Math.min(used, limit)}
                            max={limit}
                            className="mt-2 h-1.5 w-full accent-brand-600"
                        />
                        {(note || used > limit) && (
                            <p className="text-xs text-slate-500">
                                {used > limit
                                    ? (used - limit).toLocaleString() + ' over the limit'
                                    : note}
                            </p>
                        )}
                    </div>
                ))}
            </div>
        </div>
    ) : 'posts' in data && data.posts ? (
        <>
            <p className="px-4 pt-4 text-sm font-medium" role="status">
                {data.posts.length} {data.posts.length === 1 ? 'post' : 'posts'}
            </p>
            <ol className="sec-cascade grid gap-3 p-4">
                {data.posts.map((post, index) => (
                    <li
                        key={index}
                        className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                    >
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <p className="font-medium">Post {index + 1}</p>
                            <div className="flex items-center gap-2">
                                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {post.used} / {post.limit}
                                </span>
                                <CopyChip text={post.text} what={'post ' + (index + 1)} />
                            </div>
                        </div>
                        <p className="mt-2 text-sm break-words whitespace-pre-wrap">{post.text}</p>
                    </li>
                ))}
            </ol>
        </>
    ) : 'removed' in data ? (
        <div className="grid gap-3 p-4">
            <p className="rounded-lg bg-brand-50 p-3 font-mono text-sm break-all text-brand-900 dark:bg-brand-500/10 dark:text-brand-100">
                {output}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
                {data.removed.length
                    ? 'Removed: ' + data.removed.join(', ')
                    : 'No tracking parameters found.'}
            </p>
            <details className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
                <summary className="cursor-pointer px-2 py-1 text-sm font-medium">
                    URL parts
                </summary>
                <ValueRows
                    rows={Object.entries(data.parts).map(([label, part]) => ({
                        label,
                        value: Array.isArray(part) ? part.join(' / ') : part || '—',
                    }))}
                />
            </details>
            {data.query.length > 0 && (
                <details className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
                    <summary className="cursor-pointer px-2 py-1 text-sm font-medium">
                        Query parameters
                    </summary>
                    <ValueRows
                        rows={data.query.map((entry, index) => ({
                            label: index + 1 + ' · ' + entry.name,
                            value: entry.value,
                            detail: entry.tracking ? 'Tracking' : undefined,
                        }))}
                    />
                </details>
            )}
        </div>
    ) : slug === 'utm' ? (
        <p className="m-4 rounded-lg bg-brand-50 p-3 font-mono text-sm wrap-anywhere text-brand-900 dark:bg-brand-500/10 dark:text-brand-100">
            {output}
        </p>
    ) : slug === 'hashtags' ? (
        <TokenList items={output.split(/\s+/)} label="Formatted hashtags" />
    ) : (
        <pre className="m-4 rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-sm/6 wrap-anywhere whitespace-pre-wrap dark:border-white/10 dark:bg-white/5">
            {output}
        </pre>
    );
}

/** The AI Workspace chat's view of a social text tool's result, the same as its page. */
export function socialChatView(slug: SocialTextSlug) {
    return function SocialChatView({ data }: ChatViewProps<Social>) {
        return (
            <ChatFrame>
                <SocialResult slug={slug} data={data} />
            </ChatFrame>
        );
    };
}
