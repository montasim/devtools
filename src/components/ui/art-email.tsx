import type { ReactNode } from 'react';

import { ArtLines, ArtSheet, ArtText, INK } from '@/components/ui/art-parts';

type At = { x: number; y: number };

function MailAvatar({
    cx,
    cy,
    r,
    fill = INK.hue,
    square = false,
}: {
    cx: number;
    cy: number;
    r: number;
    fill?: string;
    square?: boolean;
}) {
    return (
        <g data-move="pop">
            <rect
                x={cx - r}
                y={cy - r}
                width={r * 2}
                height={r * 2}
                rx={square ? 0 : r}
                fill={fill}
            />
            <circle cx={cx} cy={cy - r * 0.22} r={r * 0.34} fill={INK.white} />
            <path
                d={`M${cx - r * 0.6} ${cy + r * 0.66} C${cx - r * 0.54} ${cy + r * 0.1} ${cx + r * 0.54} ${cy + r * 0.1} ${cx + r * 0.6} ${cy + r * 0.66} Z`}
                fill={INK.white}
            />
        </g>
    );
}

function MailDots({
    x,
    y,
    r = 4,
    gap = 12,
    square = false,
    fill = INK.hue,
}: At & { r?: number; gap?: number; square?: boolean; fill?: string }) {
    return (
        <g data-move="deal">
            {[0, 1, 2].map((index) => (
                <g key={index}>
                    <rect
                        x={x + index * gap}
                        y={y}
                        width={r * 2}
                        height={r * 2}
                        rx={square ? 0 : r}
                        fill={fill}
                    />
                    <circle cx={x + index * gap + r} cy={y + r} r={r * 0.36} fill={INK.white} />
                </g>
            ))}
        </g>
    );
}

function MailSignature({
    x,
    y,
    fill = INK.hue,
    square = false,
}: At & { fill?: string; square?: boolean }) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <MailAvatar cx={18} cy={20} r={18} fill={fill} square={square} />
            <rect data-move="draw-y" x={44} y={2} width={2.5} height={38} rx={1.2} fill={fill} />
            <ArtText x={54} y={7} size={9.5} anchor="start" weight={750}>
                Ada Moreno
            </ArtText>
            <ArtLines x={54} y={16} w={56} rows={[1, 0.7]} gap={7} h={3} />
            <MailDots x={54} y={32} square={square} fill={fill} />
        </g>
    );
}

function MailWindow({
    x,
    y,
    w,
    h,
    title,
    children,
}: At & { w: number; h: number; title?: string; children?: ReactNode }) {
    return (
        <g>
            <ArtSheet x={x} y={y} w={w} h={h} r={10} />
            <path
                d={`M${x} ${y + 22} V${y + 10} q0 -10 10 -10 H${x + w - 10} q10 0 10 10 V${y + 22} Z`}
                fill={INK.soft}
            />
            <path d={`M${x} ${y + 22} H${x + w}`} stroke={INK.edge} />
            {title ? (
                <ArtText x={x + 12} y={y + 11.5} size={8.5} anchor="start" weight={700}>
                    {title}
                </ArtText>
            ) : null}
            {children}
        </g>
    );
}

function MailBlank({
    x,
    y,
    w,
    h = 11,
    text,
    filled = false,
}: At & { w: number; h?: number; text?: string; filled?: boolean }) {
    return (
        <g data-move="pop">
            <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={3}
                fill={filled ? INK.hue : '#fffaeb'}
                stroke={filled ? 'none' : '#f59e0b'}
                strokeWidth={1.2}
                strokeDasharray={filled ? undefined : '3 2'}
            />
            {text ? (
                <ArtText
                    x={x + w / 2}
                    y={y + h / 2 + 0.5}
                    size={h * 0.62}
                    weight={700}
                    fill={filled ? INK.white : '#93370d'}
                >
                    {text}
                </ArtText>
            ) : null}
        </g>
    );
}

function EmailArt({ fx }: { fx: string }) {
    if (fx === 'signature')
        return (
            <g>
                <ArtSheet x={36} y={8} w={136} h={90} r={10} />
                <ArtLines x={48} y={19} w={110} rows={[1, 0.62]} gap={8} h={3} />
                <path d="M48 40 H160" stroke={INK.edge} strokeDasharray="3 3" />
                <MailSignature x={48} y={49} />
            </g>
        );
    return (
        <g>
            <g data-move="slide">
                <ArtSheet x={50} y={6} w={124} h={80} r={9} opacity={0.6} />
            </g>
            <MailWindow x={34} y={14} w={128} h={84} title="Thank you">
                <ArtText x={46} y={49} size={8.5} anchor="start">
                    Hi
                </ArtText>
                <MailBlank x={59} y={43} w={30} h={12} text="Sam" filled />
                <ArtLines x={46} y={62} w={104} rows={[1]} />
                <ArtLines x={46} y={73} w={30} rows={[1]} />
                <MailBlank x={81} y={69} w={40} h={12} text="Role" />
                <ArtLines x={126} y={73} w={24} rows={[1]} />
                <ArtLines x={46} y={86} w={64} rows={[1]} />
            </MailWindow>
        </g>
    );
}

export { EmailArt, MailAvatar, MailBlank, MailDots, MailSignature, MailWindow };
