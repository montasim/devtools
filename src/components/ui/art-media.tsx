import {
    ArtArrow,
    ArtFile,
    ArtFrame,
    ArtLines,
    ArtPage,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    ArtWaveBars,
    INK,
} from '@/components/ui/art-parts';
import { formatHue } from '@/lib/tool-art';

const IMAGE_FORMATS = new Set(['PNG', 'JPG', 'WebP', 'AVIF', 'BMP', 'GIF', 'IMG', 'ICO', 'SVG']);

function FileFace({ uid, x, y, label }: { uid: string; x: number; y: number; label: string }) {
    if (IMAGE_FORMATS.has(label))
        return (
            <ArtFrame uid={uid} x={x + 6} y={y + 9} w={34} h={24} r={3} lift={false}>
                <ArtPicture uid={uid} w={34} h={24} />
            </ArtFrame>
        );
    return <ArtLines x={x + 7} y={y + 12} w={30} rows={[0.7, 1, 0.85, 0.5]} gap={5} h={2} />;
}

export function ConvertArt({ uid, fx, a, b }: { uid: string; fx: string; a: string; b: string }) {
    if (fx === 'squeeze')
        return (
            <g>
                <ArtFile x={24} y={16} w={58} h={74} label={a} tone={INK.line}>
                    <FileFace uid={`${uid}-a`} x={30} y={22} label="IMG" />
                </ArtFile>
                <ArtArrow x1={92} y1={53} x2={120} y2={53} />
                <circle data-move="travel" cx={94} cy={53} r={3.5} fill={INK.hue} />
                <g data-move="tighten">
                    <ArtFile x={132} y={32} w={46} h={58} label={b}>
                        <FileFace uid={`${uid}-b`} x={132} y={32} label="IMG" />
                    </ArtFile>
                </g>
                <path
                    d="M126 28 l6 6 M184 28 l-6 6"
                    stroke={INK.hue}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                />
            </g>
        );
    const toneA = formatHue(a) ?? 'var(--art-line)';
    const toneB = formatHue(b) ?? INK.hue;
    return (
        <g>
            <g data-move="right">
                <g transform="rotate(-6 54 54)">
                    <ArtFile x={32} y={24} label={a} tone={toneA} active={false}>
                        <FileFace uid={`${uid}-a`} x={32} y={24} label={a} />
                    </ArtFile>
                </g>
            </g>
            <circle cx={104} cy={54} r={12} fill={INK.soft} />
            <ArtArrow x1={97} y1={54} x2={111} y2={54} />
            <circle data-move="travel" cx={84} cy={54} r={3.5} fill={INK.hue} />
            <g data-move="grow">
                <g transform="rotate(5 154 54)">
                    <ArtFile x={130} y={22} w={50} h={64} label={b} tone={toneB}>
                        <FileFace uid={`${uid}-b`} x={132} y={24} label={b} />
                    </ArtFile>
                </g>
            </g>
        </g>
    );
}

const BATCH_MARKS: Record<string, string> = {
    rotate: '↻',
    resize: '⤢',
    transform: '↻ ⤢',
    process: '⚙',
};

export function BatchArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    return (
        <g>
            {[-12, -4, 4].map((turn, index) => (
                <g key={turn} data-move={['fan-l', 'lift', 'fan-r'][index]}>
                    <g transform={`rotate(${turn} 104 56)`} opacity={index === 2 ? 1 : 0.85}>
                        <ArtFrame
                            uid={`${uid}-${index}`}
                            x={58 + index * 6}
                            y={20 + index * 3}
                            w={88}
                            h={62}
                        >
                            <ArtPicture uid={`${uid}-${index}`} w={88} h={62} />
                            {fx === 'crop' && index === 2 ? (
                                <rect
                                    x={14}
                                    y={1}
                                    width={60}
                                    height={60}
                                    fill="none"
                                    stroke="#ffffff"
                                    strokeWidth={2}
                                    strokeDasharray="4 3"
                                />
                            ) : null}
                        </ArtFrame>
                    </g>
                </g>
            ))}
            <ArtPill cx={160} cy={86} text={a || BATCH_MARKS[fx] || '×24'} />
            <ArtPill cx={50} cy={24} text="×24" fill={INK.sheet} color={INK.ink} />
        </g>
    );
}

export function TilesArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    if (fx === 'icons')
        return (
            <g>
                <g data-move="deal">
                    {[
                        [40, 30, 48],
                        [98, 38, 36],
                        [144, 46, 24],
                        [178, 52, 16],
                    ].map(([x, y, size]) => (
                        <g key={x}>
                            <rect
                                x={x}
                                y={y + 3}
                                width={size}
                                height={size}
                                rx={size * 0.24}
                                fill={INK.hue}
                                opacity={0.2}
                            />
                            <rect
                                x={x}
                                y={y}
                                width={size}
                                height={size}
                                rx={size * 0.24}
                                fill={INK.hue}
                            />
                            <ArtText
                                x={x + size / 2}
                                y={y + size / 2}
                                size={size * 0.45}
                                fill={INK.white}
                                weight={800}
                            >
                                {a || '✦'}
                            </ArtText>
                        </g>
                    ))}
                </g>
            </g>
        );
    if (fx === 'gif' || fx === 'frames')
        return (
            <g>
                <rect x={14} y={26} width={180} height={56} rx={6} fill={INK.night} />
                {Array.from({ length: 12 }, (_, index) => (
                    <g key={index}>
                        <rect
                            x={20 + index * 15}
                            y={30}
                            width={7}
                            height={4}
                            rx={1}
                            fill="#ffffff"
                            opacity={0.6}
                        />
                        <rect
                            x={20 + index * 15}
                            y={74}
                            width={7}
                            height={4}
                            rx={1}
                            fill="#ffffff"
                            opacity={0.6}
                        />
                    </g>
                ))}
                <g data-move="left">
                    {[0, 1, 2, 3].map((index) => (
                        <g
                            key={index}
                            opacity={fx === 'gif' ? 0.55 + index * 0.15 : 1}
                            transform={
                                fx === 'frames' && index === 2 ? 'translate(0 -14)' : undefined
                            }
                        >
                            <ArtFrame
                                uid={`${uid}-${index}`}
                                x={22 + index * 44}
                                y={38}
                                w={38}
                                h={32}
                                r={2}
                                lift={fx === 'frames' && index === 2}
                            >
                                <g transform={`translate(${-index * 4} 0)`}>
                                    <ArtPicture uid={`${uid}-${index}`} w={50} h={32} />
                                </g>
                            </ArtFrame>
                        </g>
                    ))}
                </g>
                {fx === 'gif' ? <ArtPill cx={176} cy={18} text="GIF" /> : null}
            </g>
        );
    if (fx === 'sprite')
        return (
            <g>
                <ArtSheet x={50} y={10} w={108} h={88} />
                <g data-move="deal">
                    {Array.from({ length: 12 }, (_, index) => (
                        <rect
                            key={index}
                            x={60 + (index % 4) * 23}
                            y={20 + Math.floor(index / 4) * 24}
                            width={17}
                            height={17}
                            rx={4}
                            fill={INK.hue}
                            opacity={0.35 + (index % 3) * 0.25}
                        />
                    ))}
                </g>
            </g>
        );
    const layouts: Record<string, number[][]> = {
        split: [
            [36, 10, 66, 42],
            [106, 10, 66, 42],
            [36, 56, 66, 42],
            [106, 56, 66, 42],
        ],
        contact: Array.from({ length: 9 }, (_, index) => [
            56 + (index % 3) * 33,
            12 + Math.floor(index / 3) * 29,
            29,
            25,
        ]),
        vertical: [
            [74, 6, 60, 30],
            [74, 39, 60, 30],
            [74, 72, 60, 30],
        ],
        horizontal: [
            [22, 26, 54, 56],
            [77, 26, 54, 56],
            [132, 26, 54, 56],
        ],
        join: [
            [18, 30, 50, 46],
            [76, 30, 50, 46],
        ],
    };
    const boxes = layouts[fx] ?? layouts.split;
    return (
        <g>
            {fx === 'contact' ? <ArtSheet x={48} y={4} w={112} h={100} /> : null}
            <g data-move="deal">
                {boxes.map(([x, y, w, h], index) => (
                    <ArtFrame
                        key={index}
                        uid={`${uid}-${index}`}
                        x={x}
                        y={y}
                        w={w}
                        h={h}
                        r={4}
                        lift={fx !== 'contact'}
                    >
                        {fx === 'split' ? (
                            <g
                                transform={`translate(${index % 2 ? -66 : 0} ${index > 1 ? -42 : 0})`}
                            >
                                <ArtPicture uid={`${uid}-${index}`} w={132} h={84} />
                            </g>
                        ) : (
                            <ArtPicture
                                uid={`${uid}-${index}`}
                                w={w}
                                h={h}
                                person={index % 2 === 1}
                            />
                        )}
                    </ArtFrame>
                ))}
            </g>
            {fx === 'join' ? (
                <g>
                    <ArtArrow x1={132} y1={53} x2={146} y2={53} />
                    <ArtFrame uid={`${uid}-j`} x={150} y={30} w={44} h={46} r={4}>
                        <ArtPicture uid={`${uid}-j1`} w={22} h={46} />
                        <g transform="translate(22 0)">
                            <ArtPicture uid={`${uid}-j2`} w={22} h={46} person />
                        </g>
                    </ArtFrame>
                </g>
            ) : null}
        </g>
    );
}

export function WindowArt({ uid, fx }: { uid: string; fx: string }) {
    if (fx === 'phone')
        return (
            <g>
                <rect x={78} y={6} width={52} height={98} rx={12} fill={INK.night} />
                <g data-move="lift">
                    <ArtFrame uid={uid} x={82} y={10} w={44} h={90} r={9} lift={false}>
                        <g transform="translate(-30 0)">
                            <ArtPicture uid={uid} w={104} h={90} />
                        </g>
                    </ArtFrame>
                </g>
                <rect x={96} y={13} width={16} height={4} rx={2} fill={INK.night} />
            </g>
        );
    if (fx === 'laptop')
        return (
            <g>
                <rect x={44} y={14} width={120} height={76} rx={6} fill={INK.night} />
                <g data-move="grow">
                    <ArtFrame uid={uid} x={49} y={19} w={110} h={66} r={2} lift={false}>
                        <ArtPicture uid={uid} w={110} h={66} />
                    </ArtFrame>
                </g>
                <path d="M30 92 H178 l-8 8 H38 Z" fill="#9aa7b4" />
            </g>
        );
    if (fx === 'studio')
        return (
            <g>
                <defs>
                    <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#7c5cff" />
                        <stop offset="1" stopColor="#ff7aa8" />
                    </linearGradient>
                </defs>
                <rect x={26} y={8} width={156} height={92} rx={10} fill={`url(#${uid}-bg)`} />
                <g data-move="lift">
                    <rect x={44} y={24} width={120} height={66} rx={7} fill="rgb(0 0 0 / .22)" />
                    <ArtFrame uid={uid} x={44} y={20} w={120} h={66} r={7} lift={false}>
                        <rect width={120} height={10} fill="#ffffff" />
                        <circle cx={7} cy={5} r={2} fill="#ff5f57" />
                        <circle cx={14} cy={5} r={2} fill="#febc2e" />
                        <circle cx={21} cy={5} r={2} fill="#28c840" />
                        <g transform="translate(0 10)">
                            <ArtPicture uid={uid} w={120} h={56} />
                        </g>
                    </ArtFrame>
                </g>
            </g>
        );
    const bar = fx === 'windows' ? 'windows' : fx === 'mac' ? 'mac' : 'browser';
    return (
        <g>
            <ArtSheet x={24} y={10} w={160} h={90} r={9} />
            <path d="M24 30 H184" stroke={INK.edge} />
            {bar === 'windows' ? (
                <g stroke={INK.ink} strokeWidth={1.2} fill="none">
                    <path d="M150 20 h6" />
                    <rect x={161} y={17} width={6} height={6} />
                    <path d="M172 17 l6 6 M178 17 l-6 6" />
                </g>
            ) : (
                <g>
                    <circle cx={36} cy={20} r={3.2} fill="#ff5f57" />
                    <circle cx={46} cy={20} r={3.2} fill="#febc2e" />
                    <circle cx={56} cy={20} r={3.2} fill="#28c840" />
                </g>
            )}
            {bar === 'browser' || fx === 'og' ? (
                <rect x={70} y={15} width={96} height={10} rx={5} fill={INK.mute} />
            ) : null}
            {fx === 'code' ? (
                <g data-move="type">
                    {[0, 1, 2, 3, 4].map((row) => (
                        <g key={row}>
                            <rect
                                x={36 + (row % 3) * 8}
                                y={40 + row * 11}
                                width={18}
                                height={4}
                                rx={2}
                                fill={['#e5484d', '#3e63dd', '#22a06b', '#d69300', '#8e4ec6'][row]}
                            />
                            <rect
                                x={58 + (row % 3) * 8}
                                y={40 + row * 11}
                                width={[60, 40, 72, 34, 50][row]}
                                height={4}
                                rx={2}
                                fill={INK.line}
                            />
                        </g>
                    ))}
                </g>
            ) : fx === 'og' ? (
                <g>
                    <rect x={34} y={38} width={140} height={54} rx={6} fill={INK.hue} />
                    <ArtLines
                        x={44}
                        y={50}
                        w={90}
                        rows={[1, 0.7]}
                        gap={10}
                        h={6}
                        fill="rgb(255 255 255 / .9)"
                    />
                    <ArtText x={160} y={80} size={7} fill={INK.white} mono>
                        1200×630
                    </ArtText>
                </g>
            ) : (
                <ArtFrame uid={uid} x={30} y={34} w={148} h={60} r={4} lift={false}>
                    <ArtPicture uid={uid} w={148} h={60} />
                </ArtFrame>
            )}
        </g>
    );
}

const PAGE_X = [44, 89, 134];

export function PagesArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'merge':
            return (
                <g>
                    <ArtPage x={20} y={14} label="A" tone={INK.hue} move="right" />
                    <ArtPage x={20} y={58} label="B" move="right" />
                    <ArtArrow x1={56} y1={34} x2={100} y2={50} bend={-6} />
                    <ArtArrow x1={56} y1={78} x2={100} y2={58} bend={6} />
                    <ArtPage x={116} y={24} w={44} h={58} rotate={-4} tone={INK.hue} move="right" />
                    <ArtPage x={124} y={26} w={44} h={58} label="A+B" move="left" />
                </g>
            );
        case 'split':
            return (
                <g>
                    <ArtPage x={20} y={26} w={44} h={58} label="1–4" move="left" />
                    <ArtArrow x1={72} y1={46} x2={120} y2={30} bend={6} />
                    <ArtArrow x1={72} y1={62} x2={120} y2={78} bend={-6} />
                    <ArtPage x={130} y={8} label="1–2" tone={INK.hue} move="lift" />
                    <ArtPage x={130} y={58} label="3–4" tone={INK.hue} move="sink" />
                </g>
            );
        case 'nup':
            return (
                <g>
                    <ArtSheet x={66} y={8} w={76} h={94} r={5} />
                    <g data-move="deal">
                        {[0, 1, 2, 3].map((index) => (
                            <ArtPage
                                key={index}
                                x={72 + (index % 2) * 34}
                                y={14 + Math.floor(index / 2) * 44}
                                w={30}
                                h={40}
                                label={String(index + 1)}
                                lift={false}
                            />
                        ))}
                    </g>
                </g>
            );
        case 'booklet':
            return (
                <g>
                    <path
                        d="M104 24 C84 14 52 16 34 22 V94 C52 88 84 86 104 96 Z"
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    <path
                        d="M104 24 C124 14 156 16 174 22 V94 C156 88 124 86 104 96 Z"
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    <ArtLines x={46} y={36} w={44} rows={[1, 0.8, 1, 0.6]} gap={10} />
                    <ArtLines x={116} y={36} w={44} rows={[1, 0.9, 0.7, 1]} gap={10} />
                    <path d="M104 24 V96" stroke={INK.hue} strokeWidth={1.5} />
                </g>
            );
        case 'resize':
        case 'margins':
            return (
                <g>
                    <ArtSheet x={58} y={6} w={76} h={98} r={4} />
                    {fx === 'margins' ? (
                        <rect
                            x={68}
                            y={16}
                            width={56}
                            height={78}
                            fill="none"
                            stroke={INK.hue}
                            strokeDasharray="3 3"
                        />
                    ) : (
                        <rect
                            x={58}
                            y={36}
                            width={54}
                            height={68}
                            rx={4}
                            fill={INK.soft}
                            stroke={INK.hue}
                        />
                    )}
                    <ArtLines
                        x={74}
                        y={fx === 'margins' ? 26 : 46}
                        w={40}
                        rows={[1, 0.8, 1, 0.6]}
                        gap={8}
                    />
                    <ArtPill
                        cx={160}
                        cy={fx === 'margins' ? 54 : 70}
                        text={fx === 'margins' ? '+10mm' : 'A4→A5'}
                        size={7.5}
                    />
                </g>
            );
        case 'compare':
            return (
                <g>
                    {[0, 1].map((side) => (
                        <g key={side}>
                            <ArtSheet x={34 + side * 74} y={10} w={66} h={88} r={5} />
                            <ArtLines
                                x={42 + side * 74}
                                y={22}
                                w={50}
                                rows={[1, 0.8, 0.9, 0.6, 1, 0.7]}
                                gap={11}
                            />
                        </g>
                    ))}
                    <rect
                        x={113}
                        y={40}
                        width={56}
                        height={9}
                        rx={2}
                        fill={INK.green}
                        opacity={0.3}
                    />
                    <rect x={39} y={62} width={56} height={9} rx={2} fill={INK.red} opacity={0.3} />
                </g>
            );
        case 'studio':
            return (
                <g>
                    <g data-move="deal">
                        {Array.from({ length: 8 }, (_, index) => (
                            <ArtPage
                                key={index}
                                x={26 + (index % 4) * 40}
                                y={8 + Math.floor(index / 4) * 50}
                                w={32}
                                h={42}
                                label={String(index + 1)}
                                tone={index === 5 ? INK.hue : INK.line}
                            />
                        ))}
                    </g>
                </g>
            );
        case 'count':
            return (
                <g>
                    <g data-move="deal">
                        {[0, 1, 2, 3].map((index) => (
                            <ArtPage
                                key={index}
                                x={60 + index * 8}
                                y={14 + index * 4}
                                w={50}
                                h={66}
                                lift={index === 3}
                            />
                        ))}
                    </g>
                    <ArtPill cx={146} cy={84} text="12 pages" />
                </g>
            );
        case 'interleave':
            return (
                <g>
                    <g data-move="deal">
                        {['A1', 'B1', 'A2', 'B2'].map((label, index) => (
                            <ArtPage
                                key={label}
                                x={28 + index * 40}
                                y={30}
                                w={34}
                                h={46}
                                label={label}
                                tone={index % 2 ? INK.line : INK.hue}
                                rotate={index % 2 ? 4 : -4}
                            />
                        ))}
                    </g>
                </g>
            );
        default: {
            const labels =
                fx === 'reverse'
                    ? ['3', '2', '1']
                    : fx === 'oddeven'
                      ? ['1', '3', '5']
                      : fx === 'duplicate'
                        ? ['1', '2', '2']
                        : fx === 'range'
                          ? ['2', '3', '4']
                          : ['1', '2', '3'];
            return (
                <g>
                    {labels.map((label, index) => {
                        const picked =
                            (fx === 'extract' && index === 1) ||
                            (fx === 'duplicate' && index === 2);
                        const gone = fx === 'delete' && index === 1;
                        return (
                            <g key={index} data-move={picked ? 'lift' : gone ? 'fade' : undefined}>
                                <g transform={picked ? 'translate(0 -10)' : undefined}>
                                    <ArtPage
                                        x={PAGE_X[index]}
                                        y={30}
                                        label={label}
                                        opacity={gone ? 0.4 : 1}
                                        tone={
                                            picked || fx === 'range' || fx === 'oddeven'
                                                ? INK.hue
                                                : INK.line
                                        }
                                    />
                                </g>
                            </g>
                        );
                    })}
                    {fx === 'delete' ? (
                        <g>
                            <circle cx={119} cy={30} r={8} fill={INK.red} />
                            <path
                                d="M116 27 l6 6 M122 27 l-6 6"
                                stroke="#ffffff"
                                strokeWidth={1.6}
                                strokeLinecap="round"
                            />
                        </g>
                    ) : null}
                    {fx === 'reverse' ? (
                        <ArtArrow x1={60} y1={88} x2={148} y2={88} bend={-10} />
                    ) : null}
                    {fx === 'range' ? (
                        <path
                            d="M40 90 V96 H168 V90"
                            fill="none"
                            stroke={INK.red}
                            strokeWidth={1.6}
                        />
                    ) : null}
                    {a ? <ArtPill cx={104} cy={96} text={a} /> : null}
                </g>
            );
        }
    }
}

export function WaveArt({ fx }: { fx: string }) {
    const box = { x: 24, y: 30, w: 160, h: 48 };
    const sine = (freq: (u: number) => number, amp = 18, y = 54, phase = 0) =>
        `M24 ${y} ` +
        Array.from({ length: 81 }, (_, index) => {
            const u = index / 80;
            return `L${(24 + u * 160).toFixed(1)} ${(y - amp * Math.sin(phase + freq(u) * u * Math.PI * 2)).toFixed(1)}`;
        }).join(' ');
    const panel = <ArtSheet x={14} y={14} w={180} h={80} r={12} />;
    switch (fx) {
        case 'tone':
        case 'sweep':
        case 'binaural':
            return (
                <g>
                    {panel}
                    <path
                        data-move="grow"
                        d={sine((u) => (fx === 'sweep' ? 2 + u * 8 : 4))}
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2.2}
                        strokeLinecap="round"
                    />
                    {fx === 'binaural' ? (
                        <path
                            d={sine(() => 4.6, 14, 54, 1)}
                            fill="none"
                            stroke={INK.hue}
                            strokeOpacity={0.45}
                            strokeWidth={2}
                        />
                    ) : null}
                    <ArtPill
                        cx={168}
                        cy={24}
                        text={fx === 'sweep' ? '20→20k' : fx === 'binaural' ? 'L≠R' : '440 Hz'}
                        size={7}
                    />
                </g>
            );
        case 'spectrogram':
            return (
                <g>
                    <rect x={14} y={14} width={180} height={80} rx={12} fill={INK.night} />
                    <g data-move="resolve">
                        {Array.from({ length: 30 * 8 }, (_, index) => {
                            const cx = index % 30;
                            const cy = Math.floor(index / 30);
                            const level =
                                Math.round(
                                    Math.abs(Math.sin(cx * 0.7 + cy * 1.3) * Math.cos(cx * 0.21)) *
                                        (1 - cy / 10) *
                                        1000,
                                ) / 1000;
                            return (
                                <rect
                                    key={index}
                                    x={22 + cx * 5.4}
                                    y={22 + cy * 8.2}
                                    width={5}
                                    height={7.6}
                                    fill={INK.hue}
                                    opacity={0.1 + level * 0.9}
                                />
                            );
                        })}
                    </g>
                </g>
            );
        case 'stereo':
            return (
                <g>
                    {panel}
                    <ArtWaveBars x={24} y={22} w={150} h={28} seed={1} />
                    <ArtWaveBars x={24} y={58} w={150} h={28} seed={4} fill={INK.line} />
                    <ArtText x={182} y={36} size={8}>
                        L
                    </ArtText>
                    <ArtText x={182} y={72} size={8}>
                        R
                    </ArtText>
                </g>
            );
        case 'join':
            return (
                <g>
                    <ArtSheet x={10} y={30} w={84} h={48} r={10} />
                    <ArtWaveBars x={16} y={36} w={72} h={36} count={14} seed={2} />
                    <ArtSheet x={114} y={30} w={84} h={48} r={10} />
                    <ArtWaveBars x={120} y={36} w={72} h={36} count={14} seed={6} fill={INK.line} />
                    <g data-move="pop">
                        <circle cx={104} cy={54} r={9} fill={INK.hue} />
                        <path
                            d="M100 54 h8 M104 50 v8"
                            stroke="#ffffff"
                            strokeWidth={1.8}
                            strokeLinecap="round"
                        />
                    </g>
                </g>
            );
        case 'record':
        case 'dtmf':
        case 'transcribe':
            return (
                <g>
                    <circle data-move="grow" cx={50} cy={54} r={26} fill={INK.soft} />
                    <rect
                        data-move="lift"
                        x={42}
                        y={36}
                        width={16}
                        height={26}
                        rx={8}
                        fill={INK.hue}
                    />
                    <path
                        d="M36 54 a14 14 0 0 0 28 0 M50 68 v8"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2}
                        strokeLinecap="round"
                    />
                    {fx === 'transcribe' ? (
                        <g>
                            <ArtArrow x1={82} y1={54} x2={100} y2={54} />
                            <ArtSheet x={106} y={24} w={84} h={60} />
                            <ArtLines
                                x={114}
                                y={36}
                                w={68}
                                rows={[1, 0.8, 0.95, 0.6]}
                                gap={10}
                                h={3.5}
                            />
                        </g>
                    ) : fx === 'dtmf' ? (
                        <g>
                            <g data-move="deal">
                                {Array.from({ length: 12 }, (_, index) => (
                                    <g key={index}>
                                        <rect
                                            x={104 + (index % 3) * 24}
                                            y={16 + Math.floor(index / 3) * 20}
                                            width={20}
                                            height={16}
                                            rx={5}
                                            fill={index === 4 ? INK.hue : INK.sheet}
                                            stroke={INK.edge}
                                        />
                                        <ArtText
                                            x={114 + (index % 3) * 24}
                                            y={24 + Math.floor(index / 3) * 20}
                                            size={7.5}
                                            fill={index === 4 ? INK.white : INK.ink}
                                        >
                                            {'123456789*0#'[index]}
                                        </ArtText>
                                    </g>
                                ))}
                            </g>
                        </g>
                    ) : (
                        <g>
                            <ArtWaveBars x={88} y={36} w={100} h={36} count={18} seed={3} />
                            <circle data-move="blink" cx={182} cy={22} r={5} fill={INK.red} />
                        </g>
                    )}
                </g>
            );
        default: {
            const shapes: Record<string, (u: number) => number> = {
                fade: (u) => Math.min(1, u * 4, (1 - u) * 4),
                volume: () => 1.25,
                normalize: () => 1,
                reverse: (u) => 0.3 + u,
                pitch: (u) => 0.5 + 0.5 * Math.sin(u * 9),
                noise: () => 1,
            };
            return (
                <g>
                    {panel}
                    {fx === 'trim' ? (
                        <rect
                            data-move="tighten"
                            x={70}
                            y={22}
                            width={64}
                            height={64}
                            rx={4}
                            fill={INK.soft}
                        />
                    ) : null}
                    {fx === 'normalize' ? (
                        <path d="M24 34 H184 M24 74 H184" stroke={INK.hue} strokeDasharray="3 3" />
                    ) : null}
                    <ArtWaveBars
                        {...box}
                        count={fx === 'speed' || fx === 'tempo' ? 40 : fx === 'noise' ? 46 : 28}
                        seed={fx.length}
                        shape={shapes[fx]}
                        fill={fx === 'silence' ? INK.hue : INK.hue}
                    />
                    {fx === 'silence' ? (
                        <rect x={92} y={30} width={26} height={48} fill={INK.sheet} />
                    ) : null}
                    {fx === 'trim' ? (
                        <g
                            data-move="tighten"
                            stroke={INK.hue}
                            strokeWidth={3}
                            strokeLinecap="round"
                            fill="none"
                        >
                            <path d="M70 22 v64 M134 22 v64" />
                        </g>
                    ) : null}
                    {fx === 'fade' ? (
                        <path
                            d="M24 78 L64 30 H144 L184 78"
                            fill="none"
                            stroke={INK.ink}
                            strokeWidth={1.4}
                            strokeDasharray="3 3"
                        />
                    ) : null}
                    {fx === 'speed' || fx === 'tempo' ? (
                        <ArtPill cx={170} cy={22} text="1.5×" size={7.5} />
                    ) : null}
                    {fx === 'pitch' ? <ArtPill cx={170} cy={22} text="+3 st" size={7.5} /> : null}
                    {fx === 'reverse' ? <ArtArrow x1={150} y1={22} x2={110} y2={22} /> : null}
                    {fx === 'volume' ? <ArtPill cx={170} cy={22} text="+6 dB" size={7.5} /> : null}
                    {fx === 'inspect' ? (
                        <ArtPill cx={164} cy={22} text="48 kHz" size={7.5} />
                    ) : null}
                </g>
            );
        }
    }
}

export function VideoArt({ uid, fx }: { uid: string; fx: string }) {
    if (fx === 'frames' || fx === 'thumbs')
        return (
            <g>
                <g data-move="deal">
                    {Array.from({ length: fx === 'thumbs' ? 6 : 4 }, (_, index) => {
                        const grid = fx === 'thumbs';
                        const x = grid ? 30 + (index % 3) * 50 : 16 + index * 46;
                        const y = grid
                            ? 14 + Math.floor(index / 3) * 42
                            : 32 + (index === 1 ? -12 : 0);
                        return (
                            <ArtFrame
                                key={index}
                                uid={`${uid}-${index}`}
                                x={x}
                                y={y}
                                w={grid ? 46 : 42}
                                h={grid ? 36 : 44}
                                r={4}
                                lift={grid || index === 1}
                            >
                                <g transform={`translate(${-index * 6} 0)`}>
                                    <ArtPicture
                                        uid={`${uid}-${index}`}
                                        w={80}
                                        h={44}
                                        person={index % 2 === 1}
                                    />
                                </g>
                            </ArtFrame>
                        );
                    })}
                </g>
            </g>
        );
    if (fx === 'screen' || fx === 'webcam')
        return (
            <g>
                {fx === 'screen' ? (
                    <g>
                        <rect x={40} y={10} width={128} height={78} rx={7} fill={INK.night} />
                        <ArtFrame uid={uid} x={45} y={15} w={118} h={68} r={3} lift={false}>
                            <ArtPicture uid={uid} w={118} h={68} />
                        </ArtFrame>
                        <path d="M92 88 h24 l4 12 h-32 Z" fill="#9aa7b4" />
                    </g>
                ) : (
                    <g>
                        <circle cx={104} cy={50} r={36} fill={INK.night} />
                        <circle cx={104} cy={50} r={22} fill="#2b3a55" />
                        <circle data-move="grow" cx={104} cy={50} r={11} fill="#5b7bd6" />
                        <circle cx={98} cy={44} r={4} fill="#ffffff" opacity={0.7} />
                        <rect x={88} y={92} width={32} height={8} rx={4} fill="#9aa7b4" />
                    </g>
                )}
                <g data-move="blink">
                    <ArtPill cx={164} cy={18} text="● REC" fill={INK.red} size={7.5} />
                </g>
            </g>
        );
    const marks: Record<string, string> = {
        info: '1080p',
        speed: '2×',
        compress: '−70%',
        resize: '720p',
        rotate: '↻ 90°',
        clean: 'no GPS',
        audio: '♪',
    };
    return (
        <g>
            <ArtFrame uid={uid} x={36} y={8} w={136} h={74} r={8}>
                <ArtPicture uid={uid} w={136} h={74} person={fx === 'crop'} />
                <rect width={136} height={74} fill="rgb(0 0 0 / .18)" />
                {fx === 'crop' ? (
                    <rect
                        x={34}
                        y={8}
                        width={68}
                        height={58}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                    />
                ) : (
                    <g>
                        <g data-move="grow">
                            <circle cx={68} cy={37} r={13} fill="rgb(255 255 255 / .9)" />
                            <path d="M64 30 L75 37 L64 44 Z" fill={INK.night} />
                        </g>
                    </g>
                )}
                {fx === 'mute' ? (
                    <g transform="translate(110 10)">
                        <path d="M0 6 h4 l5 -5 v16 l-5 -5 h-4 Z" fill="#ffffff" />
                        <path
                            d="M12 5 l7 7 M19 5 l-7 7"
                            stroke="#ffffff"
                            strokeWidth={1.6}
                            strokeLinecap="round"
                        />
                    </g>
                ) : null}
            </ArtFrame>
            <rect x={36} y={90} width={136} height={6} rx={3} fill={INK.mute} />
            {fx === 'trim' ? (
                <g>
                    <rect
                        x={70}
                        y={86}
                        width={60}
                        height={14}
                        rx={3}
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2.4}
                    />
                    <rect x={70} y={90} width={60} height={6} fill={INK.hue} />
                </g>
            ) : (
                <rect
                    data-move="draw-x"
                    x={36}
                    y={90}
                    width={58}
                    height={6}
                    rx={3}
                    fill={INK.hue}
                />
            )}
            {fx === 'audio' ? (
                <g>
                    <ArtWaveBars x={150} y={58} w={46} h={26} count={9} />
                </g>
            ) : null}
            {marks[fx] && fx !== 'audio' ? (
                <ArtPill cx={166} cy={14} text={marks[fx]} size={7.5} />
            ) : null}
        </g>
    );
}
