import {
    AiChat02Icon,
    ArrowUpRight01Icon,
    BulbIcon,
    Calculator01Icon,
    GridViewIcon,
    Image01Icon,
    Pdf01Icon,
    TextIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';

import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { ACTIONS } from '@/features/ai/file-commands/actions';
import { loadToolActions } from '@/features/ai/tool-commands/tool-actions';
import { EmptyArt } from '@/features/api/components/page-art';
import { ALL_TOOLS, tasksOf } from '@/features/catalog/tools';
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { NoMatches } from '@/features/json/components/result/states';
import { cn } from '@/lib/utils';

import { runsInChat } from '../run';
import { TIPS } from '../tips';

/** Kinds of input, each with requests the chat answers. Clicking one puts its words in the box. */
const KINDS = [
    {
        id: 'image',
        label: 'Image',
        icon: Image01Icon,
        tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
        hint: 'Attach an image with +, then send',
        examples: [
            'rotate it 90 degrees',
            'make it grayscale',
            'resize to 800 wide then convert to webp',
            'make this photo an instagram post',
        ],
    },
    {
        id: 'pdf',
        label: 'PDF',
        icon: Pdf01Icon,
        tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
        hint: 'Attach a PDF with +, then send',
        examples: [
            'keep pages 2 to 4 then compress',
            'convert this pdf to markdown',
            'protect this pdf with a password',
            'remove the metadata from this pdf',
        ],
    },
    {
        id: 'text',
        label: 'Text',
        icon: TextIcon,
        tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
        hint: 'Paste your text after the words, then send',
        examples: [
            'format this JSON',
            'show this csv as a table',
            'how many words are in this',
            'decode this JWT',
        ],
    },
    {
        id: 'none',
        label: 'Nothing to attach',
        icon: Calculator01Icon,
        tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
        hint: 'Send it as it is',
        examples: [
            'a loan of 20000 at 5% for 5 years',
            'generate 5 UUIDs',
            'when does the ssl certificate for example.com expire',
            'make a short link for https://example.com',
        ],
    },
] as const;
type KindId = (typeof KINDS)[number]['id'];

/** A changing value every `ms`, from 0; paused while `paused`. */
function useTick(ms: number, paused = false) {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        if (paused) return;
        const timer = setInterval(() => setTick((t) => t + 1), ms);
        return () => clearInterval(timer);
    }, [ms, paused]);
    return tick;
}

/**
 * The empty chat: pick what you have (image, PDF, text, nothing) and a request for it; the kinds
 * turn by themselves until you pick one. Below, a changing tip and the list of what the chat does.
 */
export function ChatWelcome({ onExample }: { onExample: (text: string) => void }) {
    const [picked, setPicked] = useState<KindId>();
    const [hover, setHover] = useState(false);
    // Touch screens can't pause on hover, so the kinds turn only for a mouse, until one is picked
    const [touch] = useState(
        () => typeof window !== 'undefined' && matchMedia('(hover: none)').matches,
    );
    const turn = useTick(6000, hover || touch || Boolean(picked));
    const tip = useTick(8000);
    const kind = KINDS.find((k) => k.id === picked) ?? KINDS[turn % KINDS.length];
    return (
        <div className="grid h-full flex-1 place-items-center p-4 sm:p-8">
            <div className="w-full max-w-xl text-center">
                <EmptyArt icon={AiChat02Icon} />
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    What should we work on?
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Pick what you have and a request, or type your own.
                </p>
                <div
                    className="mt-4 grid gap-3"
                    onMouseEnter={() => setHover(true)}
                    onMouseLeave={() => setHover(false)}
                    onPointerDown={() => setPicked(kind.id)}
                >
                    <div
                        role="tablist"
                        aria-label="What you have"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {KINDS.map((k) => (
                            <button
                                key={k.id}
                                type="button"
                                role="tab"
                                aria-selected={k.id === kind.id}
                                onClick={() => setPicked(k.id)}
                                className={cn(
                                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition',
                                    k.id === kind.id
                                        ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5',
                                )}
                            >
                                <HugeiconsIcon icon={k.icon} size={14} />
                                {k.label}
                            </button>
                        ))}
                    </div>
                    <ul
                        key={kind.id}
                        className="sec-cascade grid gap-2 sm:grid-cols-2"
                        aria-label={`Requests: ${kind.label}`}
                    >
                        {kind.examples.map((example) => (
                            <li key={example}>
                                <button
                                    type="button"
                                    title={kind.hint}
                                    onClick={() => onExample(example)}
                                    className="group/ex flex h-full w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left shadow-xs transition hover:-translate-y-px hover:border-brand-300 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-500/40"
                                >
                                    <span
                                        className={cn(
                                            'grid size-8 shrink-0 place-items-center rounded-lg',
                                            kind.tone,
                                        )}
                                    >
                                        <HugeiconsIcon icon={kind.icon} size={16} />
                                    </span>
                                    <span className="min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-100">
                                        {example}
                                    </span>
                                    <HugeiconsIcon
                                        icon={ArrowUpRight01Icon}
                                        size={16}
                                        className="shrink-0 text-slate-300 transition group-hover/ex:translate-x-0.5 group-hover/ex:-translate-y-0.5 group-hover/ex:text-brand-600 dark:text-slate-600 dark:group-hover/ex:text-brand-400"
                                    />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{kind.hint}.</p>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex min-h-8 max-w-full items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                        <HugeiconsIcon icon={BulbIcon} size={14} className="shrink-0" />
                        <span key={tip} className="sec-swap text-left">
                            {TIPS[tip % TIPS.length].replace(/^Tip: (.)/, (_, c: string) =>
                                c.toUpperCase(),
                            )}
                        </span>
                    </span>
                    <Capabilities />
                </div>
            </div>
        </div>
    );
}

type Status = 'runs' | 'page' | 'not';
const STATUS: Record<Status, string> = {
    runs: 'Runs in the chat',
    page: 'Opens its page',
    not: 'Not in the chat yet',
};
const STATUS_HINT: Record<Status, string> = {
    runs: 'Ask for these in the chat: it runs them here and shows the result.',
    page: 'The chat finds these and opens their page, where you finish the work.',
    not: 'Use these from the menu for now; the chat doesn’t offer them.',
};

const SAME_JOB: [TaskId, TaskId][] = [
    ['image-resize', 'image-workflow-batch-resize'],
    ['image-compress', 'image-workflow-batch-compress'],
    ['image-convert', 'image-workflow-batch-convert'],
    ['image-edit', 'image-workflow-photo-editor'],
    ['pdf-to-text', 'pdf-workflow-to-markdown'],
];

/** Each task's place in the chat: run here, found and opened, or not offered. */
async function taskStatuses() {
    const [tools, examples] = await Promise.all([
        loadToolActions(),
        import('../../request-examples.json').then((m) => m.default as Record<string, unknown>),
    ]);
    const status = new Map<TaskId, Status>();
    for (const action of [...ACTIONS, ...tools])
        if (status.get(action.task) !== 'runs')
            status.set(action.task, runsInChat(action) ? 'runs' : 'page');
    for (const id of Object.keys(examples))
        if (id.startsWith('page:') && !status.has(id.slice(5) as TaskId))
            status.set(id.slice(5) as TaskId, 'page');
    // Tool pages whose job the chat does with another task (one image is a batch of one)
    for (const [page, chat] of SAME_JOB)
        if (status.get(chat) === 'runs' && status.get(page) !== 'runs') status.set(page, 'runs');
    return status;
}

/** A link that lists what the chat runs, what it opens on the tool's page, and what it can't do. */
export function Capabilities({ className, link }: { className?: string; link?: boolean }) {
    const [open, setOpen] = useState(false);
    const [statuses, setStatuses] = useState<Map<TaskId, Status>>();
    const [show, setShow] = useState<Status>('runs');
    const [query, setQuery] = useState('');
    useEffect(() => {
        if (open && !statuses) void taskStatuses().then(setStatuses);
    }, [open, statuses]);

    // Catalogue order: group → tool → its tasks (the REST API tabs aren't chat tasks)
    const groups = useMemo(() => {
        if (!statuses) return [];
        const q = query.trim().toLowerCase();
        const byGroup = new Map<
            string,
            { tool: string; icon: IconSvgElement; tasks: string[] }[]
        >();
        for (const tool of ALL_TOOLS) {
            const tasks = tasksOf(tool)
                .filter((t) => !t.endsWith('-api') && (statuses.get(t) ?? 'not') === show)
                .map((t) => TASKS[t].label)
                .filter(
                    (label) =>
                        !q ||
                        label.toLowerCase().includes(q) ||
                        tool.name.toLowerCase().includes(q),
                );
            if (!tasks.length) continue;
            const list = byGroup.get(tool.group) ?? [];
            list.push({ tool: tool.name, icon: tool.icon, tasks: [...new Set(tasks)] });
            byGroup.set(tool.group, list);
        }
        return [...byGroup];
    }, [statuses, show, query]);

    const counts = useMemo(() => {
        const c: Record<Status, number> = { runs: 0, page: 0, not: 0 };
        if (statuses)
            for (const tool of ALL_TOOLS)
                for (const t of tasksOf(tool))
                    if (!t.endsWith('-api')) c[statuses.get(t) ?? 'not']++;
        return c;
    }, [statuses]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {link ? (
                    <button
                        type="button"
                        className={cn(
                            'font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400',
                            className,
                        )}
                    >
                        What the chat can do
                    </button>
                ) : (
                    <Button variant="outline" size="sm" className={cn('rounded-full', className)}>
                        <HugeiconsIcon icon={GridViewIcon} />
                        What the chat can do
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="flex h-[min(80dvh,640px)] w-[min(92vw,640px)] flex-col gap-4">
                <DialogHeader>
                    <DialogTitle>What the chat can do</DialogTitle>
                    <DialogDescription>{STATUS_HINT[show]}</DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                    <Segmented
                        variant="options"
                        ariaLabel="Show"
                        value={show}
                        onChange={setShow}
                        items={(Object.keys(STATUS) as Status[]).map((value) => ({
                            value,
                            label: STATUS[value],
                            count: statuses ? counts[value] : undefined,
                        }))}
                    />
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Filter tools…"
                        aria-label="Filter tools"
                        className="h-8 min-w-40 flex-1"
                    />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    {!statuses ? (
                        <div className="grid gap-2" aria-hidden="true">
                            {[0, 1, 2, 3, 4].map((i) => (
                                <span key={i} className="sk block h-12 w-full rounded-lg" />
                            ))}
                        </div>
                    ) : !groups.length ? (
                        <NoMatches>
                            Nothing here matches “{query}”. Try another word, or another tab.
                        </NoMatches>
                    ) : (
                        <div key={show} className="sec-swap grid gap-4">
                            {groups.map(([group, tools]) => (
                                <section key={group}>
                                    <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                                        {group}
                                    </h3>
                                    <ul className="grid gap-3">
                                        {tools.map(({ tool, icon, tasks }) => (
                                            <li key={tool} className="flex gap-2.5">
                                                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300">
                                                    <HugeiconsIcon icon={icon} size={15} />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                                                        {tool}
                                                    </p>
                                                    <ul className="mt-1 flex flex-wrap gap-1">
                                                        {tasks.map((task) => (
                                                            <li
                                                                key={task}
                                                                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300"
                                                            >
                                                                {task}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
