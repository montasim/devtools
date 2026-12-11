import { TASK_IDS, TASKS, TOOLS, type TaskId } from '@/features/json/tasks/registry';

/** Edits between two strings (insert, delete, replace, and swapping two neighbours counts once). */
export function editDistance(a: string, b: string): number {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
                d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    return d[a.length][b.length];
}

/**
 * The tasks whose address is nearest to a mistyped one (`/tools/jsno` → JSON's tasks): the tool part
 * weighs most, then the task part; without a task part, a tool's default task comes first.
 */
export function closestTasks(pathname: string, count = 3): TaskId[] {
    const [, section, tool = '', slug = ''] = pathname.toLowerCase().split('/');
    const typedTool = section === 'tools' ? tool : section;
    const typedSlug = section === 'tools' ? slug : tool;
    const scored = TASK_IDS.map((id) => {
        const t = TASKS[id];
        const toolScore =
            editDistance(typedTool, t.tool) / Math.max(typedTool.length, t.tool.length, 1);
        const slugScore = typedSlug
            ? editDistance(typedSlug, t.slug) / Math.max(typedSlug.length, t.slug.length, 1)
            : id === TOOLS[t.tool].defaultTask
              ? 0
              : 0.5;
        return { id, score: toolScore * 2 + slugScore };
    }).sort((a, b) => a.score - b.score);
    return scored.slice(0, count).map((s) => s.id);
}

// Self-check: a swapped letter still finds the tool
if (import.meta.env?.DEV && editDistance('jsno', 'json') !== 1) throw new Error('editDistance');
