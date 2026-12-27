import type { ReactNode } from 'react';

import {
    ArtArrow,
    ArtCheck,
    ArtCross,
    ArtLines,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

const TOKENS = ['#e5484d', '#3e63dd', '#22a06b', '#d69300', '#8e4ec6', '#0797b9'];

function Doc({ a, children }: { a: string; children?: ReactNode }) {
    return (
        <g>
            <ArtSheet x={62} y={6} w={84} h={98} r={6} />
            <rect x={70} y={14} width={a.length * 5.6 + 10} height={13} rx={4} fill={INK.hue} />
            <ArtText x={75} y={20.5} size={7.5} fill={INK.white} anchor="start" weight={750}>
                {a}
            </ArtText>
            <ArtLines x={70} y={36} w={68} rows={[1, 0.9, 1, 0.7, 0.95, 0.6, 0.85]} gap={8.5} />
            {children}
        </g>
    );
}

export function DocArt({ fx, a }: { fx: string; a: string }) {
    const label = a || 'PDF';
    switch (fx) {
        case 'receipt':
            return (
                <g>
                    <ArtSheet x={68} y={8} w={72} h={94} r={5} />
                    <ArtText x={104} y={22} size={8} weight={800} fill={INK.hue}>
                        RECEIPT
                    </ArtText>
                    <ArtLines x={78} y={38} w={52} rows={[1, 0.75, 0.9, 0.6]} gap={11} h={3} />
                    <path
                        d="M68 92 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8"
                        fill="none"
                        stroke={INK.hue}
                    />
                    <ArtPill cx={104} cy={78} text="PAID" size={7.5} />
                </g>
            );
        case 'quote':
            return (
                <Doc a="QUOTE">
                    <ArtPill cx={104} cy={88} text="VALID 30d" size={7} />
                </Doc>
            );
        case 'bill':
            return (
                <Doc a="BILL">
                    <rect
                        x={70}
                        y={83}
                        width={68}
                        height={10}
                        rx={3}
                        fill={INK.amber}
                        opacity={0.3}
                    />
                    <ArtText x={104} y={90} size={7.5} mono weight={700}>
                        DUE TODAY
                    </ArtText>
                </Doc>
            );
        case 'expense':
            return (
                <Doc a="EXPENSES">
                    {[0, 1, 2].map((row) => (
                        <rect
                            key={row}
                            x={70}
                            y={46 + row * 14}
                            width={24 + row * 16}
                            height={6}
                            rx={3}
                            fill={INK.hue}
                            opacity={0.35 + row * 0.2}
                        />
                    ))}
                </Doc>
            );
        case 'packing':
            return (
                <Doc a="PACKING">
                    {[0, 1, 2].map((row) => (
                        <g key={row}>
                            <rect
                                x={72}
                                y={45 + row * 14}
                                width={9}
                                height={9}
                                rx={2}
                                fill={INK.hue}
                            />
                            <ArtLines x={88} y={48 + row * 14} w={42} rows={[1]} h={3} />
                        </g>
                    ))}
                </Doc>
            );
        case 'hours':
            return (
                <Doc a="HOURS">
                    {[0, 1, 2, 3].map((column) => (
                        <rect
                            key={column}
                            x={70 + column * 16}
                            y={46}
                            width={10}
                            height={35}
                            rx={2}
                            fill={column === 3 ? INK.hue : INK.mute}
                        />
                    ))}
                    <ArtPill cx={104} cy={90} text="40 h" size={7.5} mono />
                </Doc>
            );
        case 'purchase':
            return (
                <Doc a="PURCHASE">
                    <path
                        d="M74 48 H84 L88 70 H132 L138 54 H90"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <circle cx={94} cy={78} r={4} fill={INK.hue} />
                    <circle cx={128} cy={78} r={4} fill={INK.hue} />
                </Doc>
            );
        case 'proforma':
            return (
                <Doc a="PROFORMA">
                    <text
                        x={104}
                        y={72}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={800}
                        fill={INK.hue}
                        opacity={0.45}
                        transform="rotate(-25 104 72)"
                    >
                        PRO FORMA
                    </text>
                </Doc>
            );
        case 'credit':
            return (
                <Doc a="CREDIT">
                    <ArtPill cx={104} cy={88} text="−$1,587" size={8} mono fill={INK.red} />
                </Doc>
            );
        case 'resume':
            return (
                <g>
                    <ArtSheet x={56} y={6} w={96} h={98} r={6} />
                    <circle cx={74} cy={24} r={9} fill={INK.hue} />
                    <ArtLines x={90} y={19} w={52} rows={[0.9, 0.6]} gap={8} h={3.5} />
                    {[0, 1].map((part) => (
                        <g key={part}>
                            <rect
                                x={65}
                                y={42 + part * 30}
                                width={30}
                                height={4}
                                rx={2}
                                fill={INK.hue}
                            />
                            <ArtLines
                                x={65}
                                y={51 + part * 30}
                                w={78}
                                rows={[1, 0.85, 0.6]}
                                gap={6}
                                h={2.5}
                            />
                        </g>
                    ))}
                </g>
            );
        case 'invoice':
        case 'cheque':
            if (fx === 'cheque')
                return (
                    <g>
                        <ArtSheet x={20} y={22} w={168} h={66} r={8} fill="#f2fbf6" />
                        <ArtLines x={30} y={34} w={70} rows={[0.6]} h={3} />
                        <rect
                            x={128}
                            y={30}
                            width={50}
                            height={14}
                            rx={3}
                            fill={INK.sheet}
                            stroke={INK.edge}
                        />
                        <ArtText x={153} y={37} size={8.5} mono>
                            {a}
                        </ArtText>
                        <ArtText x={30} y={58} size={8.5} anchor="start" weight={600}>
                            One hundred twenty dollars
                        </ArtText>
                        <path
                            d="M128 76 c6 -8 10 -8 10 0 c0 6 8 -8 14 -4 c4 3 8 0 12 -2"
                            fill="none"
                            stroke="#1d2a6b"
                            strokeWidth={1.4}
                        />
                    </g>
                );
            return (
                <g>
                    <ArtSheet x={52} y={6} w={104} h={98} r={6} />
                    <ArtText x={62} y={20} size={8} anchor="start" weight={800} fill={INK.hue}>
                        {label}
                    </ArtText>
                    <rect x={130} y={13} width={16} height={14} rx={3} fill={INK.soft} />
                    <ArtLines x={62} y={34} w={50} rows={[0.6, 0.9]} gap={6} h={2.5} />
                    {[0, 1, 2].map((row) => (
                        <g key={row}>
                            <rect
                                x={62}
                                y={52 + row * 10}
                                width={84}
                                height={7}
                                rx={2}
                                fill={row % 2 ? INK.sheet : INK.mute}
                            />
                            <ArtLines x={66} y={54 + row * 10} w={84} rows={[0.4]} h={2.5} />
                            <ArtLines
                                x={130}
                                y={54 + row * 10}
                                w={40}
                                rows={[0.3]}
                                h={2.5}
                                fill={INK.ink}
                            />
                        </g>
                    ))}
                    <rect x={104} y={86} width={42} height={11} rx={3} fill={INK.hue} />
                    <ArtText x={125} y={91.5} size={7} fill={INK.white} mono weight={700}>
                        $1,587
                    </ArtText>
                </g>
            );
        case 'sign':
            return (
                <Doc a={label}>
                    <path
                        d="M76 90 c6 -14 12 -14 10 -2 c-2 9 8 -12 14 -7 c4 3 -2 9 3 7 c4 -1 8 -7 14 -5"
                        fill="none"
                        stroke="#1d2a6b"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                    />
                    <path d="M72 96 H136" stroke={INK.hue} strokeWidth={1.2} />
                </Doc>
            );
        case 'annotate':
            return (
                <Doc a={label}>
                    <rect x={68} y={42} width={56} height={8} rx={2} fill="#ffd84d" opacity={0.7} />
                    <rect x={68} y={67} width={40} height={8} rx={2} fill="#7ee0b0" opacity={0.7} />
                    <ArtSheet x={132} y={54} w={44} h={26} r={5} fill="#fff6c9" />
                    <ArtLines
                        x={138}
                        y={62}
                        w={32}
                        rows={[1, 0.6]}
                        gap={6}
                        h={2.5}
                        fill="#c9a227"
                    />
                </Doc>
            );
        case 'watermark':
            return (
                <Doc a={label}>
                    <text
                        x={104}
                        y={66}
                        fontSize={18}
                        fontWeight={850}
                        fill={INK.hue}
                        opacity={0.3}
                        textAnchor="middle"
                        transform="rotate(-32 104 66)"
                        style={{ fontFamily: 'var(--font-sans)' }}
                    >
                        DRAFT
                    </text>
                </Doc>
            );
        case 'numbers':
        case 'header':
            return (
                <Doc a="PDF">
                    {fx === 'header' ? (
                        <rect
                            x={66}
                            y={30}
                            width={76}
                            height={4}
                            rx={2}
                            fill={INK.hue}
                            opacity={0.5}
                        />
                    ) : null}
                    <rect x={66} y={92} width={76} height={9} rx={3} fill={INK.soft} />
                    <ArtText x={104} y={96.5} size={7} mono fill={INK.ink} weight={700}>
                        {fx === 'header' ? '— footer —' : a}
                    </ArtText>
                </Doc>
            );
        case 'form':
            return (
                <Doc a={label}>
                    {[0, 1, 2].map((row) => (
                        <g key={row}>
                            <rect
                                x={70}
                                y={40 + row * 18}
                                width={68}
                                height={11}
                                rx={3}
                                fill={INK.sheet}
                                stroke={INK.hue}
                                strokeWidth={1.2}
                            />
                        </g>
                    ))}
                    <ArtCheck cx={146} cy={96} r={7} />
                </Doc>
            );
        case 'redact':
        case 'faces':
            return (
                <Doc a={label}>
                    <rect x={70} y={44} width={48} height={7} rx={1.5} fill={INK.night} />
                    <rect x={70} y={70} width={60} height={7} rx={1.5} fill={INK.night} />
                    {fx === 'faces' ? <circle cx={124} cy={52} r={10} fill={INK.night} /> : null}
                </Doc>
            );
        case 'ocr':
            return (
                <Doc a={label}>
                    <rect x={62} y={52} width={84} height={2} fill={INK.hue} />
                    <rect x={62} y={36} width={84} height={16} fill={INK.hue} opacity={0.12} />
                </Doc>
            );
        case 'crop':
            return (
                <Doc a={label}>
                    <rect
                        x={70}
                        y={38}
                        width={60}
                        height={42}
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                    />
                </Doc>
            );
        case 'capture':
            return (
                <Doc a={label}>
                    <rect x={70} y={38} width={60} height={42} fill={INK.soft} stroke={INK.hue} />
                    <rect x={76} y={44} width={48} height={30} fill={INK.night} />
                    <path
                        d="M80 68 L92 56 L101 64 L111 52 L120 68"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <ArtPill cx={150} cy={88} text="shot" size={7.5} />
                </Doc>
            );
        case 'attach':
            return (
                <Doc a={label}>
                    <ArtSheet x={70} y={42} w={58} h={38} r={5} fill={INK.soft} />
                    <path
                        d="M82 61 l9 -9 a7 7 0 0 1 10 10 l-12 12 a7 7 0 0 1 -10 -10 l10 -10"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={153} cy={88} text="file" size={7.5} />
                </Doc>
            );
        case 'info':
            return (
                <Doc a={label}>
                    <circle cx={82} cy={56} r={14} fill={INK.hue} />
                    <ArtText x={82} y={57} size={16} weight={800} fill={INK.white}>
                        i
                    </ArtText>
                    <ArtLines x={106} y={46} w={30} rows={[1, 0.75, 0.9]} gap={10} h={4} />
                    <ArtPill cx={153} cy={88} text="meta" size={7.5} />
                </Doc>
            );
        case 'present':
            return (
                <Doc a={label}>
                    <ArtSheet x={70} y={40} w={68} h={42} r={5} fill={INK.hue} />
                    <path d="M98 50 L98 72 L118 61 Z" fill={INK.white} />
                    <ArtPill cx={153} cy={88} text="play" size={7.5} />
                </Doc>
            );
        case 'view':
            return (
                <Doc a={label}>
                    <path
                        d="M70 60 Q104 34 138 60 Q104 86 70 60 Z"
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={1.8}
                    />
                    <circle cx={104} cy={60} r={10} fill={INK.hue} />
                    <circle cx={104} cy={60} r={4} fill={INK.white} />
                    <ArtPill cx={153} cy={88} text="open" size={7.5} />
                </Doc>
            );
        case 'measure':
            return (
                <Doc a={label}>
                    <path
                        d="M154 6 V104 M150 6 H158 M150 104 H158"
                        stroke={INK.hue}
                        strokeWidth={1.4}
                    />
                    <ArtText x={170} y={55} size={7.5} mono>
                        297
                    </ArtText>
                </Doc>
            );
        case 'fonts':
            return (
                <Doc a="PDF">
                    <ArtSheet x={120} y={40} w={64} h={48} r={8} />
                    <ArtText x={152} y={62} size={22} weight={700} fill={INK.ink}>
                        Aa
                    </ArtText>
                </Doc>
            );
        case 'color':
            return (
                <Doc a="PDF">
                    {['#0bb4e4', '#e5317c', '#f5d90a', '#64748b'].map((color, index) => (
                        <circle
                            key={color}
                            cx={130 + index * 13}
                            cy={86}
                            r={8}
                            fill={color}
                            stroke={INK.sheet}
                            strokeWidth={2}
                        />
                    ))}
                </Doc>
            );
        case 'size':
            return (
                <Doc a="PDF">
                    <ArtSheet x={120} y={40} w={68} h={56} r={8} />
                    {[30, 18, 44, 12].map((width, index) => (
                        <rect
                            key={index}
                            x={128}
                            y={50 + index * 10}
                            width={width}
                            height={6}
                            rx={3}
                            fill={INK.hue}
                            opacity={1 - index * 0.18}
                        />
                    ))}
                </Doc>
            );
        default:
            return (
                <Doc a={label}>
                    {fx === 'words' || fx === 'label' ? (
                        <ArtPill cx={150} cy={88} text={a} />
                    ) : null}
                    {fx === 'edit' ? (
                        <rect x={110} y={60} width={2} height={12} fill={INK.hue} />
                    ) : null}
                    {fx === 'clean' ? (
                        <path
                            d="M68 40 L140 84"
                            stroke={INK.red}
                            strokeWidth={2}
                            strokeLinecap="round"
                        />
                    ) : null}
                </Doc>
            );
    }
}

function Editor({ a, children }: { a: string; children?: ReactNode }) {
    return (
        <g>
            <ArtSheet x={22} y={8} w={164} h={92} r={10} />
            <circle cx={34} cy={19} r={2.6} fill="#ff5f57" />
            <circle cx={42} cy={19} r={2.6} fill="#febc2e" />
            <circle cx={50} cy={19} r={2.6} fill="#28c840" />
            {a ? (
                <ArtPill
                    cx={186 - (a.length * 7.5 * 0.62 + 12) / 2 - 8}
                    cy={19}
                    text={a}
                    size={7.5}
                    mono
                />
            ) : null}
            <path d="M22 29 H186" stroke={INK.edge} />
            {children}
        </g>
    );
}

function CodeRows({
    indent = [0, 1, 2, 2, 1, 0],
    widths = [30, 44, 36, 52, 26, 14],
    y = 38,
}: {
    indent?: number[];
    widths?: number[];
    y?: number;
}) {
    return (
        <g data-move="type">
            {indent.map((depth, row) => (
                <g key={row}>
                    <ArtText x={36} y={y + 2 + row * 10} size={6} mono fill={INK.line} anchor="end">
                        {row + 1}
                    </ArtText>
                    <rect
                        x={42 + depth * 9}
                        y={y + row * 10}
                        width={12}
                        height={4}
                        rx={2}
                        fill={TOKENS[(row + depth) % TOKENS.length]}
                    />
                    <rect
                        x={56 + depth * 9}
                        y={y + row * 10}
                        width={widths[row % widths.length]}
                        height={4}
                        rx={2}
                        fill={INK.line}
                    />
                </g>
            ))}
        </g>
    );
}

export function CodeArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'terminal': {
            if (a === 'fetch')
                return (
                    <g>
                        <ArtSheet x={20} y={14} w={168} h={80} r={10} />
                        <ArtPill cx={54} cy={28} text="FETCH" size={7.5} mono />
                        <ArtText x={34} y={48} size={8.5} mono anchor="start" fill={INK.ink}>
                            fetch('/api')
                        </ArtText>
                        <path
                            d="M40 68 H166"
                            stroke={INK.hue}
                            strokeWidth={2}
                            strokeLinecap="round"
                        />
                        <path
                            d="M158 63 L166 68 L158 73"
                            fill="none"
                            stroke={INK.hue}
                            strokeWidth={2}
                        />
                        <ArtPill cx={72} cy={84} text="200 OK" size={7.2} mono fill={INK.green} />
                    </g>
                );
            if (a === 'axios')
                return (
                    <g>
                        <ArtSheet x={20} y={14} w={168} h={80} r={10} />
                        <ArtPill cx={52} cy={28} text="AXIOS" size={7.5} mono />
                        <ArtText x={34} y={48} size={8.5} mono anchor="start" fill={INK.ink}>
                            axios.get('/users')
                        </ArtText>
                        <ArtLines x={34} y={62} w={66} rows={[1, 0.72]} gap={9} h={3} />
                        <rect
                            x={128}
                            y={58}
                            width={42}
                            height={24}
                            rx={6}
                            fill={INK.soft}
                            stroke={INK.edge}
                        />
                        <ArtText x={149} y={72} size={8} mono weight={800} fill={INK.green}>
                            200
                        </ArtText>
                    </g>
                );
            if (a === 'http')
                return (
                    <g>
                        <ArtSheet x={20} y={14} w={168} h={80} r={10} />
                        <ArtPill cx={52} cy={28} text="HTTPie" size={7.5} mono />
                        <rect
                            x={34}
                            y={44}
                            width={52}
                            height={25}
                            rx={6}
                            fill={INK.soft}
                            stroke={INK.edge}
                        />
                        <ArtText x={60} y={59} size={8} mono weight={800} fill={INK.hue}>
                            GET
                        </ArtText>
                        <ArtArrow x1={94} y1={56} x2={126} y2={56} />
                        <rect
                            x={132}
                            y={44}
                            width={38}
                            height={25}
                            rx={6}
                            fill={INK.green}
                            opacity={0.22}
                            stroke={INK.green}
                        />
                        <ArtText x={151} y={59} size={8} mono weight={800} fill={INK.green}>
                            200
                        </ArtText>
                        <ArtText x={34} y={83} size={7.5} mono anchor="start" fill={INK.ink}>
                            http api.dev/users
                        </ArtText>
                    </g>
                );
            return (
                <g>
                    <ArtSheet x={20} y={14} w={168} h={80} r={10} />
                    <ArtPill cx={52} cy={28} text="CURL" size={7.5} mono />
                    <ArtText x={34} y={49} size={8.5} mono anchor="start" fill={INK.ink}>
                        $ curl -I api.dev
                    </ArtText>
                    <ArtLines x={34} y={63} w={108} rows={[1, 0.7]} gap={9} h={3} />
                    <rect x={152} y={60} width={18} height={18} rx={5} fill={INK.hue} />
                    <ArtText x={161} y={72} size={8} mono weight={800} fill={INK.white}>
                        →
                    </ArtText>
                </g>
            );
        }
        case 'tree':
            return (
                <Editor a={a}>
                    <g stroke={INK.line} strokeWidth={1.4} fill="none">
                        <path d="M44 42 V86 M44 56 H58 M44 86 H58 M66 64 V78 H78" />
                    </g>
                    <g data-move="deal">
                        {[
                            [40, 42, 0],
                            [62, 56, 1],
                            [82, 78, 2],
                            [62, 86, 3],
                        ].map(([x, y, index]) => (
                            <g key={index}>
                                <circle cx={x} cy={y} r={4} fill={TOKENS[index]} />
                                <rect
                                    x={x + 8}
                                    y={y - 2}
                                    width={[40, 34, 48, 30][index]}
                                    height={4}
                                    rx={2}
                                    fill={INK.line}
                                />
                            </g>
                        ))}
                    </g>
                </Editor>
            );
        case 'schema':
            return (
                <Editor a={a}>
                    <g data-move="deal">
                        <rect
                            x={38}
                            y={40}
                            width={46}
                            height={38}
                            rx={5}
                            fill={INK.soft}
                            stroke={INK.edge}
                        />
                        <rect
                            x={96}
                            y={40}
                            width={76}
                            height={14}
                            rx={4}
                            fill={INK.hue}
                            opacity={0.2}
                        />
                        <rect
                            x={96}
                            y={60}
                            width={62}
                            height={14}
                            rx={4}
                            fill={INK.hue}
                            opacity={0.2}
                        />
                        <path d="M84 59 H94 M84 68 H94" stroke={INK.hue} strokeWidth={1.5} />
                        <ArtText x={61} y={59} size={8} mono weight={750}>
                            {'{}'}
                        </ArtText>
                        <ArtPill cx={134} cy={86} text="schema" size={7.5} mono />
                    </g>
                </Editor>
            );
        case 'minify':
            return (
                <Editor a={a}>
                    <g data-move="type">
                        <rect x={36} y={40} width={136} height={4} rx={2} fill={INK.hue} />
                        <rect
                            x={36}
                            y={48}
                            width={92}
                            height={4}
                            rx={2}
                            fill={INK.hue}
                            opacity={0.6}
                        />
                    </g>
                    <ArtPill cx={150} cy={80} text="−62%" size={7.5} />
                </Editor>
            );
        case 'validate':
            return (
                <Editor a={a}>
                    <CodeRows />
                    <ArtCheck cx={164} cy={84} r={9} />
                </Editor>
            );
        case 'diff':
            return (
                <Editor a={a}>
                    <g data-move="type">
                        <rect x={30} y={44} width={148} height={9} fill={INK.red} opacity={0.16} />
                        <rect
                            x={30}
                            y={54}
                            width={148}
                            height={9}
                            fill={INK.green}
                            opacity={0.18}
                        />
                    </g>
                    <CodeRows />
                </Editor>
            );
        case 'play':
            return (
                <Editor a={a}>
                    <CodeRows indent={[0, 1, 1, 0]} widths={[30, 40, 26, 12]} />
                    <rect x={118} y={36} width={58} height={56} rx={6} fill={INK.soft} />
                    <g data-move="grow">
                        <circle cx={147} cy={64} r={12} fill={INK.hue} />
                        <path d="M143 58 L153 64 L143 70 Z" fill={INK.white} />
                    </g>
                </Editor>
            );
        case 'regex':
            return (
                <Editor a={a}>
                    <ArtPill cx={68} cy={42} text="/pattern/" size={7.5} mono />
                    <ArtLines x={38} y={58} w={132} rows={[1, 0.84]} gap={14} h={4} />
                    <rect
                        x={66}
                        y={55}
                        width={34}
                        height={10}
                        rx={3}
                        fill={INK.hue}
                        opacity={0.35}
                    />
                    <rect
                        x={116}
                        y={69}
                        width={34}
                        height={10}
                        rx={3}
                        fill={INK.green}
                        opacity={0.3}
                    />
                    <ArtPill cx={58} cy={88} text="match" size={7.2} mono fill={INK.green} />
                </Editor>
            );
        case 'query':
            return (
                <Editor a={a}>
                    <g stroke={INK.line} strokeWidth={1.5} fill="none">
                        <path d="M46 48 V82 M46 58 H64 M46 72 H64" />
                    </g>
                    <circle cx={46} cy={48} r={4} fill={INK.hue} />
                    <circle cx={64} cy={58} r={4} fill={INK.green} />
                    <circle cx={64} cy={72} r={4} fill={INK.amber} />
                    <ArtPill cx={128} cy={48} text="$.users[*]" size={7.2} mono />
                    <ArtArrow x1={82} y1={65} x2={112} y2={65} />
                    <ArtLines x={120} y={68} w={48} rows={[1, 0.7]} gap={10} h={4} />
                </Editor>
            );
        case 'decode':
            return (
                <g>
                    <ArtSheet x={10} y={30} w={86} h={48} r={8} />
                    {['#e5484d', '#8e4ec6', '#0797b9'].map((color, index) => (
                        <rect
                            key={color}
                            x={18 + index * 25}
                            y={48}
                            width={20}
                            height={10}
                            rx={3}
                            fill={color}
                        />
                    ))}
                    <ArtArrow x1={100} y1={54} x2={114} y2={54} />
                    <ArtSheet x={118} y={14} w={80} h={80} r={10} />
                    {['#e5484d', '#8e4ec6', '#0797b9'].map((color, row) => (
                        <g key={color}>
                            <rect
                                x={126}
                                y={26 + row * 22}
                                width={4}
                                height={14}
                                rx={2}
                                fill={color}
                            />
                            <ArtLines
                                x={136}
                                y={28 + row * 22}
                                w={52}
                                rows={[0.9, 0.6]}
                                gap={7}
                                h={3}
                            />
                        </g>
                    ))}
                    <ArtPill cx={53} cy={22} text={a} size={7.5} />
                </g>
            );
        case 'key':
            return (
                <g>
                    {[
                        [40, 'esc'],
                        [86, a],
                        [132, '⇧'],
                    ].map(([x, text], index) => (
                        <g key={index} data-move={index === 1 ? 'sink' : undefined}>
                            <rect
                                x={Number(x)}
                                y={34 + 4}
                                width={index === 1 ? 52 : 36}
                                height={40}
                                rx={8}
                                fill={INK.hue}
                                opacity={0.25}
                            />
                            <rect
                                x={Number(x)}
                                y={34}
                                width={index === 1 ? 52 : 36}
                                height={40}
                                rx={8}
                                fill={index === 1 ? INK.hue : INK.sheet}
                                stroke={INK.edge}
                            />
                            <ArtText
                                x={Number(x) + (index === 1 ? 26 : 18)}
                                y={54}
                                size={index === 1 ? 13 : 9}
                                fill={index === 1 ? INK.white : INK.ink}
                            >
                                {text}
                            </ArtText>
                        </g>
                    ))}
                </g>
            );
        case 'git':
            if (a === 'feat:')
                return (
                    <Editor a="commit">
                        <ArtPill cx={68} cy={42} text="feat:" size={7.5} mono fill={INK.green} />
                        <ArtText x={40} y={62} size={8} mono anchor="start" fill={INK.ink}>
                            add search filters
                        </ArtText>
                        <path
                            d="M40 78 H168"
                            stroke={INK.green}
                            strokeWidth={2}
                            strokeLinecap="round"
                        />
                        <ArtCheck cx={168} cy={78} r={8} />
                    </Editor>
                );
            return (
                <Editor a={a}>
                    <g stroke={INK.hue} strokeWidth={2} fill="none">
                        <path d="M44 42 V90 M44 58 C44 66 70 62 70 72 V90" />
                    </g>
                    {[
                        [44, 42],
                        [44, 66],
                        [70, 78],
                        [44, 90],
                    ].map(([x, y]) => (
                        <circle
                            key={`${x}-${y}`}
                            cx={x}
                            cy={y}
                            r={4.5}
                            fill={INK.sheet}
                            stroke={INK.hue}
                            strokeWidth={2}
                        />
                    ))}
                    <ArtLines x={88} y={40} w={80} rows={[0.9, 0.6, 0.8, 0.5]} gap={14} h={4} />
                </Editor>
            );
        case 'ref':
            if (a === 'RSS')
                return (
                    <Editor a="RSS">
                        <ArtPill cx={54} cy={40} text="RSS" size={7.5} mono fill={INK.amber} />
                        {[0, 1, 2].map((row) => (
                            <g key={row}>
                                <circle cx={42} cy={58 + row * 14} r={3} fill={INK.hue} />
                                <ArtLines
                                    x={52}
                                    y={56 + row * 14}
                                    w={112}
                                    rows={[1, 0.7]}
                                    gap={6}
                                    h={3}
                                />
                            </g>
                        ))}
                    </Editor>
                );
            if (a === 'UA')
                return (
                    <Editor a="browser">
                        <rect
                            x={38}
                            y={40}
                            width={132}
                            height={46}
                            rx={8}
                            fill={INK.soft}
                            stroke={INK.edge}
                        />
                        <rect
                            x={38}
                            y={40}
                            width={132}
                            height={13}
                            rx={8}
                            fill={INK.hue}
                            opacity={0.18}
                        />
                        <circle cx={48} cy={46} r={2.2} fill={INK.hue} />
                        <ArtText x={48} y={66} size={7.2} mono anchor="start" fill={INK.ink}>
                            Mozilla/5.0
                        </ArtText>
                        <ArtPill cx={136} cy={76} text="UA" size={7.5} mono />
                    </Editor>
                );
            if (a === 'Accept')
                return (
                    <Editor a="headers">
                        {['Accept', 'Cache-Control', 'Origin'].map((header, row) => (
                            <g key={header}>
                                <ArtText
                                    x={40}
                                    y={47 + row * 15}
                                    size={7.2}
                                    mono
                                    anchor="start"
                                    fill={TOKENS[row]}
                                >
                                    {header}
                                </ArtText>
                                <ArtLines x={98} y={45 + row * 15} w={64} rows={[1]} h={4} />
                            </g>
                        ))}
                    </Editor>
                );
            return (
                <Editor a="">
                    <g data-move="type">
                        {[0, 1, 2, 3, 4].map((row) => (
                            <g key={row}>
                                <rect
                                    x={30}
                                    y={34 + row * 12}
                                    width={148}
                                    height={10}
                                    rx={3}
                                    fill={row === 1 ? INK.soft : 'transparent'}
                                />
                                <ArtText
                                    x={36}
                                    y={39 + row * 12}
                                    size={7.5}
                                    mono
                                    anchor="start"
                                    fill={row === 1 ? INK.ink : INK.line}
                                >
                                    {row === 1 ? a : ['200', '301', '404', '500', '418'][row]}
                                </ArtText>
                                <rect
                                    x={86}
                                    y={37 + row * 12}
                                    width={[60, 72, 48, 66, 40][row]}
                                    height={4}
                                    rx={2}
                                    fill={INK.line}
                                />
                            </g>
                        ))}
                    </g>
                </Editor>
            );
        case 'latex':
            return (
                <Editor a="TeX">
                    <ArtText x={104} y={66} size={20} weight={500} fill={INK.ink}>
                        ∫ f(x) dx
                    </ArtText>
                </Editor>
            );
        case 'markdown':
            return (
                <Editor a="MD">
                    <ArtText x={36} y={44} size={11} weight={800} anchor="start" fill={INK.hue}>
                        # Title
                    </ArtText>
                    <ArtLines x={36} y={58} w={130} rows={[1, 0.8, 0.9]} gap={9} h={3.5} />
                </Editor>
            );
        case 'env':
            return (
                <Editor a={a}>
                    {['API_KEY', 'PORT', 'DEBUG'].map((key, row) => (
                        <g key={key}>
                            <ArtText
                                x={36}
                                y={45 + row * 15}
                                size={8}
                                mono
                                anchor="start"
                                fill={TOKENS[row]}
                            >
                                {key}
                            </ArtText>
                            <rect
                                x={86}
                                y={43 + row * 15}
                                width={[60, 24, 34][row]}
                                height={4}
                                rx={2}
                                fill={INK.line}
                            />
                        </g>
                    ))}
                </Editor>
            );
        case 'generate':
            return (
                <Editor a={a}>
                    <CodeRows indent={[0, 1, 1, 1, 0]} />
                    <path d="M160 70 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill={INK.hue} />
                </Editor>
            );
        case 'format':
            return (
                <Editor a={a}>
                    <g data-move="type">
                        <ArtText x={38} y={43} size={8} mono anchor="start" fill={INK.hue}>
                            {'{ raw }'}
                        </ArtText>
                        <ArtArrow x1={82} y1={42} x2={112} y2={42} />
                        <ArtText x={122} y={43} size={8} mono anchor="start" fill={INK.green}>
                            {'{\n  pretty\n}'}
                        </ArtText>
                        <ArtLines x={38} y={61} w={132} rows={[1, 0.78, 0.92]} gap={10} h={4} />
                    </g>
                    <ArtPill cx={104} cy={88} text={a || 'FORMAT'} size={7.2} mono />
                </Editor>
            );
        case 'flatten':
        case 'unflatten':
        case 'sort':
        case 'escape':
        case 'unescape':
            return (
                <Editor a={a}>
                    <CodeRows
                        indent={
                            fx === 'flatten' || fx === 'unescape'
                                ? [0, 1, 2, 1, 0]
                                : [0, 0, 0, 0, 0]
                        }
                        widths={fx === 'sort' ? [20, 28, 36, 44, 52] : undefined}
                    />
                    <ArtArrow x1={130} y1={64} x2={150} y2={64} />
                    <ArtPill
                        cx={166}
                        cy={64}
                        text={
                            {
                                flatten: 'a.b',
                                unflatten: '{a:{}}',
                                sort: 'A→Z',
                                escape: '\\"',
                                unescape: '"',
                            }[fx] ?? ''
                        }
                        size={7}
                        mono
                    />
                </Editor>
            );
        default:
            return (
                <Editor a={a}>
                    <CodeRows />
                </Editor>
            );
    }
}

function TextFormatArt({ fx }: { fx: string }) {
    const sheet = <ArtSheet x={40} y={8} w={128} h={92} r={10} />;
    if (fx === 'camel')
        return (
            <g>
                {sheet}
                <ArtText x={57} y={37} size={11} mono anchor="start">
                    hello
                </ArtText>
                <ArtText x={57} y={60} size={11} mono anchor="start" fill={INK.hue}>
                    World
                </ArtText>
                <path
                    d="M96 36 C122 36 122 62 148 62"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2}
                />
                <ArtArrow x1={145} y1={62} x2={156} y2={62} />
                <ArtPill cx={104} cy={84} text="camelCase" size={7.5} mono />
            </g>
        );
    if (fx === 'pascal')
        return (
            <g>
                <ArtSheet x={20} y={20} w={74} h={64} r={9} />
                <ArtText x={57} y={51} size={17} weight={700} fill={INK.hue}>
                    P
                </ArtText>
                <ArtArrow x1={98} y1={52} x2={122} y2={52} />
                <ArtSheet x={126} y={20} w={74} h={64} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={163} y={51} size={13} weight={700} fill={INK.white}>
                    Pascal
                </ArtText>
            </g>
        );
    if (fx === 'snake' || fx === 'kebab')
        return (
            <g>
                <ArtSheet x={16} y={18} w={188} h={72} r={10} />
                {[0, 1, 2].map((index) => (
                    <g key={index}>
                        <rect
                            x={32 + index * 54}
                            y={40}
                            width={42}
                            height={20}
                            rx={fx === 'snake' ? 3 : 10}
                            fill={index === 1 ? INK.hue : INK.soft}
                            stroke={index === 1 ? INK.hue : INK.edge}
                        />
                        <ArtText
                            x={53 + index * 54}
                            y={53}
                            size={8}
                            mono
                            fill={index === 1 ? INK.white : INK.ink}
                        >
                            {['one', 'two', 'three'][index]}
                        </ArtText>
                        {index < 2 ? (
                            <ArtText x={84 + index * 54} y={53} size={9} mono fill={INK.hue}>
                                {fx === 'snake' ? '_' : '-'}
                            </ArtText>
                        ) : null}
                    </g>
                ))}
                <ArtPill
                    cx={104}
                    cy={82}
                    text={fx === 'snake' ? 'snake_case' : 'kebab-case'}
                    size={7.5}
                    mono
                />
            </g>
        );
    if (fx === 'constant')
        return (
            <g>
                <ArtSheet x={16} y={15} w={188} h={80} r={10} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={110} y={51} size={16} weight={750} mono fill={INK.white}>
                    CONST
                </ArtText>
                <ArtText x={110} y={71} size={11} weight={700} mono fill={INK.white}>
                    CASE
                </ArtText>
                <ArtPill cx={110} cy={112} text="CONSTANT_CASE" size={7.5} mono />
            </g>
        );
    if (fx === 'dot')
        return (
            <g>
                <ArtSheet x={18} y={20} w={184} h={68} r={10} />
                {[0, 1, 2].map((index) => (
                    <g key={index}>
                        <circle
                            cx={47 + index * 53}
                            cy={52}
                            r={15}
                            fill={index === 1 ? INK.hue : INK.soft}
                            stroke={INK.edge}
                        />
                        <ArtText
                            x={47 + index * 53}
                            y={56}
                            size={9}
                            mono
                            fill={index === 1 ? INK.white : INK.ink}
                        >
                            {['dot', 'case', 'word'][index]}
                        </ArtText>
                        {index < 2 ? (
                            <circle cx={73 + index * 53} cy={52} r={2.5} fill={INK.hue} />
                        ) : null}
                    </g>
                ))}
                <ArtPill cx={110} cy={111} text="dot.case" size={8} mono />
            </g>
        );
    if (fx === 'path')
        return (
            <g>
                <path
                    d="M30 74 C62 74 50 30 88 30 S112 74 150 74 S166 30 198 30"
                    fill="none"
                    stroke={INK.line}
                    strokeWidth={3}
                />
                {[30, 88, 150, 198].map((x, index) => (
                    <circle
                        key={x}
                        cx={x}
                        cy={index % 2 ? 30 : 74}
                        r={8}
                        fill={index === 2 ? INK.hue : INK.soft}
                        stroke={INK.edge}
                    />
                ))}
                <ArtPill cx={110} cy={112} text="path/case" size={8} mono />
            </g>
        );
    if (fx === 'lower')
        return (
            <g>
                <ArtSheet x={18} y={18} w={80} h={68} r={9} />
                <ArtText x={58} y={58} size={19} weight={700} fill={INK.ink}>
                    ABC
                </ArtText>
                <ArtArrow x1={104} y1={52} x2={126} y2={52} />
                <ArtSheet x={132} y={18} w={74} h={68} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={169} y={58} size={18} weight={700} fill={INK.white}>
                    abc
                </ArtText>
                <ArtPill cx={104} cy={96} text="lower" size={8} />
            </g>
        );
    if (fx === 'upper')
        return (
            <g>
                <ArtSheet x={20} y={18} w={72} h={68} r={9} fill={INK.soft} stroke={INK.edge} />
                <ArtText x={56} y={58} size={17} weight={700} fill={INK.ink}>
                    abc
                </ArtText>
                <path
                    d="M108 72 V30 M108 30 l-6 8 M108 30 l6 8"
                    stroke={INK.hue}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <ArtSheet x={128} y={18} w={78} h={68} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={167} y={58} size={18} weight={700} fill={INK.white}>
                    ABC
                </ArtText>
                <ArtPill cx={104} cy={96} text="upper" size={8} />
            </g>
        );
    if (fx === 'title' || fx === 'sentence')
        return (
            <g>
                <ArtSheet x={18} y={15} w={188} h={80} r={10} />
                <ArtText x={34} y={40} size={14} weight={750} anchor="start" fill={INK.hue}>
                    {fx === 'title' ? 'Every Word' : 'First word'}
                </ArtText>
                <ArtLines x={34} y={57} w={142} rows={[1, 0.72]} gap={12} h={3.5} />
                {fx === 'sentence' ? (
                    <ArtText x={180} y={75} size={14} fill={INK.hue}>
                        .
                    </ArtText>
                ) : null}
                <ArtPill
                    cx={110}
                    cy={112}
                    text={fx === 'title' ? 'Title Case' : 'Sentence case'}
                    size={7.5}
                />
            </g>
        );
    if (fx === 'slug')
        return (
            <g>
                <ArtSheet x={16} y={20} w={188} h={64} r={10} />
                <ArtText x={32} y={48} size={10} mono anchor="start" fill={INK.mute}>
                    /guides/
                </ArtText>
                <ArtText x={83} y={48} size={10} mono anchor="start" fill={INK.hue}>
                    my-slug
                </ArtText>
                <path d="M32 66 H180" stroke={INK.line} strokeWidth={2} strokeDasharray="3 4" />
                <ArtPill cx={110} cy={108} text="URL safe" size={7.5} />
            </g>
        );
    if (fx === 'words')
        return (
            <g>
                <ArtSheet x={18} y={12} w={122} h={88} r={9} />
                <ArtLines x={30} y={28} w={98} rows={[1, 0.78, 0.92, 0.64]} gap={13} h={3.5} />
                <circle cx={170} cy={53} r={25} fill={INK.hue} />
                <ArtText x={170} y={50} size={11} weight={750} mono fill={INK.white}>
                    1,204
                </ArtText>
                <ArtText x={170} y={66} size={7} fill={INK.white}>
                    words
                </ArtText>
            </g>
        );
    if (fx === 'chars')
        return (
            <g>
                <ArtSheet x={18} y={12} w={122} h={88} r={9} />
                {Array.from({ length: 12 }, (_, index) => (
                    <rect
                        key={index}
                        x={32 + (index % 4) * 22}
                        y={28 + Math.floor(index / 4) * 20}
                        width={12}
                        height={12}
                        rx={3}
                        fill={index === 7 ? INK.hue : INK.line}
                    />
                ))}
                <ArtPill cx={170} cy={53} text="280" fill={INK.hue} />
                <ArtText x={170} y={78} size={7} fill={INK.mute}>
                    characters
                </ArtText>
            </g>
        );
    if (fx === 'tokens')
        return (
            <g>
                <ArtSheet x={18} y={12} w={122} h={88} r={9} />
                {[0, 1, 2, 3].map((row) => (
                    <g key={row}>
                        <rect
                            x={32}
                            y={28 + row * 16}
                            width={18 + row * 6}
                            height={8}
                            rx={4}
                            fill={INK.hue}
                            opacity={0.32 + row * 0.12}
                        />
                        <rect
                            x={56 + row * 8}
                            y={28 + row * 16}
                            width={22}
                            height={8}
                            rx={4}
                            fill={INK.line}
                        />
                    </g>
                ))}
                <ArtText x={170} y={48} size={16} weight={800} mono fill={INK.hue}>
                    512
                </ArtText>
                <ArtText x={170} y={66} size={7} fill={INK.mute}>
                    tokens
                </ArtText>
            </g>
        );
    if (fx === 'empty' || fx === 'trim' || fx === 'spaces')
        return (
            <g>
                <ArtSheet x={18} y={14} w={188} h={82} r={10} />
                <ArtLines
                    x={34}
                    y={30}
                    w={138}
                    rows={fx === 'empty' ? [1, 0, 0.82, 0] : [1, 0.72, 0.9, 0.6]}
                    gap={13}
                    h={3.5}
                />
                {fx === 'empty' ? <ArtCross cx={174} cy={72} r={9} /> : null}
                {fx === 'trim' ? <ArtArrow x1={174} y1={30} x2={174} y2={78} /> : null}
                {fx === 'spaces' ? (
                    <ArtText x={174} y={74} size={15} mono fill={INK.hue}>
                        ␠
                    </ArtText>
                ) : null}
            </g>
        );
    if (fx === 'url')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                <circle cx={78} cy={74} r={10} fill={INK.hue} opacity={0.18} />
                <circle cx={112} cy={74} r={10} fill={INK.hue} opacity={0.18} />
                <path d="M86 74 H104" stroke={INK.hue} strokeWidth={3} />
                <ArtPill cx={168} cy={74} text="https://" size={8} mono />
            </g>
        );
    if (fx === 'email')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                <path
                    d="M42 62 H104 V86 H42 Z M42 62 L73 79 L104 62"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2.5}
                />
                <ArtPill cx={164} cy={74} text="@mail" size={8} mono />
            </g>
        );
    if (fx === 'hashtag')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                <g stroke={INK.hue} strokeWidth={2.5} strokeLinecap="round">
                    <path d="M58 62 L54 87 M78 62 L74 87 M48 72 H84 M46 81 H82" />
                </g>
                <ArtPill cx={162} cy={74} text="#tag" size={8} mono />
            </g>
        );
    if (fx === 'mention')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                <circle cx={74} cy={74} r={13} fill={INK.hue} opacity={0.2} />
                <ArtText x={74} y={80} size={17} weight={800} fill={INK.hue}>
                    @
                </ArtText>
                <ArtPill cx={164} cy={74} text="@name" size={8} mono />
            </g>
        );
    if (fx === 'number')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                {[0, 1, 2].map((index) => (
                    <rect
                        key={index}
                        x={48 + index * 18}
                        y={66}
                        width={12}
                        height={17}
                        rx={3}
                        fill={INK.hue}
                    />
                ))}
                <ArtPill cx={164} cy={74} text="123" size={8} mono />
            </g>
        );
    if (fx === 'phone')
        return (
            <g>
                <ArtSheet x={14} y={16} w={190} h={78} r={10} />
                <ArtLines x={30} y={31} w={140} rows={[1, 0.75, 0.9]} gap={15} h={3.5} />
                <path
                    d="M52 65 C45 72 57 87 72 88 C80 88 87 84 92 78 L82 70 L74 76 C68 73 65 70 64 65 Z"
                    fill={INK.hue}
                    opacity={0.8}
                />
                <ArtPill cx={164} cy={74} text="+1 555" size={8} mono />
            </g>
        );
    if (fx === 'duplicate-word')
        return (
            <g>
                <ArtSheet x={16} y={14} w={188} h={82} r={10} />
                <ArtPill cx={70} cy={40} text="the" size={8} />
                <ArtPill cx={145} cy={40} text="the" size={8} />
                <path d="M52 66 H166" stroke={INK.red} strokeWidth={2} strokeDasharray="4 3" />
                <ArtCross cx={110} cy={78} r={8} />
            </g>
        );
    if (fx === 'repeated')
        return (
            <g>
                <ArtSheet x={16} y={14} w={188} h={82} r={10} />
                <ArtPill cx={62} cy={42} text="deploy now" size={7.5} />
                <ArtArrow x1={103} y1={42} x2={125} y2={42} />
                <ArtPill cx={164} cy={42} text="×3" size={10} fill={INK.hue} />
                <path d="M54 70 H168" stroke={INK.hue} strokeWidth={3} strokeDasharray="2 5" />
            </g>
        );
    if (fx === 'strip' || fx === 'quotes')
        return (
            <g>
                <ArtSheet x={18} y={16} w={188} h={78} r={10} />
                {fx === 'strip' ? (
                    <>
                        <ArtText x={42} y={52} size={12} mono>
                            &lt;div&gt;
                        </ArtText>
                        <ArtArrow x1={104} y1={52} x2={132} y2={52} />
                        <ArtText x={164} y={52} size={12} mono fill={INK.hue}>
                            text
                        </ArtText>
                    </>
                ) : (
                    <>
                        <ArtText x={72} y={58} size={28} fill={INK.hue}>
                            “
                        </ArtText>
                        <ArtArrow x1={102} y1={52} x2={128} y2={52} />
                        <ArtText x={164} y={58} size={28} fill={INK.ink}>
                            "
                        </ArtText>
                    </>
                )}
            </g>
        );
    if (fx === 'sentences')
        return (
            <g>
                {sheet}
                <ArtLines x={54} y={23} w={100} rows={[1, 0.82, 0.94, 0.72]} gap={12} h={3.5} />
                {[0, 1, 2].map((row) => (
                    <circle key={row} cx={64 + row * 26} cy={82} r={5} fill={INK.hue} />
                ))}
                <ArtPill cx={152} cy={82} text="18 sentences" size={7.5} />
            </g>
        );
    if (fx === 'paragraphs')
        return (
            <g>
                <ArtSheet x={28} y={12} w={152} h={92} r={10} />
                {[0, 1, 2].map((row) => (
                    <g key={row}>
                        <rect
                            x={44}
                            y={30 + row * 22}
                            width={92 - row * 10}
                            height={5}
                            rx={2.5}
                            fill={INK.line}
                        />
                        <rect
                            x={44}
                            y={40 + row * 22}
                            width={76 - row * 8}
                            height={5}
                            rx={2.5}
                            fill={INK.line}
                        />
                    </g>
                ))}
                <ArtPill cx={226} cy={58} text="6 paragraphs" size={7.5} />
            </g>
        );
    if (fx === 'linecount')
        return (
            <g>
                <ArtSheet x={24} y={12} w={154} h={100} r={10} />
                {[0, 1, 2, 3].map((row) => (
                    <g key={row}>
                        <ArtText x={42} y={34 + row * 18} size={8} mono fill={INK.hue}>
                            {row + 1}
                        </ArtText>
                        <rect
                            x={58}
                            y={29 + row * 18}
                            width={88 - row * 12}
                            height={5}
                            rx={2.5}
                            fill={INK.line}
                        />
                    </g>
                ))}
                <ArtPill cx={226} cy={58} text="42 lines" size={7.5} />
            </g>
        );
    if (fx === 'fancy')
        return (
            <g>
                <ArtSheet x={20} y={19} w={78} h={64} r={9} />
                <ArtText x={59} y={56} size={17} weight={700} fill={INK.ink}>
                    Aa
                </ArtText>
                <ArtArrow x1={102} y1={52} x2={124} y2={52} />
                <ArtSheet x={128} y={19} w={78} h={64} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={167} y={56} size={17} weight={700} fill={INK.white}>
                    𝓐𝓪
                </ArtText>
                <ArtPill cx={110} cy={108} text="styles" size={7.5} />
            </g>
        );
    if (fx === 'plain')
        return (
            <g>
                <ArtSheet x={20} y={19} w={78} h={64} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={59} y={56} size={17} weight={700} fill={INK.white}>
                    𝓐
                </ArtText>
                <ArtArrow x1={102} y1={52} x2={124} y2={52} />
                <ArtSheet x={128} y={19} w={78} h={64} r={9} />
                <ArtText x={167} y={56} size={17} weight={700} fill={INK.ink}>
                    Aa
                </ArtText>
                <ArtPill cx={110} cy={108} text="plain" size={7.5} />
            </g>
        );
    if (fx === 'leet')
        return (
            <g>
                <ArtSheet x={20} y={19} w={78} h={64} r={9} />
                <ArtText x={59} y={56} size={17} weight={700} fill={INK.ink}>
                    leet
                </ArtText>
                <ArtArrow x1={102} y1={52} x2={124} y2={52} />
                <ArtSheet x={128} y={19} w={78} h={64} r={9} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={167} y={56} size={17} weight={700} fill={INK.white}>
                    l33t
                </ArtText>
                <ArtPill cx={110} cy={108} text="1337" size={7.5} mono />
            </g>
        );
    if (fx === 'encrypt-text' || fx === 'decrypt-text')
        return (
            <g>
                <ArtSheet x={18} y={18} w={78} h={64} r={9} />
                <ArtLines x={32} y={35} w={50} rows={[1, 0.72]} gap={13} h={3.5} />
                <ArtArrow x1={102} y1={50} x2={126} y2={50} />
                <rect x={144} y={44} width={34} height={30} rx={6} fill={INK.hue} />
                <path
                    d="M152 44 V37 A9 9 0 0 1 170 37 V44"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={4}
                    strokeLinecap="round"
                />
                <circle cx={161} cy={58} r={3} fill={INK.white} />
                <ArtPill
                    cx={110}
                    cy={96}
                    text={fx === 'encrypt-text' ? 'locked' : 'opened'}
                    size={7.5}
                />
            </g>
        );
    if (fx === 'toc')
        return (
            <g>
                <ArtSheet x={26} y={12} w={158} h={96} r={10} />
                <ArtText x={42} y={34} size={9} weight={750} anchor="start" fill={INK.hue}>
                    1. Overview
                </ArtText>
                <ArtText x={56} y={54} size={8} anchor="start" fill={INK.ink}>
                    1.1 Details
                </ArtText>
                <ArtText x={70} y={74} size={8} anchor="start" fill={INK.ink}>
                    1.1.1 Notes
                </ArtText>
                <path
                    d="M48 38 V78 M48 58 H54 M62 58 V78 M62 78 H68"
                    fill="none"
                    stroke={INK.line}
                    strokeWidth={2}
                />
                <ArtPill cx={226} cy={58} text="TOC" fill={INK.hue} />
            </g>
        );
    return null;
}

export function TextArt({ fx, a }: { fx: string; a: string }) {
    const formatArt = TextFormatArt({ fx });
    if (formatArt) return formatArt;
    const sheet = <ArtSheet x={40} y={8} w={128} h={92} r={10} />;
    switch (fx) {
        case 'encrypt-text':
            return (
                <g>
                    {sheet}
                    <ArtText x={104} y={34} size={14} mono>
                        Aa
                    </ArtText>
                    <rect x={82} y={54} width={44} height={32} rx={7} fill={INK.hue} />
                    <path
                        d="M92 54 v-6 a12 12 0 0 1 24 0 v6"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={5}
                        strokeLinecap="round"
                    />
                    <circle cx={104} cy={69} r={4} fill={INK.white} />
                    <rect x={102.5} y={69} width={3} height={8} rx={1.5} fill={INK.white} />
                    <ArtPill cx={104} cy={101} text="ciphertext" size={7.5} />
                </g>
            );
        case 'decrypt-text':
            return (
                <g>
                    {sheet}
                    <ArtPill cx={104} cy={30} text="ciphertext" size={7.5} />
                    <ArtArrow x1={104} y1={43} x2={104} y2={58} />
                    <rect
                        x={82}
                        y={64}
                        width={44}
                        height={25}
                        rx={7}
                        fill={INK.soft}
                        stroke={INK.hue}
                    />
                    <ArtText x={104} y={81} size={14} mono fill={INK.hue}>
                        Aa
                    </ArtText>
                    <ArtPill
                        cx={104}
                        cy={104}
                        text="plain text"
                        size={7.5}
                        fill={INK.mute}
                        color={INK.ink}
                    />
                </g>
            );
        case 'case-switch':
            return (
                <g>
                    <ArtSheet x={18} y={25} w={72} h={58} r={9} />
                    <ArtText x={54} y={55} size={19} weight={700} fill={INK.ink}>
                        Aa
                    </ArtText>
                    <ArtArrow x1={92} y1={54} x2={116} y2={54} bend={-7} />
                    <ArtSheet x={118} y={25} w={72} h={58} r={9} fill={INK.hue} stroke={INK.hue} />
                    <ArtText x={154} y={55} size={17} weight={700} fill={INK.white}>
                        AA
                    </ArtText>
                </g>
            );
        case 'analyze':
            return (
                <g>
                    <ArtSheet x={18} y={10} w={104} h={90} r={9} />
                    <ArtLines x={28} y={28} w={84} rows={[1, 0.78, 0.92, 0.65]} gap={11} h={3.5} />
                    <ArtSheet x={132} y={20} w={60} h={70} r={9} fill={INK.soft} />
                    {[24, 42, 31, 50].map((height, index) => (
                        <rect
                            key={index}
                            x={140 + index * 11}
                            y={78 - height}
                            width={7}
                            height={height}
                            rx={2}
                            fill={INK.hue}
                            opacity={0.58 + index * 0.1}
                        />
                    ))}
                </g>
            );
        case 'sanitize':
            return (
                <g>
                    {sheet}
                    <ArtLines x={54} y={24} w={100} rows={[1, 0.82, 0.95, 0.7]} gap={13} h={3.5} />
                    <path
                        d="M68 80 L84 64 L96 76 L112 60"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtCheck cx={138} cy={78} r={8} />
                </g>
            );
        case 'numbered':
            return (
                <g>
                    {sheet}
                    {[1, 2, 3, 4].map((number, index) => (
                        <g key={number}>
                            <circle cx={59} cy={29 + index * 16} r={6} fill={INK.hue} />
                            <ArtText x={59} y={31.5 + index * 16} size={7} mono fill={INK.white}>
                                {number}
                            </ArtText>
                            <rect
                                x={72}
                                y={27 + index * 16}
                                width={62 - index * 8}
                                height={4}
                                rx={2}
                                fill={INK.line}
                            />
                        </g>
                    ))}
                </g>
            );
        case 'links':
            return (
                <g>
                    <ArtSheet x={14} y={24} w={76} h={58} r={9} />
                    <ArtText x={52} y={55} size={9} mono>
                        [text]
                    </ArtText>
                    <ArtArrow x1={91} y1={53} x2={116} y2={53} />
                    <ArtSheet x={118} y={24} w={76} h={58} r={9} fill={INK.hue} stroke={INK.hue} />
                    <ArtText x={156} y={55} size={9} mono fill={INK.white}>
                        https://
                    </ArtText>
                </g>
            );
        case 'duplicates':
            return (
                <g>
                    {sheet}
                    {[0, 1, 2].map((row) => (
                        <g key={row} opacity={row === 1 ? 0.38 : 1}>
                            <ArtPill cx={88} cy={32 + row * 23} text="same word" size={7.5} />
                            <ArtPill cx={136} cy={32 + row * 23} text="same word" size={7.5} />
                        </g>
                    ))}
                    <ArtCross cx={166} cy={78} r={8} />
                </g>
            );
        case 'counter':
            return (
                <g>
                    {sheet}
                    <ArtLines x={54} y={24} w={100} rows={[1, 0.9, 0.75]} gap={13} h={3.5} />
                    <circle cx={104} cy={78} r={18} fill={INK.hue} />
                    <ArtText x={104} y={82} size={10} mono fill={INK.white}>
                        1,204
                    </ArtText>
                </g>
            );
        case 'case':
            return (
                <g>
                    {sheet}
                    <ArtText
                        x={104}
                        y={46}
                        size={a.length > 10 ? 12 : 15}
                        weight={700}
                        fill={INK.ink}
                        mono={/[_./-]/.test(a)}
                    >
                        {a}
                    </ArtText>
                    <ArtLines x={58} y={70} w={92} rows={[1, 0.7]} gap={9} h={3.5} />
                </g>
            );
        case 'count':
            return (
                <g>
                    {sheet}
                    <ArtLines x={54} y={22} w={100} rows={[1, 0.85, 0.95, 0.6]} gap={10} h={3.5} />
                    <ArtPill cx={104} cy={80} text={a || '1,204'} size={9} />
                </g>
            );
        case 'diff':
            return (
                <g>
                    {[0, 1].map((side) => (
                        <g key={side}>
                            <ArtSheet x={24 + side * 84} y={10} w={76} h={88} r={8} />
                            <ArtLines
                                x={32 + side * 84}
                                y={24}
                                w={60}
                                rows={[1, 0.8, 0.9, 0.7, 1, 0.6]}
                                gap={11}
                                h={3}
                            />
                        </g>
                    ))}
                    <rect
                        x={28}
                        y={42}
                        width={68}
                        height={10}
                        rx={2}
                        fill={INK.red}
                        opacity={0.22}
                    />
                    <rect
                        x={112}
                        y={42}
                        width={68}
                        height={10}
                        rx={2}
                        fill={INK.green}
                        opacity={0.25}
                    />
                    {a ? <ArtPill cx={104} cy={100} text={a} size={7} /> : null}
                </g>
            );
        case 'sort':
        case 'reverse':
        case 'shuffle':
        case 'lines':
        case 'dedupe':
            return (
                <g>
                    {sheet}
                    <g data-move="deal">
                        {[0, 1, 2, 3, 4].map((row) => (
                            <g key={row} opacity={fx === 'dedupe' && row === 2 ? 0.35 : 1}>
                                <ArtText
                                    x={58}
                                    y={24 + row * 15}
                                    size={7.5}
                                    mono
                                    fill={INK.hue}
                                    anchor="end"
                                >
                                    {fx === 'reverse' ? 5 - row : row + 1}
                                </ArtText>
                                <rect
                                    x={64}
                                    y={22 + row * 15}
                                    width={
                                        fx === 'sort' ? 24 + row * 12 : [70, 46, 70, 58, 38][row]
                                    }
                                    height={4}
                                    rx={2}
                                    fill={INK.line}
                                />
                                {fx === 'dedupe' && row === 2 ? (
                                    <path
                                        d={`M62 ${24 + row * 15} H140`}
                                        stroke={INK.red}
                                        strokeWidth={1.6}
                                    />
                                ) : null}
                            </g>
                        ))}
                    </g>
                    {fx === 'shuffle' ? (
                        <ArtArrow x1={150} y1={24} x2={150} y2={82} bend={-18} />
                    ) : null}
                    {fx === 'sort' ? <ArtPill cx={150} cy={86} text="A→Z" size={7} /> : null}
                </g>
            );
        case 'extract':
        case 'flag':
        case 'phrases':
        case 'redact':
            return (
                <g>
                    {sheet}
                    <ArtLines
                        x={54}
                        y={22}
                        w={100}
                        rows={[1, 0.9, 1, 0.75, 0.9]}
                        gap={12}
                        h={3.5}
                    />
                    {fx === 'redact' ? (
                        <g>
                            <rect x={70} y={32} width={40} height={8} rx={1.5} fill={INK.night} />
                            <rect x={56} y={56} width={30} height={8} rx={1.5} fill={INK.night} />
                        </g>
                    ) : (
                        <g>
                            <rect
                                x={74}
                                y={32}
                                width={36}
                                height={9}
                                rx={3}
                                fill={INK.hue}
                                opacity={0.3}
                            />
                            <rect
                                x={56}
                                y={56}
                                width={30}
                                height={9}
                                rx={3}
                                fill={INK.hue}
                                opacity={0.3}
                            />
                            {fx === 'flag' ? (
                                <path
                                    d="M74 44 q4 3 8 0 q4 -3 8 0 q4 3 8 0 q4 -3 8 0"
                                    fill="none"
                                    stroke={INK.red}
                                    strokeWidth={1.2}
                                />
                            ) : null}
                        </g>
                    )}
                    {a && fx !== 'redact' ? <ArtPill cx={160} cy={86} text={a} size={8} /> : null}
                </g>
            );
        case 'translate':
            return (
                <g>
                    <ArtSheet x={20} y={18} w={78} h={44} r={14} />
                    <ArtText x={59} y={40} size={13} weight={700}>
                        Hello
                    </ArtText>
                    <ArtSheet x={110} y={46} w={78} h={44} r={14} fill={INK.hue} stroke={INK.hue} />
                    <ArtText x={149} y={68} size={13} weight={700} fill={INK.white}>
                        Hola
                    </ArtText>
                    <ArtArrow x1={78} y1={70} x2={104} y2={76} bend={-6} />
                </g>
            );
        case 'cluster':
        case 'similar':
            return (
                <g>
                    <g data-move="deal">
                        {[
                            [52, 40, 0],
                            [70, 30, 0],
                            [62, 58, 0],
                            [130, 34, 1],
                            [150, 50, 1],
                            [140, 70, 1],
                            [96, 80, 2],
                            [112, 92, 2],
                        ].map(([x, y, group], index) => (
                            <g key={index}>
                                <rect
                                    x={x - 14}
                                    y={y - 5}
                                    width={28}
                                    height={10}
                                    rx={5}
                                    fill={['#8e4ec6', '#0797b9', '#d69300'][group]}
                                    opacity={0.85}
                                />
                            </g>
                        ))}
                    </g>
                    {fx === 'similar' ? (
                        <path
                            d="M70 30 Q100 20 130 34 M62 58 Q100 70 96 80"
                            fill="none"
                            stroke={INK.hue}
                            strokeDasharray="3 3"
                        />
                    ) : (
                        <g fill="none" stroke={INK.line} strokeDasharray="3 3">
                            <circle cx={62} cy={44} r={28} />
                            <circle cx={140} cy={52} r={30} />
                        </g>
                    )}
                </g>
            );
        case 'emoji':
            return (
                <g>
                    {sheet}
                    <g data-move="deal">
                        {['😀', '🎉', '🚀', '❤️', '🌿', '🍕', '⭐', '🔥'].map((emoji, index) => (
                            <text
                                key={emoji}
                                x={62 + (index % 4) * 28}
                                y={36 + Math.floor(index / 4) * 34}
                                fontSize={18}
                                textAnchor="middle"
                                dominantBaseline="central"
                            >
                                {emoji}
                            </text>
                        ))}
                    </g>
                </g>
            );
        case 'glyph':
            return (
                <g>
                    {sheet}
                    <ArtText x={104} y={46} size={32} weight={500} fill={INK.ink}>
                        {a}
                    </ArtText>
                    <ArtPill
                        cx={104}
                        cy={82}
                        text={a === 'Ω' ? 'U+03A9' : 'U+00E9'}
                        size={7.5}
                        mono
                    />
                </g>
            );
        case 'whitespace':
            return (
                <g>
                    {sheet}
                    <g data-move="type">
                        {[0, 1, 2, 3].map((row) => (
                            <g key={row}>
                                {Array.from({ length: 6 + row }, (_, index) => (
                                    <circle
                                        key={index}
                                        cx={58 + index * 12}
                                        cy={26 + row * 18}
                                        r={1.6}
                                        fill={INK.hue}
                                    />
                                ))}
                                <ArtText x={150} y={26 + row * 18} size={8} fill={INK.hue}>
                                    {row % 2 ? '→' : '¶'}
                                </ArtText>
                            </g>
                        ))}
                    </g>
                </g>
            );
        case 'reading':
            return (
                <g>
                    {sheet}
                    <ArtLines x={54} y={22} w={100} rows={[1, 0.85, 0.95]} gap={10} h={3.5} />
                    <circle
                        cx={104}
                        cy={74}
                        r={16}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path
                        d="M104 64 V74 L111 78"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2}
                        strokeLinecap="round"
                    />
                </g>
            );
        case 'replace':
            return (
                <g>
                    <ArtSheet x={22} y={22} w={72} h={28} r={8} />
                    <ArtText x={58} y={36} size={9} mono>
                        color
                    </ArtText>
                    <ArtSheet x={114} y={58} w={72} h={28} r={8} fill={INK.hue} stroke={INK.hue} />
                    <ArtText x={150} y={72} size={9} mono fill={INK.white}>
                        color
                    </ArtText>
                    <ArtArrow x1={70} y1={56} x2={110} y2={70} bend={-6} />
                </g>
            );
        case 'lorem':
            return (
                <g>
                    {sheet}
                    <ArtText x={56} y={28} size={12} weight={750} anchor="start" fill={INK.hue}>
                        Lorem ipsum
                    </ArtText>
                    <ArtLines x={56} y={44} w={96} rows={[1, 0.95, 1, 0.8, 0.5]} gap={9} h={3.5} />
                </g>
            );
        case 'art':
            return (
                <g>
                    {sheet}
                    <g data-move="type">
                        {['█▀▀ █▀█', '█▄▄ █▄█'].map((row, index) => (
                            <ArtText
                                key={row}
                                x={104}
                                y={44 + index * 18}
                                size={14}
                                mono
                                fill={INK.hue}
                            >
                                {row}
                            </ArtText>
                        ))}
                    </g>
                </g>
            );
        case 'clean':
            return (
                <g>
                    {sheet}
                    <ArtLines
                        x={54}
                        y={22}
                        w={100}
                        rows={[1, 0.85, 0.95, 0.7, 0.9]}
                        gap={12}
                        h={3.5}
                    />
                    <path d="M140 66 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill={INK.hue} />
                    {a ? <ArtPill cx={70} cy={86} text={a} size={7.5} /> : null}
                </g>
            );
        default:
            return (
                <g>
                    {sheet}
                    <ArtLines
                        x={54}
                        y={22}
                        w={100}
                        rows={[1, 0.85, 0.95, 0.7, 0.9, 0.5]}
                        gap={12}
                        h={3.5}
                    />
                    {a ? <ArtPill cx={150} cy={86} text={a} size={7.5} /> : null}
                </g>
            );
    }
}

export function TableArt({ fx, a }: { fx: string; a: string }) {
    if (fx === 'studio')
        return (
            <g>
                <ArtSheet x={18} y={12} w={120} h={88} r={8} />
                <rect x={18} y={12} width={120} height={17} rx={8} fill={INK.hue} />
                {Array.from({ length: 4 }, (_, index) => (
                    <rect
                        key={index}
                        x={26 + index * 28}
                        y={19}
                        width={17}
                        height={4}
                        rx={2}
                        fill="rgb(255 255 255 / .85)"
                    />
                ))}
                {Array.from({ length: 16 }, (_, index) => {
                    const col = index % 4;
                    const row = Math.floor(index / 4);
                    return (
                        <rect
                            key={index}
                            x={27 + col * 28}
                            y={40 + row * 13}
                            width={[15, 20, 11, 18][(index + row) % 4]}
                            height={4}
                            rx={2}
                            fill={row === 1 ? INK.hue : INK.line}
                        />
                    );
                })}
                <ArtPill cx={168} cy={31} text="CSV" size={7.5} mono />
                <ArtPill cx={168} cy={57} text="12 cols" size={7.5} />
                <ArtCheck cx={168} cy={84} r={8} />
            </g>
        );
    if (fx === 'profile')
        return (
            <g>
                <ArtSheet x={18} y={12} w={92} h={88} r={8} />
                <rect x={18} y={12} width={92} height={17} rx={8} fill={INK.hue} />
                {[0, 1, 2, 3].map((row) => (
                    <g key={row}>
                        <rect
                            x={27}
                            y={40 + row * 13}
                            width={14}
                            height={4}
                            rx={2}
                            fill={INK.ink}
                            opacity={0.6}
                        />
                        <rect
                            x={47}
                            y={40 + row * 13}
                            width={[34, 24, 40, 18][row]}
                            height={4}
                            rx={2}
                            fill={INK.line}
                        />
                    </g>
                ))}
                <ArtSheet x={126} y={17} w={70} h={80} r={8} fill={INK.soft} />
                <circle cx={161} cy={50} r={20} fill={INK.hue} opacity={0.22} />
                <path d="M161 50 L161 30 A20 20 0 0 1 177 62 Z" fill={INK.hue} />
                <ArtPill cx={161} cy={82} text="profile" size={7.5} />
            </g>
        );
    if (fx === 'view')
        return (
            <g>
                <ArtSheet x={18} y={12} w={120} h={88} r={8} />
                <rect x={18} y={12} width={120} height={17} rx={8} fill={INK.hue} />
                {Array.from({ length: 4 }, (_, index) => (
                    <rect
                        key={index}
                        x={26 + index * 28}
                        y={19}
                        width={17}
                        height={4}
                        rx={2}
                        fill="rgb(255 255 255 / .85)"
                    />
                ))}
                {Array.from({ length: 12 }, (_, index) => {
                    const col = index % 4;
                    const row = Math.floor(index / 4);
                    return (
                        <rect
                            key={index}
                            x={27 + col * 28}
                            y={40 + row * 16}
                            width={[15, 20, 11, 18][(index + row) % 4]}
                            height={4}
                            rx={2}
                            fill={col === 0 ? INK.ink : INK.line}
                            opacity={col === 0 ? 0.6 : 1}
                        />
                    );
                })}
                <circle cx={164} cy={59} r={20} fill={INK.soft} stroke={INK.hue} strokeWidth={2} />
                <circle cx={160} cy={55} r={7} fill="none" stroke={INK.hue} strokeWidth={2} />
                <path d="M165 60 L177 72" stroke={INK.hue} strokeWidth={3} strokeLinecap="round" />
                <ArtPill cx={164} cy={88} text={a || 'CSV'} size={7.5} mono />
            </g>
        );
    if (fx === 'delimiter')
        return (
            <g>
                <ArtSheet x={16} y={23} w={74} h={64} r={9} />
                <ArtText x={53} y={53} size={12} mono>
                    a,b,c
                </ArtText>
                <ArtArrow x1={92} y1={55} x2={116} y2={55} />
                <ArtSheet x={118} y={15} w={78} h={80} r={9} fill={INK.hue} stroke={INK.hue} />
                {['a', 'b', 'c'].map((value, index) => (
                    <ArtText
                        key={value}
                        x={130 + index * 22}
                        y={38 + index * 18}
                        size={10}
                        mono
                        fill={INK.white}
                    >
                        {value}
                    </ArtText>
                ))}
            </g>
        );
    if (fx === 'diagram' || fx === 'flow')
        return (
            <g>
                {(fx === 'diagram'
                    ? [
                          [18, 16, 'users'],
                          [120, 16, 'orders'],
                          [70, 64, 'items'],
                      ]
                    : [
                          [74, 8, 'Start'],
                          [20, 62, 'Yes'],
                          [130, 62, 'No'],
                      ]
                ).map(([x, y, label]) => (
                    <g key={String(label)} data-move="deal">
                        <g key={String(label)}>
                            <ArtSheet
                                x={Number(x)}
                                y={Number(y)}
                                w={66}
                                h={fx === 'diagram' ? 38 : 28}
                                r={fx === 'diagram' ? 6 : 14}
                            />
                            <rect
                                x={Number(x)}
                                y={Number(y)}
                                width={66}
                                height={11}
                                rx={fx === 'diagram' ? 6 : 0}
                                fill={fx === 'diagram' ? INK.hue : 'transparent'}
                            />
                            <ArtText
                                x={Number(x) + 33}
                                y={Number(y) + (fx === 'diagram' ? 6 : 14)}
                                size={7.5}
                                fill={fx === 'diagram' ? INK.white : INK.ink}
                            >
                                {label}
                            </ArtText>
                            {fx === 'diagram' ? (
                                <ArtLines
                                    x={Number(x) + 6}
                                    y={Number(y) + 18}
                                    w={50}
                                    rows={[0.8, 0.6]}
                                    gap={8}
                                    h={3}
                                />
                            ) : null}
                        </g>
                    </g>
                ))}
                <ArtArrow x1={86} y1={34} x2={118} y2={34} />
                <ArtArrow
                    x1={fx === 'diagram' ? 150 : 96}
                    y1={fx === 'diagram' ? 56 : 38}
                    x2={fx === 'diagram' ? 124 : 56}
                    y2={fx === 'diagram' ? 70 : 60}
                />
                {fx === 'flow' ? <ArtArrow x1={112} y1={38} x2={156} y2={60} /> : null}
            </g>
        );
    const rows = 5;
    const cols = 4;
    const x0 = fx === 'chart' || fx === 'analyze' ? 16 : 34;
    const cw = 30;
    const rh = 15;
    return (
        <g>
            <ArtSheet x={x0} y={10} w={cols * cw} h={rows * rh + 12} r={8} />
            <rect x={x0} y={10} width={cols * cw} height={rh + 2} rx={8} fill={INK.hue} />
            <rect x={x0} y={rh + 4} width={cols * cw} height={8} fill={INK.hue} />
            {Array.from({ length: cols }, (_, col) => (
                <rect
                    key={col}
                    x={x0 + 6 + col * cw}
                    y={16}
                    width={cw - 14}
                    height={4}
                    rx={2}
                    fill="rgb(255 255 255 / .85)"
                />
            ))}
            <g data-move="type">
                {Array.from({ length: (rows - 1) * cols }, (_, index) => {
                    const col = index % cols;
                    const row = Math.floor(index / cols);
                    const y = 31 + row * rh;
                    const missing = fx === 'missing' && (index === 5 || index === 10);
                    const dup = fx === 'dup' && (row === 0 || row === 2);
                    return (
                        <g key={index}>
                            {dup && col === 0 ? (
                                <rect
                                    x={x0 + 2}
                                    y={y - 4}
                                    width={cols * cw - 4}
                                    height={13}
                                    rx={3}
                                    fill={INK.amber}
                                    opacity={0.3}
                                />
                            ) : null}
                            {missing ? (
                                <rect
                                    x={x0 + 4 + col * cw}
                                    y={y - 3}
                                    width={cw - 8}
                                    height={10}
                                    rx={2}
                                    fill="none"
                                    stroke={INK.red}
                                    strokeDasharray="2 2"
                                />
                            ) : (
                                <rect
                                    x={x0 + 6 + col * cw}
                                    y={y}
                                    width={[16, 12, 18, 10][(index * 3) % 4]}
                                    height={4}
                                    rx={2}
                                    fill={col === 0 ? INK.ink : INK.line}
                                    opacity={col === 0 ? 0.6 : 1}
                                />
                            )}
                            {fx === 'validate' && col === cols - 1 ? (
                                row === 2 ? (
                                    <ArtCross cx={x0 + cols * cw + 8} cy={y + 2} r={5} />
                                ) : (
                                    <ArtCheck cx={x0 + cols * cw + 8} cy={y + 2} r={5} />
                                )
                            ) : null}
                        </g>
                    );
                })}
            </g>
            {fx === 'chart' || fx === 'analyze' ? (
                <g>
                    <ArtSheet x={144} y={20} w={52} h={70} r={8} />
                    <g data-move="bars">
                        {[30, 46, 22, 54].map((height, index) => (
                            <rect
                                key={index}
                                x={151 + index * 11}
                                y={82 - height}
                                width={8}
                                height={height}
                                rx={2}
                                fill={INK.hue}
                                opacity={0.5 + index * 0.12}
                            />
                        ))}
                    </g>
                </g>
            ) : null}
            {fx === 'sort' ? <ArtPill cx={170} cy={50} text="↑ A–Z" size={7.5} /> : null}
            {fx === 'split' || fx === 'merge' ? (
                <g>
                    <rect
                        x={x0 + cw}
                        y={10}
                        width={cw}
                        height={rows * rh + 12}
                        fill={INK.hue}
                        opacity={0.12}
                    />
                    <ArtPill
                        cx={176}
                        cy={50}
                        text={fx === 'split' ? 'a|b' : 'a+b'}
                        size={7.5}
                        mono
                    />
                </g>
            ) : null}
            {fx === 'generate' ? (
                <path
                    data-move="pop"
                    d="M172 60 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z"
                    fill={INK.hue}
                />
            ) : null}
            {fx === 'clean' ? (
                <g data-move="pop">
                    <ArtCheck cx={177} cy={66} r={9} />
                    <path d="M164 84 H190" stroke={INK.red} strokeWidth={2} strokeLinecap="round" />
                </g>
            ) : null}
            {a && fx === 'grid' ? <ArtPill cx={176} cy={86} text={a} size={7.5} /> : null}
        </g>
    );
}
