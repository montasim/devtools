import {
    CheckmarkCircle02Icon,
    Shield01Icon,
    SourceCodeIcon,
    ZapIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    type CSSProperties,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { cn } from '@/lib/utils';

import { HERO_DEMOS, HERO_INPUT } from '../hero-demo-data';

/**
 * Live demo: the JSON is typed in, then the result appears for each task in turn (Format → TypeScript → YAML),
 * fades, and starts over. It starts when it first comes on screen; clicking a tab stops the autoplay and shows
 * that result. With reduced motion it simply shows the formatted result.
 */
export function HeroDemo() {
    const [typed, setTyped] = useState('');
    const [typing, setTyping] = useState(false);
    const [cur, setCur] = useState(-1);
    const [run, setRun] = useState(0); // bumps on every select, restarting the line and status animations
    const [animate, setAnimate] = useState(true);
    const [statusOn, setStatusOn] = useState(false);
    const [statusText, setStatusText] = useState('');
    const [fade, setFade] = useState(false);

    const figureRef = useRef<HTMLElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    const curRef = useRef(-1);
    const pickTab = useRef<(i: number) => void>(() => {});

    const placePill = useCallback(() => {
        const pill = pillRef.current;
        if (!pill) return;
        if (curRef.current < 0) {
            pill.style.opacity = '0';
            return;
        }
        const btn = tabsRef.current?.querySelector<HTMLElement>(`[data-demo="${curRef.current}"]`);
        if (!btn) return;
        pill.style.width = `${btn.offsetWidth}px`;
        pill.style.transform = `translateX(${btn.offsetLeft - 2}px)`;
        pill.style.opacity = '1';
    }, []);

    useLayoutEffect(() => {
        curRef.current = cur;
        placePill();
    }, [cur, placePill]);

    useEffect(() => {
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let timers: number[] = [];
        let auto = !reduce;
        let running = false;
        const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
        const stop = () => {
            timers.forEach(clearTimeout);
            timers = [];
            running = false;
        };

        const select = (i: number, anim = true) => {
            const lines = HERO_DEMOS[i].lines;
            setCur(i);
            setAnimate(anim);
            setRun((r) => r + 1);
            setStatusText(i === 0 ? 'Valid JSON' : `${lines.length} lines`);
            setStatusOn(true);
        };
        const type = (done: () => void) => {
            setTyped('');
            setCur(-1);
            setStatusOn(false);
            setTyping(true);
            let k = 0;
            const step = () => {
                k = Math.min(HERO_INPUT.length, k + 2 + Math.round(Math.random() * 2));
                setTyped(HERO_INPUT.slice(0, k));
                if (k < HERO_INPUT.length) later(step, 30);
                else {
                    setTyping(false);
                    later(done, 300);
                }
            };
            step();
        };
        const cycle = () => {
            if (!auto || running) return;
            running = true;
            type(() => {
                select(0);
                later(() => select(1), 3000);
                later(() => select(2), 6000);
                later(() => setFade(true), 8800);
                later(() => {
                    setFade(false);
                    running = false;
                    cycle();
                }, 9300);
            });
        };

        // Clicking a tab stops the autoplay and shows that result
        pickTab.current = (i) => {
            auto = false;
            stop();
            setFade(false);
            setTyping(false);
            setTyped(HERO_INPUT);
            select(i);
        };

        // Start when the demo first comes on screen
        const io = new IntersectionObserver(
            ([en]) => {
                if (!en?.isIntersecting) return;
                io.disconnect();
                if (reduce) {
                    setTyped(HERO_INPUT);
                    select(0, false);
                } else cycle();
            },
            { threshold: 0.3 },
        );
        if (figureRef.current) io.observe(figureRef.current);
        window.addEventListener('resize', placePill);
        return () => {
            io.disconnect();
            stop();
            window.removeEventListener('resize', placePill);
        };
    }, [placePill]);

    const demo = cur >= 0 ? HERO_DEMOS[cur] : null;

    return (
        <figure
            ref={figureRef}
            id="hero-demo"
            data-enter
            style={{ '--i': 3 } as CSSProperties}
            className="relative min-w-0"
            aria-label="Example: one JSON input, three results"
        >
            <div className="hero-glow" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-950">
                <div className="flex h-11 items-center gap-2 border-b border-slate-200 px-3 text-xs dark:border-white/10">
                    <HugeiconsIcon
                        icon={SourceCodeIcon}
                        size={14}
                        className="ml-1 text-brand-600 dark:text-brand-400"
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">JSON</span>
                    {/* Task tabs; the pill slides to the active one */}
                    <div
                        ref={tabsRef}
                        id="hero-tabs"
                        role="tablist"
                        aria-label="Example task"
                        className="relative ml-2 flex rounded-lg bg-slate-100 p-0.5 dark:bg-white/5"
                    >
                        <span
                            ref={pillRef}
                            id="hero-pill"
                            className="hero-pill absolute inset-y-0.5 left-0.5 rounded-md bg-white shadow-xs ring-1 ring-brand-200 dark:bg-zinc-800 dark:ring-brand-500/30"
                            aria-hidden="true"
                        />
                        {HERO_DEMOS.map((d, i) => (
                            <button
                                key={d.label}
                                type="button"
                                role="tab"
                                data-demo={i}
                                aria-selected={cur === i}
                                onClick={() => pickTab.current(i)}
                                className="relative z-10 inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-500 transition-colors hover:text-slate-800 aria-selected:text-brand-700 dark:text-slate-400 dark:hover:text-white dark:aria-selected:text-brand-300"
                            >
                                <HugeiconsIcon icon={d.icon} size={12} />
                                {d.label}
                            </button>
                        ))}
                    </div>
                    <span className="ml-auto hidden items-center gap-1 text-slate-500 lg:inline-flex dark:text-slate-400">
                        <HugeiconsIcon icon={ZapIcon} size={12} className="text-brand-500" />
                        Updates as you type
                    </span>
                </div>
                <div className="border-b border-dashed border-slate-200 bg-slate-50 px-4 py-3 font-mono text-[12px] leading-5 text-slate-600 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-300">
                    <span className="mb-1 block font-sans text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                        You paste
                    </span>
                    <span className="flex min-w-0 items-center">
                        <span id="hero-in" className="truncate">
                            {typed}
                        </span>
                        <span
                            id="hero-caret"
                            className={cn('hero-caret', typing && 'is-typing')}
                            aria-hidden="true"
                        />
                    </span>
                </div>
                <div className="px-4 py-3">
                    <span className="mb-1 flex items-center gap-2 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                        You get
                        <span
                            key={run}
                            id="hero-status"
                            className={cn(
                                'hero-status ml-auto inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 font-sans text-[10px] tracking-normal text-brand-700 normal-case ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
                                statusOn && 'is-on',
                            )}
                        >
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={10} />
                            <span>{statusText}</span>
                        </span>
                    </span>
                    <pre
                        id="hero-out"
                        className={cn(
                            'h-[11.5rem] overflow-hidden font-mono text-[12px] leading-5',
                            fade && 'hero-fade',
                        )}
                    >
                        {demo?.lines.map((l, k) => (
                            <span
                                key={`${run}-${k}`}
                                className={animate ? 'hero-line' : ''}
                                style={{ animationDelay: `${k * 45}ms` }}
                                // Safe: every highlighter escapes the text before adding tok-* spans
                                dangerouslySetInnerHTML={{ __html: `${demo.line(l) || ' '}\n` }}
                            />
                        ))}
                    </pre>
                </div>
            </div>
            <figcaption className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <HugeiconsIcon
                    icon={Shield01Icon}
                    size={12}
                    className="text-brand-600 dark:text-brand-400"
                />
                Runs on your device. Nothing is uploaded.
            </figcaption>
        </figure>
    );
}
