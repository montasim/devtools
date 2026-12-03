import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

/**
 * The API keys and MCP pages' header and pictures. The art moves only with
 * prefers-reduced-motion: no-preference (app.css, .ak-art); otherwise it holds still.
 */

/** The page's header card: title, lede and three steps on the left, the picture on the right. */
export function PageHero({
    title,
    lede,
    steps,
    art,
}: {
    title: string;
    lede: ReactNode;
    steps: { icon: IconSvgElement; label: string }[];
    art: ReactNode;
}) {
    return (
        <header className="relative mb-3 flex items-center gap-6 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-brand-50 via-white to-white px-5 py-6 sm:px-8 dark:border-white/10 dark:from-brand-500/10 dark:via-zinc-900 dark:to-zinc-900">
            <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                    {title}
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {lede}
                </p>
                <ol className="sec-cascade mt-5 flex flex-wrap items-center gap-2">
                    {steps.map((s, i) => (
                        <li
                            key={s.label}
                            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 py-1 pr-3 pl-1 text-xs font-medium text-slate-700 shadow-xs dark:border-white/10 dark:bg-zinc-900/80 dark:text-slate-200"
                        >
                            <span className="grid size-6 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                                {i + 1}
                            </span>
                            <HugeiconsIcon
                                icon={s.icon}
                                size={14}
                                className="text-brand-600 dark:text-brand-400"
                            />
                            {s.label}
                        </li>
                    ))}
                </ol>
            </div>
            <div className="hidden w-64 shrink-0 sm:block lg:w-80">{art}</div>
        </header>
    );
}

/** A small rounded icon tile for card headers. */
export const IconTile = ({ icon }: { icon: IconSvgElement }) => (
    <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
        <HugeiconsIcon icon={icon} size={15} />
    </span>
);

const PANEL = 'fill-white stroke-slate-200 dark:fill-zinc-900 dark:stroke-white/15';
const LINE = 'fill-slate-200 dark:fill-white/15';
const BRAND = 'fill-brand-500 dark:fill-brand-400';

/** An email arrives, a key comes out of it, the key goes into a call. */
export function KeyArt() {
    return (
        <svg
            viewBox="0 0 360 150"
            aria-hidden="true"
            className="ak-art h-auto w-full overflow-visible"
        >
            {/* Envelope */}
            <g className="ak-float">
                <rect
                    x="8"
                    y="46"
                    width="78"
                    height="54"
                    rx="8"
                    strokeWidth="2"
                    className={PANEL}
                />
                <path
                    d="M10 50l37 27 37-27"
                    fill="none"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    className="stroke-slate-300 dark:stroke-white/25"
                />
                <circle cx="80" cy="50" r="8" className={BRAND} />
                <path
                    d="M76.5 50l2.5 2.5 4.5-5"
                    fill="none"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="stroke-white"
                />
            </g>
            <path
                d="M96 73h40"
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            {/* Key */}
            <g className="ak-key">
                <circle
                    cx="164"
                    cy="73"
                    r="17"
                    strokeWidth="7"
                    className="fill-none stroke-brand-500 dark:stroke-brand-400"
                />
                <path
                    d="M181 73h44M213 73v12M222 73v8"
                    fill="none"
                    strokeWidth="7"
                    strokeLinecap="round"
                    className="stroke-brand-500 dark:stroke-brand-400"
                />
                <path
                    d="M156 64a10 10 0 0 1 8-4"
                    fill="none"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="ak-glint stroke-white/90"
                />
            </g>
            <path
                d="M234 73h20"
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            {/* The call */}
            <g className="ak-float ak-float-2">
                <rect
                    x="260"
                    y="28"
                    width="94"
                    height="92"
                    rx="10"
                    strokeWidth="2"
                    className={PANEL}
                />
                <circle cx="272" cy="40" r="2.5" className="fill-rose-300" />
                <circle cx="280" cy="40" r="2.5" className="fill-amber-300" />
                <circle cx="288" cy="40" r="2.5" className="fill-emerald-300" />
                <rect x="270" y="54" width="44" height="6" rx="3" className={`ak-line ${LINE}`} />
                <rect
                    x="270"
                    y="68"
                    width="70"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l2 ${BRAND}`}
                />
                <rect
                    x="270"
                    y="82"
                    width="56"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l3 ${LINE}`}
                />
                <rect
                    x="270"
                    y="96"
                    width="34"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l4 ${LINE}`}
                />
            </g>
            <ellipse
                cx="180"
                cy="138"
                rx="120"
                ry="4"
                className="fill-slate-200/70 dark:fill-white/[0.04]"
            />
        </svg>
    );
}

/** An assistant asks, the request travels, the tools light up in turn. */
export function McpArt() {
    return (
        <svg
            viewBox="0 0 360 150"
            aria-hidden="true"
            className="ak-art h-auto w-full overflow-visible"
        >
            {/* The assistant */}
            <g className="ak-float">
                <path
                    d="M10 40a12 12 0 0 1 12-12h80a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12H44l-16 14v-14h-6a12 12 0 0 1-12-12z"
                    strokeWidth="2"
                    className={PANEL}
                />
                <circle cx="44" cy="60" r="6" className={`ak-dot ${BRAND}`} />
                <circle cx="62" cy="60" r="6" className={`ak-dot ak-dot-2 ${BRAND}`} />
                <circle cx="80" cy="60" r="6" className={`ak-dot ak-dot-3 ${BRAND}`} />
            </g>
            <path
                d="M124 62h106"
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            <g className="ak-key">
                <rect
                    x="160"
                    y="46"
                    width="36"
                    height="32"
                    rx="9"
                    className="fill-brand-600 dark:fill-brand-500"
                />
                <path
                    d="M171 56l-4 6 4 6M185 56l4 6-4 6"
                    fill="none"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="stroke-white"
                />
            </g>
            {/* The tools */}
            <g className="ak-float ak-float-2">
                <rect
                    x="240"
                    y="20"
                    width="114"
                    height="92"
                    rx="12"
                    strokeWidth="2"
                    className={PANEL}
                />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <rect
                        key={i}
                        x={252 + (i % 3) * 32}
                        y={32 + Math.floor(i / 3) * 36}
                        width="26"
                        height="28"
                        rx="7"
                        style={{ animationDelay: `${i * 0.35}s` }}
                        className="ak-tile fill-slate-100 dark:fill-white/10"
                    />
                ))}
            </g>
            <ellipse
                cx="180"
                cy="138"
                rx="120"
                ry="4"
                className="fill-slate-200/70 dark:fill-white/[0.04]"
            />
        </svg>
    );
}

/** Sent: an envelope flies off, leaving a trail. */
export function SentArt() {
    return (
        <svg
            viewBox="0 0 160 70"
            aria-hidden="true"
            className="ak-art mx-auto h-16 w-auto overflow-visible"
        >
            <path
                d="M8 46h40M20 36h28M14 56h30"
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="4 6"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            <g className="ak-send">
                <rect
                    x="62"
                    y="18"
                    width="78"
                    height="50"
                    rx="8"
                    strokeWidth="2"
                    className={PANEL}
                />
                <path
                    d="M64 22l37 26 37-26"
                    fill="none"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    className="stroke-brand-500 dark:stroke-brand-400"
                />
            </g>
        </svg>
    );
}
