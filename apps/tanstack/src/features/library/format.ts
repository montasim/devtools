import { TASKS, type TaskId, TOOLS } from '@/features/json/tasks/registry';

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ago(ms: number, now = Date.now()) {
    const s = (now - ms) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    const d = Math.round(s / 86400);
    return `${d} day${d === 1 ? '' : 's'} ago`;
}

/** Time left on a link: "never", "in 5 min", "in 3 h", "in 2 days", or null once it has passed. */
export function until(ms: number | null, now = Date.now()) {
    if (ms == null) return 'never';
    const s = (ms - now) / 1000;
    if (s <= 0) return null;
    if (s < 3600) return `in ${Math.max(1, Math.round(s / 60))} min`;
    if (s < 86400) return `in ${Math.round(s / 3600)} h`;
    const d = Math.round(s / 86400);
    return `in ${d} day${d === 1 ? '' : 's'}`;
}

/** One line of content for a row: whitespace collapsed, first 90 characters. */
export const preview = (content: string) => content.replace(/\s+/g, ' ').slice(0, 90);

/** "JSON · Format", "XML · Compare" — the tool and the task an item was made with. */
export const toolLabel = (task: TaskId) => `${TOOLS[TASKS[task].tool].name} · ${TASKS[task].label}`;

export const fmtBytes = (n: number) =>
    n < 1024
        ? `${n} B`
        : n < 1_048_576
          ? `${(n / 1024).toFixed(1)} KB`
          : `${(n / 1_048_576).toFixed(2)} MB`;

export const shareUrl = (code: string) => `${window.location.origin}/s/${code}`;
