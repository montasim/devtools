import {
    ArrowRight01Icon,
    ClipboardPasteIcon,
    Clock01Icon,
    FolderLibraryIcon,
    KeyboardIcon,
    Link01Icon,
    Search01Icon,
    Shield01Icon,
    SourceCodeIcon,
    SquareLock02Icon,
    UserBlock01Icon,
    ZapIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';

import { useModKey } from '@/components/layout/use-mod-key';
import { CATALOG, TOOL_COUNT } from '@/features/catalog/tools';
import { TASK_IDS } from '@/features/json/tasks/registry';
import { openPasteSearch, openSearch } from '@/stores/ui-store';
import { cn } from '@/lib/utils';

import { HeroDemo } from './hero-demo';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const FORMATS = [
    'JSON',
    'YAML',
    'XML',
    'CSV',
    'SQL',
    'Markdown',
    'Base64',
    'URL encoding',
    'JWT',
    'Regex',
    'UUID',
    'Hashes',
    'Passwords',
    'Cron',
    'Timestamps',
    'Colors',
    'DNS',
    'HTTP headers',
    'cURL',
    'QR codes',
];

const PRIMARY =
    'inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500';
const SECONDARY =
    'inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/5';

/** A section's small label, title and lede, centred. */
function Heading({
    kicker,
    title,
    children,
}: {
    kicker: string;
    title: string;
    children?: ReactNode;
}) {
    return (
        <div data-reveal className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase dark:text-brand-400">
                {kicker}
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-white">
                {title}
            </h2>
            {children && (
                <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
                    {children}
                </p>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------------------------------ */

/** The pitch, the two ways in, and the live demo underneath. */
export function LandingHero() {
    const mod = useModKey();
    return (
        <section className="relative overflow-hidden border-b border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-3 sm:px-4 pt-14 pb-16 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pb-20">
                <div data-enter-group className="text-center lg:text-left">
                    <p
                        data-enter
                        style={{ '--i': 0 } as CSSProperties}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 text-xs text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                    >
                        <span className="rounded-full bg-brand-600 px-2 py-0.5 font-semibold text-white">
                            {TOOL_COUNT} tools
                        </span>
                        Free, and nothing to install
                    </p>
                    <h1
                        data-enter
                        style={{ '--i': 1 } as CSSProperties}
                        className="mt-6 text-4xl leading-[1.05] font-bold tracking-tight text-balance text-slate-900 sm:text-5xl xl:text-6xl dark:text-white"
                    >
                        Every developer tool you reach for.{' '}
                        <span className="text-brand-600 dark:text-brand-400">
                            In one quiet place.
                        </span>
                    </h1>
                    <p
                        data-enter
                        style={{ '--i': 2 } as CSSProperties}
                        className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-pretty text-slate-600 lg:mx-0 dark:text-slate-300"
                    >
                        Format, convert, encode, hash and inspect, right in your browser. Paste,
                        pick a task, copy the result, or call the same tools from your code and your
                        AI assistant.
                    </p>
                    <div
                        data-enter
                        style={{ '--i': 3 } as CSSProperties}
                        className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
                    >
                        <Link to="/tools" className={cn(PRIMARY, 'group')}>
                            Explore the tools
                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={16}
                                className="transition-transform group-hover:translate-x-0.5"
                            />
                        </Link>
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={openPasteSearch}
                            className={SECONDARY}
                        >
                            <HugeiconsIcon icon={ClipboardPasteIcon} size={16} />
                            Paste to find a tool
                        </button>
                    </div>
                    <p
                        data-enter
                        style={{ '--i': 4 } as CSSProperties}
                        className="mt-4 text-sm text-slate-500 dark:text-slate-400"
                    >
                        or press{' '}
                        <button
                            type="button"
                            onClick={openSearch}
                            className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 hover:border-slate-300 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                        >
                            {mod} K
                        </button>{' '}
                        to find any tool
                    </p>
                    <ul
                        data-enter
                        style={{ '--i': 5 } as CSSProperties}
                        className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-6 text-sm text-slate-500 lg:justify-start dark:border-white/5 dark:text-slate-400"
                    >
                        {(
                            [
                                [Shield01Icon, 'Runs in your browser'],
                                [UserBlock01Icon, 'No account needed'],
                                [ZapIcon, 'Instant results'],
                            ] as const
                        ).map(([icon, text]) => (
                            <li key={text} className="flex items-center gap-2">
                                <HugeiconsIcon icon={icon} size={16} className="text-brand-600" />
                                {text}
                            </li>
                        ))}
                    </ul>
                </div>

                {/* The demo on a soft stage, with two facts floating at its corners */}
                <div className="landing-window relative">
                    <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-2 sm:p-3 dark:border-white/10 dark:bg-white/[0.03]">
                        <HeroDemo />
                    </div>
                    <span className="landing-float absolute -top-4 left-6 hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-soft sm:flex dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200">
                        <span className="grid size-6 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                            <HugeiconsIcon icon={Shield01Icon} size={14} />
                        </span>
                        Nothing uploaded
                    </span>
                    <span
                        style={{ animationDelay: '-2.5s' }}
                        className="landing-float absolute -right-3 -bottom-4 hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-soft sm:flex dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200"
                    >
                        <span className="grid size-6 place-items-center rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                            <HugeiconsIcon icon={ZapIcon} size={14} />
                        </span>
                        {TASK_IDS.length} tasks, one workspace
                    </span>
                </div>
            </div>
        </section>
    );
}

/** A slow, endless line of the formats it speaks; it pauses on hover. */
export function FormatStrip() {
    const row = (hidden: boolean) => (
        <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-10 pr-10">
            {FORMATS.map((f) => (
                <li
                    key={f}
                    className="text-sm font-semibold tracking-wide whitespace-nowrap text-slate-400 dark:text-slate-500"
                >
                    {f}
                </li>
            ))}
        </ul>
    );
    return (
        <section
            aria-label="What it handles"
            className="border-b border-slate-200 bg-slate-50/60 py-6 dark:border-white/10 dark:bg-white/[0.02]"
        >
            <div className="landing-marquee flex overflow-hidden">
                <div className="landing-marquee-track flex">
                    {row(false)}
                    {row(true)}
                </div>
            </div>
        </section>
    );
}

/* ------------------------------------------------------------------------------------------ */

function Tile({
    icon,
    title,
    children,
    visual,
    className,
}: {
    icon: IconSvgElement;
    title: string;
    children: ReactNode;
    visual: ReactNode;
    className?: string;
}) {
    return (
        <article
            data-reveal
            className={cn(
                'landing-tile group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900',
                className,
            )}
        >
            <div className="grid min-h-40 flex-1 place-items-center border-b border-slate-100 bg-slate-50/70 p-6 dark:border-white/5 dark:bg-white/[0.02]">
                {visual}
            </div>
            <div className="p-6">
                <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <HugeiconsIcon icon={icon} size={18} className="text-brand-600" />
                    {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {children}
                </p>
            </div>
        </article>
    );
}

const TASKS_DEMO = ['Format', 'Minify', 'Validate', 'To YAML', 'TypeScript', 'Tree view'];

/** Five reasons, each with a small picture of the thing itself. */
export function Features() {
    const mod = useModKey();
    return (
        <section className="mx-auto max-w-6xl px-3 sm:px-4 py-24">
            <Heading kicker="Why it’s different" title="Small tools, done properly.">
                Every tool works the same way, keeps your work on your device, and gets out of the
                way.
            </Heading>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-6">
                <Tile
                    icon={ZapIcon}
                    title="Paste. Pick a task. Done."
                    className="md:col-span-4"
                    visual={
                        <div className="flex max-w-md flex-wrap justify-center gap-2">
                            {TASKS_DEMO.map((t, i) => (
                                <span
                                    key={t}
                                    style={{ '--k': i } as CSSProperties}
                                    className="landing-chip rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-300"
                                >
                                    {t}
                                </span>
                            ))}
                        </div>
                    }
                >
                    One input, many results. Switch tasks and the answer is already there: no
                    buttons to press, no page to reload.
                </Tile>
                <Tile
                    icon={Shield01Icon}
                    title="Private by design"
                    className="md:col-span-2"
                    visual={
                        <span className="landing-lock grid size-16 place-items-center rounded-2xl bg-brand-600 text-white shadow-soft">
                            <HugeiconsIcon icon={SquareLock02Icon} size={28} />
                        </span>
                    }
                >
                    On the pages, your input never leaves the browser unless you choose to share it.
                </Tile>
                <Tile
                    icon={Link01Icon}
                    title="Share with a link"
                    className="md:col-span-2"
                    visual={
                        <div className="grid gap-2 text-center">
                            <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-700 shadow-xs dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200">
                                /7ew5osjo
                            </span>
                            <span className="flex justify-center gap-1.5 text-[11px] text-slate-500">
                                <span className="flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 ring-1 ring-slate-200 dark:bg-zinc-900 dark:ring-white/10">
                                    <HugeiconsIcon icon={SquareLock02Icon} size={11} />
                                    Password
                                </span>
                                <span className="flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 ring-1 ring-slate-200 dark:bg-zinc-900 dark:ring-white/10">
                                    <HugeiconsIcon icon={Clock01Icon} size={11} />
                                    24 h
                                </span>
                            </span>
                        </div>
                    }
                >
                    Read-only links with an expiry and an optional password. Stop one any time.
                </Tile>
                <Tile
                    icon={KeyboardIcon}
                    title="Keyboard first"
                    className="md:col-span-2"
                    visual={
                        <span className="flex items-center gap-2">
                            {[mod, 'K'].map((k) => (
                                <kbd
                                    key={k}
                                    className="landing-key grid h-14 min-w-14 place-items-center rounded-xl border border-b-4 border-slate-200 bg-white px-3 font-mono text-lg font-semibold text-slate-700 dark:border-white/15 dark:bg-zinc-900 dark:text-slate-200"
                                >
                                    {k}
                                </kbd>
                            ))}
                        </span>
                    }
                >
                    One shortcut finds any tool, any task and anything you saved.
                </Tile>
                <Tile
                    icon={FolderLibraryIcon}
                    title="Your library"
                    className="md:col-span-2"
                    visual={
                        <ul className="grid w-full max-w-56 gap-1.5">
                            {['Checkout API response', 'Release checklist', 'nginx headers'].map(
                                (t, i) => (
                                    <li
                                        key={t}
                                        style={{ '--k': i } as CSSProperties}
                                        className="landing-row truncate rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-300"
                                    >
                                        {t}
                                    </li>
                                ),
                            )}
                        </ul>
                    }
                >
                    Save a result and pick up where you left off. Stored on this device only.
                </Tile>
                <Tile
                    icon={SourceCodeIcon}
                    title="From your code and your AI"
                    className="md:col-span-6"
                    visual={
                        <div className="grid w-full max-w-md gap-2">
                            {[
                                ['REST API', 'POST /api/v1/tools/json/format'],
                                ['MCP', 'json_format'],
                            ].map(([label, code], i) => (
                                <span
                                    key={label}
                                    style={{ '--k': i } as CSSProperties}
                                    className="landing-row flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs dark:border-white/10 dark:bg-zinc-900"
                                >
                                    <span className="w-16 shrink-0 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                        {label}
                                    </span>
                                    <code className="min-w-0 font-mono text-sm break-all text-slate-700 dark:text-slate-200">
                                        {code}
                                    </code>
                                </span>
                            ))}
                        </div>
                    }
                >
                    Every tool is also a REST API, and an MCP server for Claude, Cursor and VS Code.
                    A free key comes by email; input isn’t kept, except by the tools made to keep it
                    (short links, shares).{' '}
                    <Link
                        to="/api-keys"
                        className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                    >
                        Get an API key
                    </Link>{' '}
                    ·{' '}
                    <Link
                        to="/mcp"
                        className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                    >
                        Connect your assistant
                    </Link>
                </Tile>
            </div>
        </section>
    );
}

/* ------------------------------------------------------------------------------------------ */

/** Every category as a door into /tools. */
export function Categories() {
    return (
        <section className="border-y border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto max-w-6xl px-3 sm:px-4 py-24">
                <Heading
                    kicker="What’s inside"
                    title={`${TOOL_COUNT} tools, ${CATALOG.length} kinds of work.`}
                >
                    From formatting a payload to checking a DNS record: the everyday jobs, each with
                    its own page.
                </Heading>
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {CATALOG.map((g) => (
                        <li key={g.group} data-reveal>
                            <Link
                                to="/tools"
                                hash={slug(g.group)}
                                className="landing-card group flex h-full items-start gap-4 rounded-2xl border border-slate-200 p-5 hover:border-brand-300 dark:border-white/10 dark:hover:border-brand-500/40"
                            >
                                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 transition-colors group-hover:bg-brand-50 group-hover:text-brand-600 dark:bg-white/5 dark:text-slate-300 dark:group-hover:bg-brand-500/10 dark:group-hover:text-brand-400">
                                    <HugeiconsIcon icon={g.items[0].icon} size={20} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                                        {g.group}
                                        <span className="text-xs font-normal text-slate-400 tabular-nums">
                                            {g.items.length}
                                        </span>
                                        <HugeiconsIcon
                                            icon={ArrowRight01Icon}
                                            size={14}
                                            className="ml-auto text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                                        />
                                    </span>
                                    <span className="mt-1 block truncate text-sm text-slate-500 dark:text-slate-400">
                                        {g.items
                                            .slice(0, 4)
                                            .map((t) => t.name)
                                            .join(' · ')}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

/* ------------------------------------------------------------------------------------------ */

const STEPS = [
    {
        icon: Search01Icon,
        title: 'Find the tool',
        text: 'Browse by category or press {key} and type what you need.',
    },
    {
        icon: SourceCodeIcon,
        title: 'Paste and pick a task',
        text: 'Drop in your data and choose what to do with it. The result updates as you type.',
    },
    {
        icon: Link01Icon,
        title: 'Copy, save or share',
        text: 'Copy the result, download it, keep it in your library, or share a read-only link.',
    },
];

/** Three steps on a line that draws itself in. */
export function Steps() {
    const mod = useModKey();
    return (
        <section className="mx-auto max-w-6xl px-3 sm:px-4 py-24">
            <Heading kicker="How it works" title="Three steps. No setup." />
            <ol className="relative grid grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-3 md:gap-8">
                <span
                    aria-hidden
                    data-reveal
                    className="landing-line absolute top-6 right-[16%] left-[16%] hidden h-px bg-slate-200 md:block dark:bg-white/10"
                />
                {STEPS.map((s, i) => (
                    <li key={s.title} data-reveal className="relative text-center">
                        <span className="relative mx-auto grid size-12 place-items-center rounded-full border border-slate-200 bg-white text-brand-600 shadow-soft dark:border-white/10 dark:bg-zinc-900">
                            <HugeiconsIcon icon={s.icon} size={20} />
                            <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                                {i + 1}
                            </span>
                        </span>
                        <h3 className="mt-5 font-semibold text-slate-900 dark:text-white">
                            {s.title}
                        </h3>
                        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {s.text.replace('{key}', `${mod} K`)}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/* ------------------------------------------------------------------------------------------ */

/** A number that counts up once it comes on screen (shown at once with reduced motion). */
function Count({ to }: { to: number }) {
    const ref = useRef<HTMLSpanElement>(null);
    const [n, setN] = useState(to);
    useEffect(() => {
        const el = ref.current;
        if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let frame = 0;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            const start = performance.now();
            const tick = (now: number) => {
                const p = Math.min(1, (now - start) / 1100);
                setN(Math.round(to * (1 - (1 - p) ** 4)));
                if (p < 1) frame = requestAnimationFrame(tick);
            };
            setN(0);
            frame = requestAnimationFrame(tick);
        });
        io.observe(el);
        return () => {
            io.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [to]);
    return (
        <span ref={ref} className="tabular-nums">
            {n}
        </span>
    );
}

/** The numbers, then one last way in. */
export function Closing() {
    const stats: [ReactNode, string][] = [
        [<Count key="t" to={TOOL_COUNT} />, 'tools'],
        [<Count key="c" to={CATALOG.length} />, 'categories'],
        [<Count key="k" to={TASK_IDS.length} />, 'tasks'],
        ['0', 'sign-ups needed'],
    ];
    return (
        <section className="mx-auto max-w-6xl px-3 sm:px-4 pb-24">
            <dl
                data-reveal
                className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 md:grid-cols-4 dark:border-white/10 dark:bg-white/10"
            >
                {stats.map(([value, label]) => (
                    <div key={label} className="bg-white px-6 py-8 text-center dark:bg-zinc-900">
                        <dd className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                            {value}
                        </dd>
                        <dt className="mt-1 text-sm text-slate-500 dark:text-slate-400">{label}</dt>
                    </div>
                ))}
            </dl>
            <div
                data-reveal
                className="mt-6 flex flex-col items-center gap-6 rounded-2xl bg-slate-900 px-8 py-14 text-center dark:bg-white/5"
            >
                <h2 className="max-w-xl text-3xl font-bold tracking-tight text-balance text-white">
                    Pick a tool and get on with your day.
                </h2>
                <p className="max-w-md text-slate-300">
                    No sign-up, no install. Everything runs in this tab.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Link to="/tools" className={cn(PRIMARY, 'group')}>
                        Explore the tools
                        <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            size={16}
                            className="transition-transform group-hover:translate-x-0.5"
                        />
                    </Link>
                    <Link
                        to="/library"
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                    >
                        <HugeiconsIcon icon={FolderLibraryIcon} size={16} />
                        Open your library
                    </Link>
                </div>
            </div>
        </section>
    );
}
