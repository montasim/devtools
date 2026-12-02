import { CheckmarkCircle02Icon, Shield01Icon } from '@hugeicons/core-free-icons';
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

import { HERO_SCENES } from '../hero-demo-data';

/** How long a result stays up before the next tool takes over. */
const HOLD = 2800;

/**
 * Live demo: a quick tour of the tools. For each one the input is typed in, the result cascades
 * out, and a thin bar fills while it stays up; then the next tool takes over, and it loops. It
 * starts when it first comes on screen; clicking a tab stops the tour and shows that tool. With
 * reduced motion it simply shows the first result.
 */
export function HeroDemo() {
    const [typed, setTyped] = useState('');
    const [typing, setTyping] = useState(false);
    const [cur, setCur] = useState(0);
    const [shown, setShown] = useState(false); // the result for `cur` is in
    const [run, setRun] = useState(0); // bumps on every result, restarting its line and bar animations
    const [touring, setTouring] = useState(true);
    const [animate, setAnimate] = useState(true);
    const [fade, setFade] = useState(false);

    const figureRef = useRef<HTMLElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    const curRef = useRef(0);
    const pickTab = useRef<(i: number) => void>(() => {});

    const placePill = useCallback(() => {
        const pill = pillRef.current;
        const btn = tabsRef.current?.querySelector<HTMLElement>(`[data-demo="${curRef.current}"]`);
        if (!pill || !btn) return;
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
        const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
        const stop = () => {
            timers.forEach(clearTimeout);
            timers = [];
        };

        const show = (i: number, anim = true) => {
            setCur(i);
            setAnimate(anim);
            setShown(true);
            setRun((r) => r + 1);
        };
        /** One scene: clear, type its input, show its result, hold, fade, then the next. */
        const play = (i: number) => {
            if (!auto) return;
            const input = HERO_SCENES[i].input;
            setFade(false);
            setShown(false);
            setCur(i);
            setTyped('');
            setTyping(true);
            let k = 0;
            const step = () => {
                k = Math.min(input.length, k + 2 + Math.round(Math.random() * 2));
                setTyped(input.slice(0, k));
                if (k < input.length) later(step, 28);
                else {
                    setTyping(false);
                    later(() => {
                        show(i);
                        later(() => setFade(true), HOLD);
                        later(() => play((i + 1) % HERO_SCENES.length), HOLD + 400);
                    }, 250);
                }
            };
            later(step, 200);
        };

        // Clicking a tab stops the tour and shows that tool's result
        pickTab.current = (i) => {
            auto = false;
            stop();
            setTouring(false);
            setFade(false);
            setTyping(false);
            setTyped(HERO_SCENES[i].input);
            show(i);
        };

        // Start when the demo first comes on screen
        const io = new IntersectionObserver(
            ([en]) => {
                if (!en?.isIntersecting) return;
                io.disconnect();
                if (reduce) {
                    setTouring(false);
                    setTyped(HERO_SCENES[0].input);
                    show(0, false);
                } else play(0);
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

    const scene = HERO_SCENES[cur];

    return (
        <figure
            ref={figureRef}
            id="hero-demo"
            data-enter
            style={{ '--i': 3 } as CSSProperties}
            className="relative min-w-0"
            aria-label="Example: five tools, one input each"
        >
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-950">
                <div className="flex h-11 items-center gap-2 border-b border-slate-200 px-2 text-xs dark:border-white/10">
                    {/* Tool tabs; the pill slides to the one playing */}
                    <div
                        ref={tabsRef}
                        role="tablist"
                        aria-label="Example tool"
                        className="no-scrollbar relative flex min-w-0 overflow-x-auto rounded-lg bg-slate-100 p-0.5 dark:bg-white/5"
                    >
                        <span
                            ref={pillRef}
                            className="hero-pill absolute inset-y-0.5 left-0.5 rounded-md bg-white shadow-xs ring-1 ring-brand-200 dark:bg-zinc-800 dark:ring-brand-500/30"
                            aria-hidden="true"
                        />
                        {HERO_SCENES.map((s, i) => (
                            <button
                                key={s.tool}
                                type="button"
                                role="tab"
                                data-demo={i}
                                aria-selected={cur === i}
                                aria-label={s.label}
                                onClick={() => pickTab.current(i)}
                                className="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-500 transition-colors hover:text-slate-800 aria-selected:text-brand-700 dark:text-slate-400 dark:hover:text-white dark:aria-selected:text-brand-300"
                            >
                                <HugeiconsIcon icon={s.icon} size={12} />
                                {/* On phones only the playing tool keeps its name */}
                                <span className={cn(cur !== i && 'max-sm:hidden')}>{s.label}</span>
                            </button>
                        ))}
                    </div>
                    <span className="ml-auto hidden shrink-0 pr-1 text-slate-400 tabular-nums lg:inline">
                        {cur + 1} / {HERO_SCENES.length}
                    </span>
                </div>
                {/* Fills while a result stays up during the tour */}
                <div className="h-0.5 bg-slate-100 dark:bg-white/5" aria-hidden="true">
                    {touring && shown && (
                        <span
                            key={run}
                            className="hero-progress block h-full origin-left bg-brand-500 dark:bg-brand-400"
                            style={{ animationDuration: `${HOLD}ms` }}
                        />
                    )}
                </div>
                <div className="border-b border-dashed border-slate-200 bg-slate-50 px-4 py-3 font-mono text-[12px] leading-5 text-slate-600 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-300">
                    <span className="mb-1 block font-sans text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                        You paste
                    </span>
                    <span className="flex min-w-0 items-center">
                        <span className="truncate">{typed}</span>
                        <span
                            className={cn('hero-caret', typing && 'is-typing')}
                            aria-hidden="true"
                        />
                    </span>
                </div>
                <div className="px-4 py-3">
                    <span className="mb-1 flex items-center gap-2 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                        You get
                        <span
                            key={`t${cur}`}
                            className="hero-task font-sans text-slate-500 normal-case tracking-normal dark:text-slate-400"
                        >
                            · {scene.label} {scene.task}
                        </span>
                        <span
                            key={run}
                            className={cn(
                                'hero-status ml-auto inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 font-sans text-[10px] tracking-normal text-brand-700 normal-case ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
                                shown && 'is-on',
                            )}
                        >
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={10} />
                            <span>{scene.status}</span>
                        </span>
                    </span>
                    <pre
                        id="hero-out"
                        className={cn(
                            'h-[11.5rem] overflow-hidden font-mono text-[12px] leading-5',
                            fade && 'hero-fade',
                        )}
                    >
                        {shown &&
                            scene.lines.map((l, k) => (
                                <span
                                    key={`${run}-${k}`}
                                    className={animate ? 'hero-line' : ''}
                                    style={{ animationDelay: `${k * 45}ms` }}
                                    // Safe: every highlighter escapes the text before adding tok-* spans
                                    dangerouslySetInnerHTML={{
                                        __html: `${scene.line(l) || ' '}\n`,
                                    }}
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
