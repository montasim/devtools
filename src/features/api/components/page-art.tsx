import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Shared page headers and pictures. The art moves only with
 * prefers-reduced-motion: no-preference (app.css, .ak-art); otherwise it holds still.
 */

/** The page's header card with a full-width row for optional setup steps. */
export function PageHero({
    eyebrow,
    title,
    lede,
    details,
    steps,
    art,
    className,
    titleClassName,
    ledeClassName,
}: {
    eyebrow?: ReactNode;
    title: string;
    lede?: ReactNode;
    details?: ReactNode;
    steps?: { icon: IconSvgElement; label: string }[];
    art: ReactNode;
    className?: string;
    titleClassName?: string;
    ledeClassName?: string;
}) {
    return (
        <header
            className={cn(
                '@container/hero relative mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-brand-50 via-white to-white px-5 py-4 sm:px-6 sm:py-5 dark:border-white/10 dark:from-brand-500/10 dark:via-zinc-900 dark:to-zinc-900',
                className,
            )}
        >
            <div className="flex items-center justify-between gap-6">
                <div className="min-w-0 flex-1">
                    {eyebrow && <div className="mb-2">{eyebrow}</div>}
                    <h1
                        className={cn(
                            'text-xl font-bold tracking-tight wrap-anywhere text-slate-900 sm:text-2xl dark:text-white',
                            titleClassName,
                        )}
                    >
                        {title}
                    </h1>
                    {lede && (
                        <p
                            className={cn(
                                'mt-1 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300',
                                ledeClassName,
                            )}
                        >
                            {lede}
                        </p>
                    )}
                    {details && <div className="mt-3">{details}</div>}
                </div>
                {/* Small enough that the picture never sets the header's height */}
                <div className="hidden w-1/4 max-w-44 shrink-0 @lg/hero:block">{art}</div>
            </div>
            {/* Phones skip the steps: the numbered cards below them say the same */}
            {steps?.length ? (
                <ol className="sec-cascade mt-4 hidden flex-wrap gap-2 sm:flex">
                    {steps.map((s, i) => (
                        <li
                            key={s.label}
                            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 py-1 pr-3 pl-1 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-zinc-900/80 dark:text-slate-200"
                        >
                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                                {i + 1}
                            </span>
                            <HugeiconsIcon
                                icon={s.icon}
                                size={14}
                                className="shrink-0 text-brand-600 dark:text-brand-400"
                            />
                            {s.label}
                        </li>
                    ))}
                </ol>
            ) : null}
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

/** A note or a long address becomes a shareable link. */
export function LinkToolArt({ shorten }: { shorten: boolean }) {
    return (
        <svg
            viewBox="0 0 360 150"
            aria-hidden="true"
            className="ak-art h-auto w-full overflow-visible"
        >
            <ellipse
                cx="180"
                cy="138"
                rx="120"
                ry="4"
                className="fill-slate-200/70 dark:fill-white/[0.04]"
            />
            <g className="ak-float">
                <rect
                    x="20"
                    y={shorten ? 45 : 22}
                    width={shorten ? 142 : 115}
                    height={shorten ? 56 : 96}
                    rx="12"
                    strokeWidth="2"
                    className={PANEL}
                />
                {shorten ? (
                    <>
                        <rect x="34" y="69" width="36" height="7" rx="3.5" className={BRAND} />
                        <rect
                            x="76"
                            y="69"
                            width="70"
                            height="7"
                            rx="3.5"
                            className={`ak-line ${LINE}`}
                        />
                    </>
                ) : (
                    [38, 67, 54, 61].map((width, index) => (
                        <rect
                            key={width}
                            x="34"
                            y={40 + index * 17}
                            width={width}
                            height="6"
                            rx="3"
                            className={`ak-line ${index === 0 ? BRAND : LINE}`}
                        />
                    ))
                )}
            </g>
            <path
                d={shorten ? 'M173 73h40m-8-6 8 6-8 6' : 'M147 73h53m-8-6 8 6-8 6'}
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            <g className="ak-float ak-float-2">
                <rect
                    x="224"
                    y="47"
                    width="115"
                    height="52"
                    rx="12"
                    strokeWidth="2"
                    className={PANEL}
                />
                <rect x="236" y="60" width="26" height="26" rx="8" className={BRAND} />
                <path
                    d="m247 69 2-2a4 4 0 0 1 6 6l-2 2m-2 2-2 2a4 4 0 0 1-6-6l2-2m1 5 6-6"
                    fill="none"
                    stroke="white"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                />
                <rect
                    x="272"
                    y="69"
                    width="52"
                    height="7"
                    rx="3.5"
                    className={`ak-line ${BRAND}`}
                />
            </g>
        </svg>
    );
}

/** A saved document and the library that holds it. */
export function LibraryArt() {
    return (
        <svg
            viewBox="0 0 360 150"
            aria-hidden="true"
            className="ak-art h-auto w-full overflow-visible"
        >
            <ellipse
                cx="180"
                cy="138"
                rx="120"
                ry="4"
                className="fill-slate-200/70 dark:fill-white/[0.04]"
            />
            <g className="ak-float">
                <rect
                    x="34"
                    y="29"
                    width="76"
                    height="88"
                    rx="10"
                    strokeWidth="2"
                    transform="rotate(9 72 73)"
                    className="fill-slate-50 stroke-slate-200 dark:fill-zinc-800 dark:stroke-white/10"
                />
                <rect
                    x="18"
                    y="22"
                    width="76"
                    height="88"
                    rx="10"
                    strokeWidth="2"
                    className={PANEL}
                />
                <rect x="30" y="37" width="28" height="6" rx="3" className={`ak-line ${BRAND}`} />
                <rect
                    x="30"
                    y="52"
                    width="50"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l2 ${LINE}`}
                />
                <rect
                    x="30"
                    y="66"
                    width="39"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l3 ${LINE}`}
                />
                <rect
                    x="30"
                    y="80"
                    width="44"
                    height="6"
                    rx="3"
                    className={`ak-line ak-l4 ${LINE}`}
                />
            </g>
            <path
                d="M120 72h45m-9-7 9 7-9 7"
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            <g className="ak-float ak-float-2">
                <rect
                    x="184"
                    y="25"
                    width="153"
                    height="96"
                    rx="12"
                    strokeWidth="2"
                    className={PANEL}
                />
                {[0, 1, 2].map((i) => (
                    <g key={i}>
                        <rect
                            x="198"
                            y={39 + i * 24}
                            width="15"
                            height="15"
                            rx="4"
                            className={i === 0 ? BRAND : LINE}
                        />
                        <rect
                            x="221"
                            y={43 + i * 24}
                            width={[66, 95, 56][i]}
                            height="7"
                            rx="3.5"
                            className={`ak-line ${['', 'ak-l2', 'ak-l3'][i]} ${LINE}`}
                        />
                    </g>
                ))}
                <circle cx="326" cy="29" r="16" className={BRAND} />
                <path
                    d="M321 22h10v14l-5-3.5-5 3.5z"
                    fill="none"
                    stroke="white"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                />
            </g>
        </svg>
    );
}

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
                <circle cx="272" cy="40" r="2.5" className="fill-sky-300" />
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

/** You ask in a chat, MCP plugs it in, the tools answer. */
export function McpArt() {
    return (
        <svg
            viewBox="0 0 360 150"
            aria-hidden="true"
            className="ak-art h-auto w-full overflow-visible"
        >
            {/* The chat: you ask, the assistant answers */}
            <g className="ak-float">
                <rect
                    x="8"
                    y="28"
                    width="104"
                    height="92"
                    rx="10"
                    strokeWidth="2"
                    className={PANEL}
                />
                <rect x="46" y="42" width="54" height="16" rx="8" className={LINE} />
                <circle cx="24" cy="80" r="6" className={BRAND} />
                <rect
                    x="36"
                    y="72"
                    width="64"
                    height="16"
                    rx="8"
                    className={PANEL}
                    strokeWidth="2"
                />
                <circle cx="52" cy="80" r="2.5" className={`ak-dot ${BRAND}`} />
                <circle cx="62" cy="80" r="2.5" className={`ak-dot ak-dot-2 ${BRAND}`} />
                <circle cx="72" cy="80" r="2.5" className={`ak-dot ak-dot-3 ${BRAND}`} />
                <rect x="20" y="100" width="44" height="6" rx="3" className={LINE} />
            </g>
            <path
                d="M122 74h30M206 74h28"
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
            />
            {/* The plug: MCP joins the two */}
            <g className="ak-key">
                <path
                    d="M168 58v-10M190 58v-10"
                    fill="none"
                    strokeWidth="5"
                    strokeLinecap="round"
                    className="stroke-brand-500 dark:stroke-brand-400"
                />
                <rect
                    x="158"
                    y="56"
                    width="42"
                    height="30"
                    rx="9"
                    className="fill-brand-500 dark:fill-brand-400"
                />
                <path
                    d="M179 86v12"
                    fill="none"
                    strokeWidth="5"
                    strokeLinecap="round"
                    className="stroke-brand-500 dark:stroke-brand-400"
                />
                <path
                    d="M166 63a8 8 0 0 1 7-3"
                    fill="none"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="ak-glint stroke-white/90"
                />
            </g>
            {/* The tools answer, row by row */}
            <g className="ak-float ak-float-2">
                <rect
                    x="244"
                    y="28"
                    width="110"
                    height="92"
                    rx="10"
                    strokeWidth="2"
                    className={PANEL}
                />
                {[0, 1, 2].map((i) => (
                    <g key={i}>
                        <rect
                            x="256"
                            y={42 + i * 22}
                            width="12"
                            height="12"
                            rx="3.5"
                            className={i === 1 ? BRAND : LINE}
                        />
                        <rect
                            x="276"
                            y={45 + i * 22}
                            width={[50, 62, 40][i]}
                            height="6"
                            rx="3"
                            className={`ak-line ${['', 'ak-l2', 'ak-l3'][i]} ${i === 1 ? BRAND : LINE}`}
                        />
                    </g>
                ))}
                <circle cx="348" cy="34" r="8" className={BRAND} />
                <path
                    d="M344.5 34l2.5 2.5 4.5-5"
                    fill="none"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="stroke-white"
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

/**
 * Empty states: a card waits for content (its lines fill in), with the section's icon in a badge
 * and a dashed trail leading in. Same motion as the pictures above; still with reduced motion.
 */
export function EmptyArt({ icon }: { icon: IconSvgElement }) {
    return (
        <div className="ak-art relative mx-auto h-[104px] w-[180px]" aria-hidden="true">
            <svg viewBox="0 0 180 104" className="absolute inset-0 h-full w-full overflow-visible">
                {/* The card behind, tilted */}
                <rect
                    x="58"
                    y="14"
                    width="78"
                    height="74"
                    rx="9"
                    strokeWidth="2"
                    transform="rotate(8 97 51)"
                    className="fill-slate-50 stroke-slate-200 dark:fill-white/[0.03] dark:stroke-white/10"
                />
                <path
                    d="M6 60h30"
                    fill="none"
                    strokeWidth="2"
                    strokeDasharray="5 6"
                    strokeLinecap="round"
                    className="ak-trail stroke-brand-300 dark:stroke-brand-500/50"
                />
                {/* The card in front, filling in */}
                <g className="ak-float">
                    <rect
                        x="42"
                        y="10"
                        width="78"
                        height="80"
                        rx="9"
                        strokeWidth="2"
                        className={PANEL}
                    />
                    <rect
                        x="54"
                        y="26"
                        width="34"
                        height="6"
                        rx="3"
                        className={`ak-line ${BRAND}`}
                    />
                    <rect
                        x="54"
                        y="40"
                        width="54"
                        height="6"
                        rx="3"
                        className={`ak-line ak-l2 ${LINE}`}
                    />
                    <rect
                        x="54"
                        y="54"
                        width="44"
                        height="6"
                        rx="3"
                        className={`ak-line ak-l3 ${LINE}`}
                    />
                    <rect
                        x="54"
                        y="68"
                        width="26"
                        height="6"
                        rx="3"
                        className={`ak-line ak-l4 ${LINE}`}
                    />
                </g>
                <ellipse
                    cx="88"
                    cy="100"
                    rx="56"
                    ry="3"
                    className="fill-slate-200/70 dark:fill-white/[0.04]"
                />
            </svg>
            {/* The section's icon */}
            <span className="ak-float ak-float-2 absolute top-0 right-6 grid size-10 place-items-center rounded-full bg-brand-600 text-white shadow-md ring-4 ring-white dark:bg-brand-500 dark:ring-zinc-900">
                <HugeiconsIcon icon={icon} size={18} />
            </span>
        </div>
    );
}
