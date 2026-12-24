import type { ReactNode } from 'react';

export const INK = {
    hue: 'var(--h)',
    ink: 'var(--art-ink)',
    soft: 'var(--art-soft)',
    sheet: 'var(--art-sheet)',
    edge: 'var(--art-edge)',
    line: 'var(--art-line)',
    mute: 'var(--art-mute)',
    white: '#ffffff',
    night: '#64748b',
    red: '#e5484d',
    green: '#22a06b',
    amber: '#f5b83d',
};

export const STAGE = { w: 208, h: 108 };

type Box = { x: number; y: number; w: number; h: number };

function ArtSheet({
    x,
    y,
    w,
    h,
    r = 8,
    fill = INK.sheet,
    lift = true,
    stroke = INK.edge,
    opacity = 1,
}: Box & { r?: number; fill?: string; lift?: boolean; stroke?: string; opacity?: number }) {
    return (
        <g opacity={opacity}>
            {lift ? (
                <rect x={x} y={y + 3} width={w} height={h} rx={r} fill={INK.hue} opacity={0.16} />
            ) : null}
            <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} />
        </g>
    );
}

function ArtLines({
    x,
    y,
    w,
    rows,
    gap = 8,
    h = 3,
    fill = INK.line,
}: {
    x: number;
    y: number;
    w: number;
    rows: number[];
    gap?: number;
    h?: number;
    fill?: string;
}) {
    return (
        <g data-move="type">
            {rows.map((part, index) => (
                <rect
                    key={index}
                    x={x}
                    y={y + index * gap}
                    width={Math.max(4, w * part)}
                    height={h}
                    rx={h / 2}
                    fill={fill}
                />
            ))}
        </g>
    );
}

function ArtText({
    x,
    y,
    children,
    size = 9,
    fill = INK.ink,
    anchor = 'middle',
    weight = 650,
    mono = false,
    opacity = 1,
    move,
}: {
    x: number;
    y: number;
    children: ReactNode;
    size?: number;
    fill?: string;
    anchor?: 'start' | 'middle' | 'end';
    weight?: number;
    mono?: boolean;
    opacity?: number;
    move?: string;
}) {
    return (
        <text
            data-move={move}
            x={x}
            y={y}
            fontSize={size}
            fill={fill}
            opacity={opacity}
            textAnchor={anchor}
            fontWeight={weight}
            dominantBaseline="central"
            style={{ fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)' }}
        >
            {children}
        </text>
    );
}

function pillWidth(text: string, size: number) {
    return [...text].length * size * 0.62 + 12;
}

function ArtPill({
    cx,
    cy,
    text,
    fill = INK.hue,
    color = INK.white,
    size = 8.5,
    mono = false,
}: {
    cx: number;
    cy: number;
    text: string;
    fill?: string;
    color?: string;
    size?: number;
    mono?: boolean;
}) {
    const width = pillWidth(text, size);
    const height = size + 8;
    return (
        <g data-move="pop">
            <rect
                x={cx - width / 2}
                y={cy - height / 2}
                width={width}
                height={height}
                rx={height / 2}
                fill={fill}
            />
            <ArtText x={cx} y={cy + 0.5} size={size} fill={color} mono={mono} weight={700}>
                {text}
            </ArtText>
        </g>
    );
}

function ArtArrow({
    x1,
    y1,
    x2,
    y2,
    color = INK.hue,
    width = 1.8,
    dashed = false,
    bend = 0,
}: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color?: string;
    width?: number;
    dashed?: boolean;
    bend?: number;
}) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - bend;
    const angle = Math.atan2(y2 - my, x2 - mx);
    const head = 5;
    const tip = (turn: number) => [
        (x2 - head * Math.cos(angle + turn)).toFixed(2),
        (y2 - head * Math.sin(angle + turn)).toFixed(2),
    ];
    const left = tip(-0.5);
    const right = tip(0.5);
    return (
        <g
            data-move="nudge"
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path
                d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`}
                strokeDasharray={dashed ? '3 3' : undefined}
            />
            <path d={`M${left[0]} ${left[1]} L${x2} ${y2} L${right[0]} ${right[1]}`} />
        </g>
    );
}

function ArtCheck({
    cx,
    cy,
    r = 7,
    fill = INK.green,
}: {
    cx: number;
    cy: number;
    r?: number;
    fill?: string;
}) {
    return (
        <g data-move="pop">
            <circle cx={cx} cy={cy} r={r} fill={fill} />
            <path
                d={`M${cx - r * 0.42} ${cy} l${r * 0.3} ${r * 0.32} l${r * 0.55} -${r * 0.62}`}
                fill="none"
                stroke={INK.white}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </g>
    );
}

function ArtCross({
    cx,
    cy,
    r = 7,
    fill = INK.red,
}: {
    cx: number;
    cy: number;
    r?: number;
    fill?: string;
}) {
    const d = r * 0.38;
    return (
        <g>
            <circle cx={cx} cy={cy} r={r} fill={fill} />
            <path
                d={`M${cx - d} ${cy - d} L${cx + d} ${cy + d} M${cx + d} ${cy - d} L${cx - d} ${cy + d}`}
                stroke={INK.white}
                strokeWidth={1.6}
                strokeLinecap="round"
            />
        </g>
    );
}

const SKY_TOP = '#8cc8ff';
const SKY_BOTTOM = '#e4f3ff';
const SUN = '#ffbd3a';
const HILL_BACK = '#6cc489';
const HILL_FRONT = '#2e9a60';
const SKIN = '#f1b48c';
const SHIRT = '#5b5bd6';

const back = (u: number) => 0.6 + 0.13 * Math.cos(u * 5.2 - 1);
const front = (u: number) => 0.76 + 0.08 * Math.sin(u * 6.3 + 1);

function hillPath(w: number, h: number, curve: (u: number) => number) {
    const points = Array.from({ length: 13 }, (_, index) => {
        const u = index / 12;
        return `L${(u * w).toFixed(1)} ${(curve(u) * h).toFixed(1)}`;
    });
    return `M0 ${h} ${points.join(' ')} L${w} ${h} Z`;
}

function mix(a: string, b: string, t: number) {
    const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [x, y] = [parse(a), parse(b)];
    return `rgb(${x.map((value, index) => Math.round(value + (y[index] - value) * t)).join(' ')})`;
}

function photoColor(u: number, v: number, person: boolean) {
    if (person) {
        if ((u - 0.5) ** 2 + ((v - 0.42) * 1.1) ** 2 < 0.018) return SKIN;
        if (v > 0.62 && Math.abs(u - 0.5) < 0.24 - (0.86 - v) * 0.4) return SHIRT;
    }
    if ((u - 0.74) ** 2 + (v - 0.3) ** 2 < 0.014 && !person) return SUN;
    if (v > front(u)) return HILL_FRONT;
    if (v > back(u)) return HILL_BACK;
    return mix(SKY_TOP, SKY_BOTTOM, v / 0.7);
}

function ArtMosaic({
    w,
    h,
    cells,
    person = false,
}: {
    w: number;
    h: number;
    cells: number;
    person?: boolean;
}) {
    const rows = Math.max(2, Math.round((cells * h) / w));
    const cw = w / cells;
    const ch = h / rows;
    return (
        <g data-move="resolve">
            {Array.from({ length: rows * cells }, (_, index) => {
                const cx = index % cells;
                const cy = Math.floor(index / cells);
                return (
                    <rect
                        key={index}
                        x={cx * cw}
                        y={cy * ch}
                        width={cw + 0.3}
                        height={ch + 0.3}
                        fill={photoColor((cx + 0.5) / cells, (cy + 0.5) / rows, person)}
                    />
                );
            })}
        </g>
    );
}

function ArtPicture({
    uid,
    w,
    h,
    person = false,
    blurBack = false,
}: {
    uid: string;
    w: number;
    h: number;
    person?: boolean;
    blurBack?: boolean;
}) {
    return (
        <g>
            <defs>
                <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={SKY_TOP} />
                    <stop offset="0.7" stopColor={SKY_BOTTOM} />
                </linearGradient>
                {blurBack ? (
                    <filter id={`${uid}-soft`} x="-10%" y="-10%" width="120%" height="120%">
                        <feGaussianBlur stdDeviation="2.6" />
                    </filter>
                ) : null}
            </defs>
            <g filter={blurBack ? `url(#${uid}-soft)` : undefined}>
                <rect width={w} height={h} fill={`url(#${uid}-sky)`} />
                {person ? null : (
                    <circle data-move="lift" cx={w * 0.74} cy={h * 0.3} r={h * 0.12} fill={SUN} />
                )}
                <path d={hillPath(w, h, back)} fill={HILL_BACK} />
                <path d={hillPath(w, h, front)} fill={HILL_FRONT} />
            </g>
            {person ? (
                <g>
                    <path
                        d={`M${w * 0.24} ${h} C${w * 0.26} ${h * 0.68} ${w * 0.74} ${h * 0.68} ${w * 0.76} ${h} Z`}
                        fill={SHIRT}
                    />
                    <ellipse cx={w * 0.5} cy={h * 0.42} rx={h * 0.15} ry={h * 0.17} fill={SKIN} />
                    <path
                        d={`M${w * 0.5 - h * 0.16} ${h * 0.38} C${w * 0.5 - h * 0.14} ${h * 0.18} ${w * 0.5 + h * 0.14} ${h * 0.18} ${w * 0.5 + h * 0.16} ${h * 0.38} C${w * 0.5 + h * 0.08} ${h * 0.3} ${w * 0.5 - h * 0.08} ${h * 0.3} ${w * 0.5 - h * 0.16} ${h * 0.38} Z`}
                        fill="#3b2a24"
                    />
                </g>
            ) : null}
        </g>
    );
}

function ArtFrame({
    uid,
    x,
    y,
    w,
    h,
    r = 6,
    lift = true,
    children,
}: Box & { uid: string; r?: number; lift?: boolean; children: ReactNode }) {
    return (
        <g>
            {lift ? (
                <rect x={x} y={y + 3} width={w} height={h} rx={r} fill={INK.hue} opacity={0.18} />
            ) : null}
            <defs>
                <clipPath id={`${uid}-clip`}>
                    <rect x={0} y={0} width={w} height={h} rx={r} />
                </clipPath>
            </defs>
            <g transform={`translate(${x} ${y})`}>
                <g clipPath={`url(#${uid}-clip)`}>{children}</g>
                <rect width={w} height={h} rx={r} fill="none" stroke="rgb(0 0 0 / .08)" />
            </g>
        </g>
    );
}

function ArtFile({
    x,
    y,
    w = 46,
    h = 58,
    label,
    tone = INK.hue,
    children,
    active = true,
}: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    label: string;
    tone?: string;
    children?: ReactNode;
    active?: boolean;
}) {
    const fold = 11;
    return (
        <g>
            <path
                d={`M${x} ${y + 3 + 6} q0 -6 6 -6 h${w - 6 - fold} l${fold} ${fold} v${h - fold - 6} q0 6 -6 6 h${-(w - 12)} q-6 0 -6 -6 Z`}
                fill={tone}
                opacity={active ? 0.2 : 0.08}
            />
            <path
                d={`M${x} ${y + 6} q0 -6 6 -6 h${w - 6 - fold} l${fold} ${fold} v${h - fold - 6} q0 6 -6 6 h${-(w - 12)} q-6 0 -6 -6 Z`}
                fill={INK.sheet}
                stroke={INK.edge}
            />
            <path
                d={`M${x + w - fold} ${y} v${fold - 3} q0 3 3 3 h${fold - 3}`}
                fill="none"
                stroke={INK.edge}
            />
            {children}
            <g data-move="pop">
                <rect x={x + 5} y={y + h - 19} width={w - 10} height={14} rx={4} fill={tone} />
                <ArtText
                    x={x + w / 2}
                    y={y + h - 12}
                    size={label.length > 4 ? 7 : 8}
                    fill={INK.white}
                    weight={750}
                >
                    {label}
                </ArtText>
            </g>
        </g>
    );
}

function ArtPage({
    x,
    y,
    w = 30,
    h = 40,
    label,
    fill = INK.sheet,
    tone = INK.line,
    opacity = 1,
    rotate = 0,
    lift = true,
    move,
}: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    label?: string;
    fill?: string;
    tone?: string;
    opacity?: number;
    rotate?: number;
    lift?: boolean;
    move?: string;
}) {
    return (
        <g data-move={move}>
            <g
                opacity={opacity}
                transform={rotate ? `rotate(${rotate} ${x + w / 2} ${y + h / 2})` : undefined}
            >
                <ArtSheet x={x} y={y} w={w} h={h} r={4} fill={fill} lift={lift} />
                <ArtLines
                    x={x + 5}
                    y={y + 7}
                    w={w - 10}
                    rows={[0.8, 1, 0.6]}
                    gap={5}
                    h={2}
                    fill={tone}
                />
                {label ? (
                    <ArtText x={x + w / 2} y={y + h - 9} size={9} weight={750}>
                        {label}
                    </ArtText>
                ) : null}
            </g>
        </g>
    );
}

function ArtWaveBars({
    x,
    y,
    w,
    h,
    count = 28,
    seed = 1,
    fill = INK.hue,
    shape,
}: Box & { count?: number; seed?: number; fill?: string; shape?: (u: number) => number }) {
    const step = w / count;
    return (
        <g data-move="pulse">
            {Array.from({ length: count }, (_, index) => {
                const u = index / (count - 1);
                const base =
                    0.35 +
                    0.65 * Math.abs(Math.sin(index * 1.7 + seed) * Math.cos(index * 0.45 + seed));
                const value = Math.max(0.08, base * (shape ? shape(u) : 1));
                const bar = Math.round(h * value * 100) / 100;
                return (
                    <rect
                        key={index}
                        x={x + index * step + step * 0.2}
                        y={Math.round((y + (h - bar) / 2) * 100) / 100}
                        width={step * 0.6}
                        height={bar}
                        rx={step * 0.3}
                        fill={fill}
                        style={{ animationDelay: `${index * 45}ms` }}
                    />
                );
            })}
        </g>
    );
}

export {
    ArtArrow,
    ArtCheck,
    ArtCross,
    ArtFile,
    ArtFrame,
    ArtLines,
    ArtMosaic,
    ArtPage,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    ArtWaveBars,
};
