import type { CSSProperties } from 'react';

import { emWidth } from '@/lib/em-width';
import { cn } from '@/lib/utils';

type MarkLook = {
    kind: string;
    color: string;
    text?: string;
    url?: string;
    points?: [number, number][];
    font?: string;
    label?: string;
    most?: number;
};

const SCRIPT = 'italic 100px "Times New Roman", serif';
const PLAIN = '100px Arial, Helvetica, sans-serif';

function MarkWords({
    text,
    color,
    script,
    most = 1,
}: {
    text: string;
    color: string;
    script?: boolean;
    most?: number;
}) {
    const lines = text.split(/\r?\n/);
    const widest = Math.max(0.01, ...lines.map((line) => emWidth(line, script ? SCRIPT : PLAIN)));
    const style: CSSProperties = {
        color,
        fontFamily: script ? '"Times New Roman", serif' : 'Arial, Helvetica, sans-serif',
        fontStyle: script ? 'italic' : undefined,
        fontSize: `min(${Math.min(78 / lines.length, most * 100)}cqh, ${100 / widest}cqw)`,
        lineHeight: `${Math.min(100 / lines.length, most * 130)}cqh`,
    };
    return (
        <span className="[container-type:size] absolute inset-0 text-left">
            <span className="block text-left whitespace-pre" style={style}>
                {text}
            </span>
        </span>
    );
}

function MarkContent({ kind, color, text, url, points, font, label, most }: MarkLook) {
    if (label !== undefined)
        return (
            <span className="absolute inset-0 rounded-xs bg-primary/10">
                <MarkWords
                    text={text || label}
                    color={text ? color : 'var(--muted-foreground)'}
                    most={most}
                />
            </span>
        );
    if (kind === 'Edit text')
        return (
            <span className="[container-type:size] absolute inset-0 text-left">
                <span
                    className="block whitespace-pre"
                    style={{ color, font, fontSize: '91cqh', lineHeight: '100cqh' }}
                >
                    {text}
                </span>
            </span>
        );
    if (points?.length)
        return (
            <svg
                aria-hidden
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                className="absolute inset-0 size-full overflow-visible"
            >
                <polyline
                    points={points.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
        );
    if (url)
        return (
            <img
                src={url}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-contain"
            />
        );
    if (kind === 'Highlight')
        return <span className="absolute inset-0 opacity-35" style={{ backgroundColor: color }} />;
    if (kind === 'Rectangle')
        return <span className="absolute inset-0 border-2" style={{ borderColor: color }} />;
    if (kind === 'Underline')
        return (
            <span
                className="absolute inset-x-0 bottom-0 border-b-2"
                style={{ borderColor: color }}
            />
        );
    if (kind === 'Redact') return <span className="absolute inset-0 bg-black/85" />;
    if (kind === 'Watermark')
        return (
            <span className="absolute inset-0 -rotate-30 opacity-30">
                <MarkWords text={text ?? ''} color={color} />
            </span>
        );
    return (
        <span className={kind === 'Comment' ? 'absolute inset-0 bg-[#fff2ad]' : undefined}>
            <MarkWords text={text ?? ''} color={color} script={kind === 'Signature'} />
        </span>
    );
}

type Place = { x: number; y: number; width: number; height: number };

const placeStyle = ({ x, y, width, height }: Place): CSSProperties => ({
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
});

function EditableLines({ lines }: { lines: Place[] }) {
    return lines.map((line, index) => (
        <span
            key={index}
            aria-hidden
            data-slot="editable-line"
            className="pointer-events-none absolute rounded-xs border border-dotted border-[#2563eb]/60"
            style={placeStyle(line)}
        />
    ));
}

function TextCover({ areas }: { areas: Place[] }) {
    return areas.map((area, index) => (
        <span
            key={index}
            aria-hidden
            className="pointer-events-none absolute bg-white outline-2 outline-white"
            style={placeStyle(area)}
        />
    ));
}

type Hit = Place & { page: number };

function FoundWords({ hits, current }: { hits: Hit[]; current: boolean[] }) {
    return hits.map((hit, index) => (
        <span
            key={index}
            aria-hidden
            className={cn(
                'pointer-events-none absolute rounded-xs mix-blend-multiply',
                current[index] ? 'bg-[#fb923c]' : 'bg-[#fde047]',
            )}
            style={placeStyle(hit)}
        />
    ));
}

export { EditableLines, FoundWords, MarkContent, TextCover };
