import { useMemo, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { formatBytes, highlight } from '@/features/json/engine';
import { cn } from '@/lib/utils';
import { Chips } from '@/features/utilities/components/kit';

export interface ResponseData {
    status: number;
    statusText: string;
    headers: [string, string][];
    body: string;
    size: number;
    time: number;
    truncated?: boolean;
    url?: string;
    redirects?: { status: number; url: string }[];
}

/** 2xx green, 3xx blue, 4xx amber, 5xx red, 0 (blocked or opaque) grey. */
export const statusTone = (s: number) =>
    s >= 500
        ? 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30'
        : s >= 400
          ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30'
          : s >= 300
            ? 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30'
            : s >= 200
              ? 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30'
              : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15';

/** The body as shown: JSON indented, HTML/XML and JSON coloured. */
function pretty(body: string, type: string): { html: string; text: string } {
    if (/json/i.test(type) || /^\s*[[{]/.test(body)) {
        try {
            const text = JSON.stringify(JSON.parse(body), null, 2);
            return { html: highlight(text, 'json'), text };
        } catch {
            /* not JSON after all */
        }
    }
    if (/html|xml|svg/i.test(type) || /^\s*</.test(body))
        return { html: highlight(body, 'xml'), text: body };
    return { html: highlight(body, 'text'), text: body };
}

/** Status, time, size; then the body (pretty) or the headers. */
export function ResponseView({ response }: { response: ResponseData }) {
    const [tab, setTab] = useState<'body' | 'headers'>('body');
    const type = response.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? '';
    const body = useMemo(() => pretty(response.body, type), [response.body, type]);
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-2.5 text-xs dark:border-white/10">
                <span
                    className={cn(
                        'rounded-full px-2 py-0.5 font-semibold tabular-nums ring-1 ring-inset',
                        statusTone(response.status),
                    )}
                >
                    {response.status || '—'} {response.statusText}
                </span>
                <span className="text-slate-500 tabular-nums dark:text-slate-400">
                    {response.time} ms
                </span>
                <span className="text-slate-500 tabular-nums dark:text-slate-400">
                    {formatBytes(response.size)}
                    {response.truncated && ' (cut at 1 MB)'}
                </span>
                {!!response.redirects?.length && (
                    <span
                        className="text-slate-500 dark:text-slate-400"
                        title={response.redirects.map((r) => `${r.status} ${r.url}`).join('\n')}
                    >
                        {response.redirects.length} redirect
                        {response.redirects.length === 1 ? '' : 's'}
                    </span>
                )}
                <span className="ml-auto">
                    <Chips
                        label="Show"
                        value={tab}
                        onChange={setTab}
                        items={[
                            { value: 'body', label: 'Body' },
                            { value: 'headers', label: `Headers · ${response.headers.length}` },
                        ]}
                    />
                </span>
            </div>
            {tab === 'body' ? (
                response.body ? (
                    <div className="relative min-h-0 flex-1">
                        <span className="absolute top-2 right-3 z-10">
                            <CopyChip text={body.text} what="response body" iconOnly />
                        </span>
                        <pre
                            key="body"
                            className="ws-scroll sec-swap h-full overflow-auto p-4 pr-14 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap"
                            // highlight() escapes the text before colouring it
                            dangerouslySetInnerHTML={{ __html: body.html }}
                        />
                    </div>
                ) : (
                    <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
                        The response has no body.
                    </p>
                )
            ) : (
                <ul className="sec-cascade min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
                    {response.headers.map(([k, v], i) => (
                        <li
                            key={`${k}${i}`}
                            className="sec-row grid grid-cols-[minmax(0,12rem)_1fr] gap-3 px-4 py-2 text-xs"
                        >
                            <span className="truncate font-mono text-slate-500 dark:text-slate-400">
                                {k}
                            </span>
                            <span className="font-mono break-all text-slate-900 dark:text-white">
                                {v}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
