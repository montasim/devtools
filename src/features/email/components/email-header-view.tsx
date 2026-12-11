import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { GroupBand } from '@/features/utilities/components/reference-page';

import type { analyzeEmailHeaders } from '../email-headers';

type Report = ReturnType<typeof analyzeEmailHeaders>;

const delay = (ms: number | null) =>
    ms === null
        ? 'Unknown'
        : new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(ms / 1000) + ' s';

/** The delivery path, oldest first, and the authentication results the servers recorded. */
export function MailReport({ report }: { report: Report }) {
    return (
        <div className="sec-cascade">
            <GroupBand title="Delivery path" count={String(report.hops.length)} />
            {report.hops.length ? (
                <>
                    <p className="px-4 py-2 text-xs text-slate-500">
                        Oldest first · Total recorded delay {delay(report.totalDelayMs)}
                    </p>
                    <ol className="divide-y divide-slate-100 dark:divide-white/5">
                        {report.hops.map((hop) => (
                            <li key={hop.index} className="px-4 py-3 text-sm">
                                <span className="font-medium break-all">
                                    {hop.index}. {hop.from ?? 'Unknown sender'} →{' '}
                                    {hop.by ?? 'Unknown relay'}
                                </span>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                    {[
                                        hop.ip,
                                        hop.protocol,
                                        hop.time,
                                        hop.delayMs === null
                                            ? null
                                            : delay(hop.delayMs) +
                                              (hop.delayMs < 0
                                                  ? ' · timestamp earlier than previous hop'
                                                  : ''),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ') || 'No timing information recorded'}
                                </p>
                            </li>
                        ))}
                    </ol>
                </>
            ) : (
                <p className="px-4 py-3 text-sm text-slate-500">
                    This message has no Received headers.
                </p>
            )}
            <GroupBand title="Reported authentication" count={String(report.auth.length)} />
            <p className="px-4 py-2 text-xs text-slate-500">
                These are results recorded by mail servers. The analyzer performs no DNS lookup or
                signature verification.
            </p>
            {report.auth.length ? (
                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                    {report.auth.map((auth, index) => (
                        <li
                            key={index}
                            className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-sm"
                        >
                            <span className="font-semibold uppercase">{auth.method}</span>
                            <span>{auth.result}</span>
                            <span className="break-all text-xs text-slate-500">
                                {auth.server ? auth.server + ' · ' : ''}
                                {auth.source}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="px-4 py-3 text-sm text-slate-500">
                    No SPF, DKIM, DMARC or ARC results were recorded.
                </p>
            )}
        </div>
    );
}

/** The AI Workspace chat's view of an email header analysis, the same as its page. */
export default function MailChatView({ data }: ChatViewProps<Report>) {
    return (
        <ChatFrame>
            <MailReport report={data} />
        </ChatFrame>
    );
}
