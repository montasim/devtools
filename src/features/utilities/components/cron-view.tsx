import { useEffect, useState } from 'react';

import { CRON_FIELDS } from '@legacy/cron/utils/cron-operations';
import { TableView } from '@/features/json/components/result/table-view';
import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import { Section, ValueRows, type ValueRow } from './kit';

/** "in 3 h 20 min" for the next runs. */
function countdown(at: Date, now: number): string {
    const m = Math.round((+at - now) / 60000);
    if (m < 1) return 'now';
    if (m < 60) return `in ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `in ${h} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
    const d = Math.floor(h / 24);
    return `in ${d} d ${h % 24 ? `${h % 24} h` : ''}`.trim();
}

/** The next runs as rows, each with how long until it. */
export const runRows = (dates: Date[], now: number): ValueRow[] =>
    dates.map((d, i) => ({
        label: i ? `Run ${i + 1}` : 'Next run',
        value: d.toLocaleString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }),
        detail: countdown(d, now),
        plain: true,
        current: i === 0,
    }));

/** The time now, updated every 30 seconds so countdowns stay current. */
export function useNow() {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 30_000);
        return () => window.clearInterval(id);
    }, []);
    return now;
}

/** The expression split into its fields, each named. */
export function CronParts({ expr }: { expr: string }) {
    return (
        <div className="flex flex-wrap gap-2" aria-label="Expression by field">
            {expr
                .trim()
                .split(/\s+/)
                .map((part, i) => (
                    <span
                        key={i}
                        className="grid min-w-16 rounded-lg border border-slate-200 px-3 py-2 text-center dark:border-white/10"
                    >
                        <span
                            key={part}
                            className="sec-swap font-mono text-lg font-semibold text-slate-900 dark:text-white"
                        >
                            {part}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {CRON_FIELDS[i]?.label ?? 'extra'}
                        </span>
                    </span>
                ))}
        </div>
    );
}

type Explained = { expression: string; description: string; nextRuns: string[] };
type Preset = { label: string; expression: string; description: string };

/** The AI Workspace chat's view of a cron expression: its fields, meaning and next runs. */
export default function CronChatView({ data }: ChatViewProps<Explained | Preset[]>) {
    const now = useNow();
    // The presets endpoint lists the page's ready-made schedules
    if (Array.isArray(data))
        return (
            <ChatFrame>
                <TableView
                    cols={['Expression', 'Schedule']}
                    rows={data.map((p) => ({ Expression: p.expression, Schedule: p.label }))}
                    note=""
                />
            </ChatFrame>
        );
    const runs = runRows(
        data.nextRuns.map((iso) => new Date(iso)),
        now,
    );
    return (
        <ChatFrame>
            <div className="grid gap-3 p-4">
                <CronParts expr={data.expression} />
                <p className="text-sm text-slate-700 dark:text-slate-200">{data.description}</p>
            </div>
            <div className="border-t border-slate-200 dark:border-white/10">
                <Section title="Next runs">
                    {runs.length ? (
                        <ValueRows rows={runs} />
                    ) : (
                        <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                            It doesn’t run in the next four years.
                        </p>
                    )}
                </Section>
            </div>
        </ChatFrame>
    );
}
