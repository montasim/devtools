import type { CSSProperties, ReactNode } from 'react';

import {
    ArtArrow,
    ArtCheck,
    ArtFrame,
    ArtLines,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

export function CalcArt({ fx, a }: { fx: string; a: string }) {
    if (fx === 'percentile')
        return (
            <g>
                <ArtSheet x={24} y={14} w={172} h={84} r={12} />
                <path d="M42 78 H178" stroke={INK.line} strokeWidth={1.5} />
                {[0, 1, 2, 3, 4, 5].map((index) => (
                    <rect
                        key={index}
                        x={46 + index * 21}
                        y={66 - [14, 22, 34, 28, 18, 10][index]}
                        width={11}
                        height={[14, 22, 34, 28, 18, 10][index]}
                        rx={3}
                        fill={index === 3 ? INK.hue : INK.soft}
                        stroke={index === 3 ? INK.hue : INK.line}
                    />
                ))}
                <path d="M112 24 V82" stroke={INK.red} strokeWidth={2} strokeDasharray="3 3" />
                <ArtPill cx={112} cy={28} text={a || 'P90'} size={8} />
            </g>
        );
    if (fx === 'deviation')
        return (
            <g>
                <ArtSheet x={22} y={14} w={174} h={84} r={12} />
                <path d="M38 82 H180" stroke={INK.line} strokeWidth={1.5} />
                <path
                    d="M40 78 C58 78 62 34 100 34 S142 78 178 78"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={3}
                    strokeLinecap="round"
                />
                <path
                    d="M68 82 V42 M152 82 V42"
                    stroke={INK.red}
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                />
                <ArtPill cx={110} cy={26} text={a || 'σ'} size={8.5} />
                <ArtText x={68} y={92} size={7} mono>
                    −σ
                </ArtText>
                <ArtText x={152} y={92} size={7} mono>
                    +σ
                </ArtText>
            </g>
        );
    if (fx === 'metric') {
        if (a === 'B/E')
            return (
                <g>
                    <ArtSheet x={20} y={18} w={168} h={72} r={12} />
                    <path d="M38 74 H174" stroke={INK.line} strokeWidth={1.5} />
                    <rect
                        x={40}
                        y={42}
                        width={48}
                        height={28}
                        rx={5}
                        fill={INK.red}
                        opacity={0.7}
                    />
                    <rect
                        x={120}
                        y={30}
                        width={52}
                        height={40}
                        rx={5}
                        fill={INK.green}
                        opacity={0.75}
                    />
                    <path
                        d="M46 66 L168 36 M46 36 L168 66"
                        stroke={INK.ink}
                        strokeWidth={2.2}
                        strokeLinecap="round"
                    />
                    <circle
                        cx={108}
                        cy={52}
                        r={5}
                        fill={INK.amber}
                        stroke={INK.white}
                        strokeWidth={1.5}
                    />
                    <ArtPill cx={108} cy={24} text="B/E" size={8} />
                </g>
            );
        if (a === 'CVR')
            return (
                <g>
                    <ArtSheet x={22} y={16} w={164} h={76} r={12} />
                    <path d="M42 30 H172 L150 48 H64 Z" fill={INK.soft} stroke={INK.line} />
                    <path
                        d="M64 48 H150 L134 66 H80 Z"
                        fill={INK.hue}
                        opacity={0.7}
                        stroke={INK.hue}
                    />
                    <path
                        d="M80 66 H134 L122 82 H92 Z"
                        fill={INK.green}
                        opacity={0.8}
                        stroke={INK.green}
                    />
                    <ArtPill cx={107} cy={24} text="CVR" size={8} />
                </g>
            );
        if (a === 'CTR')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <circle
                        cx={104}
                        cy={54}
                        r={28}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <circle cx={104} cy={54} r={13} fill="none" stroke={INK.line} strokeWidth={2} />
                    <path
                        d="M62 26 L96 48 L84 52 L92 70"
                        fill="none"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <circle cx={104} cy={54} r={4} fill={INK.green} />
                    <ArtPill cx={160} cy={24} text="CTR" size={8} />
                </g>
            );
        if (a === 'CPC')
            return (
                <g>
                    <ArtSheet x={22} y={16} w={164} h={76} r={12} />
                    <circle
                        cx={62}
                        cy={55}
                        r={24}
                        fill={INK.amber}
                        stroke="#c98b12"
                        strokeWidth={1.5}
                    />
                    <ArtText x={62} y={58} size={14} weight={800} fill="#8a5a00">
                        $
                    </ArtText>
                    <path d="M98 30 V78 M98 54 H164" stroke={INK.line} strokeWidth={1.5} />
                    <path
                        d="M118 40 V68 M138 40 V68"
                        stroke={INK.hue}
                        strokeWidth={5}
                        strokeLinecap="round"
                    />
                    <circle cx={158} cy={54} r={9} fill={INK.green} />
                    <path
                        d="M154 54 L158 58 L164 50"
                        stroke={INK.white}
                        strokeWidth={2}
                        fill="none"
                    />
                    <ArtPill cx={138} cy={24} text="CPC" size={8} />
                </g>
            );
        if (a === 'CPM')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    {Array.from({ length: 12 }, (_, index) => (
                        <circle
                            key={index}
                            cx={48 + (index % 6) * 22}
                            cy={38 + Math.floor(index / 6) * 28}
                            r={6}
                            fill={index % 3 === 0 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <path d="M40 84 H168" stroke={INK.line} strokeWidth={1.5} />
                    <ArtPill cx={164} cy={24} text="CPM" size={8} />
                </g>
            );
        if (a === 'comm')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <rect
                        x={42}
                        y={32}
                        width={22}
                        height={44}
                        rx={4}
                        fill={INK.soft}
                        stroke={INK.line}
                    />
                    <rect
                        x={74}
                        y={44}
                        width={22}
                        height={32}
                        rx={4}
                        fill={INK.hue}
                        opacity={0.7}
                    />
                    <rect
                        x={106}
                        y={54}
                        width={22}
                        height={22}
                        rx={4}
                        fill={INK.green}
                        opacity={0.8}
                    />
                    <path d="M44 82 H170" stroke={INK.line} strokeWidth={1.5} />
                    <ArtArrow x1={134} y1={42} x2={168} y2={42} />
                    <ArtPill cx={150} cy={28} text="COMM" size={7.2} />
                </g>
            );
        if (a === 'margin' || a === 'markup' || a === 'revenue')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <circle cx={72} cy={54} r={25} fill="none" stroke={INK.mute} strokeWidth={12} />
                    <path
                        d="M72 29 A25 25 0 0 1 94 66"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={12}
                        strokeLinecap="round"
                    />
                    <path
                        d="M116 72 L128 54 L140 62 L154 38 L170 44"
                        fill="none"
                        stroke={INK.green}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <ArtPill cx={148} cy={24} text={a.toUpperCase()} size={7.2} />
                </g>
            );
        return (
            <g>
                <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                <ArtPill cx={54} cy={36} text={a || 'ROI'} size={8} />
                <ArtText x={54} y={68} size={17} weight={800} mono>
                    42.8%
                </ArtText>
                <rect x={94} y={30} width={76} height={8} rx={4} fill={INK.mute} />
                <rect x={94} y={30} width={52} height={8} rx={4} fill={INK.hue} />
                <rect x={94} y={50} width={64} height={8} rx={4} fill={INK.soft} />
                <rect x={94} y={50} width={34} height={8} rx={4} fill={INK.green} />
                <path
                    d="M96 78 L112 68 L128 73 L144 58 L164 64"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2}
                />
            </g>
        );
    }
    if (fx === 'chart') {
        if (a === '+12%')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <path
                        d="M42 74 H172 M50 66 L78 58 L102 64 L132 42 L164 28"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M150 28 H164 V42"
                        fill="none"
                        stroke={INK.green}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <ArtPill cx={64} cy={28} text="+12%" size={8} />
                </g>
            );
        if (a === 'x̄')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                        <circle
                            key={index}
                            cx={46 + index * 20}
                            cy={62 - [16, 28, 22, 38, 26, 44, 34][index]}
                            r={4}
                            fill={INK.hue}
                        />
                    ))}
                    <path
                        d="M42 80 H174 M42 54 C72 50 102 54 174 40"
                        fill="none"
                        stroke={INK.line}
                        strokeWidth={1.5}
                    />
                    <ArtPill cx={160} cy={24} text="x̄" size={9} />
                </g>
            );
        return (
            <g>
                <ArtSheet x={30} y={10} w={148} h={88} r={12} />
                <g data-move="bars">
                    {[22, 34, 28, 46, 40, 60].map((height, index) => (
                        <rect
                            key={index}
                            x={44 + index * 16}
                            y={86 - height}
                            width={10}
                            height={height}
                            rx={3}
                            fill={INK.hue}
                            opacity={0.35 + index * 0.11}
                        />
                    ))}
                </g>
                <path
                    d="M46 62 L62 54 L78 58 L94 42 L110 46 L126 28"
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <ArtPill cx={150} cy={24} text={a || '%'} size={8.5} />
            </g>
        );
    }
    if (fx === 'money') {
        if (a === 'CAGR')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <path
                        d="M42 78 L68 66 L94 70 L122 48 L164 28"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M146 28 H164 V46"
                        fill="none"
                        stroke={INK.green}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <ArtPill cx={66} cy={28} text="CAGR" size={7.2} />
                </g>
            );
        if (a === '7%')
            return (
                <g>
                    <circle
                        cx={76}
                        cy={54}
                        r={31}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path
                        d="M76 54 L76 34 M76 54 L92 62"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path
                        d="M122 32 H172 M122 50 H160 M122 68 H148"
                        stroke={INK.line}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={152} cy={84} text="7%" size={9} />
                </g>
            );
        if (a === 'CPI')
            return (
                <g>
                    <ArtSheet x={22} y={16} w={164} h={76} r={12} />
                    {[0, 1, 2, 3].map((index) => (
                        <rect
                            key={index}
                            x={44 + index * 28}
                            y={66 - [18, 28, 38, 50][index]}
                            width={16}
                            height={[18, 28, 38, 50][index]}
                            rx={4}
                            fill={index === 3 ? INK.red : INK.hue}
                            opacity={0.75}
                        />
                    ))}
                    <ArtPill cx={160} cy={24} text="CPI" size={8} />
                </g>
            );
        if (a === '72')
            return (
                <g>
                    <circle
                        cx={104}
                        cy={54}
                        r={34}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={3}
                    />
                    <path
                        d="M104 54 L104 30 M104 54 L124 66"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtText x={104} y={60} size={16} weight={800} mono>
                        72
                    </ArtText>
                    <ArtPill cx={104} cy={96} text="RULE" size={7.5} />
                </g>
            );
        if (a === 'SIP')
            return (
                <g>
                    <ArtSheet x={22} y={18} w={72} h={72} r={10} />
                    {Array.from({ length: 6 }, (_, index) => (
                        <rect
                            key={index}
                            x={34 + (index % 3) * 16}
                            y={34 + Math.floor(index / 3) * 18}
                            width={10}
                            height={10}
                            rx={2}
                            fill={index === 5 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <path
                        d="M112 78 L128 66 L142 70 L158 42 L174 34"
                        fill="none"
                        stroke={INK.green}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <ArtPill cx={146} cy={24} text="SIP" size={8} />
                </g>
            );
        if (a === 'SI')
            return (
                <g>
                    <path d="M44 84 H168" stroke={INK.line} strokeWidth={1.5} />
                    <rect
                        x={52}
                        y={54}
                        width={30}
                        height={30}
                        rx={5}
                        fill={INK.soft}
                        stroke={INK.line}
                    />
                    <rect
                        x={88}
                        y={42}
                        width={30}
                        height={42}
                        rx={5}
                        fill={INK.hue}
                        opacity={0.75}
                    />
                    <rect
                        x={124}
                        y={28}
                        width={30}
                        height={56}
                        rx={5}
                        fill={INK.green}
                        opacity={0.75}
                    />
                    <ArtPill cx={144} cy={22} text="SI" size={8} />
                </g>
            );
        if (a === 'goal')
            return (
                <g>
                    <circle
                        cx={92}
                        cy={54}
                        r={34}
                        fill={INK.soft}
                        stroke={INK.line}
                        strokeWidth={2}
                    />
                    <circle cx={92} cy={54} r={22} fill="none" stroke={INK.hue} strokeWidth={3} />
                    <circle cx={92} cy={54} r={8} fill={INK.green} />
                    <path
                        d="M132 34 H174 M132 52 H164 M132 70 H154"
                        stroke={INK.line}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={156} cy={86} text="GOAL" size={7.5} />
                </g>
            );
        if (a === 'EMI')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    {[0, 1, 2, 3, 4].map((index) => (
                        <rect
                            key={index}
                            x={40 + index * 26}
                            y={34 + index * 7}
                            width={18}
                            height={10}
                            rx={3}
                            fill={index === 4 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <path d="M40 82 H170" stroke={INK.line} strokeWidth={1.5} />
                    <ArtPill cx={158} cy={24} text="EMI" size={8} />
                </g>
            );
        if (a === 'home')
            return (
                <g>
                    <path
                        d="M42 52 L104 22 L166 52 V88 H42 Z"
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path
                        d="M74 88 V62 H102 V88 M126 88 V62 H146 V88"
                        fill="none"
                        stroke={INK.line}
                        strokeWidth={2}
                    />
                    <ArtPill cx={104} cy={96} text="HOME" size={7.5} />
                </g>
            );
        if (a === '−20%')
            return (
                <g>
                    <ArtSheet x={22} y={18} w={164} h={72} r={12} />
                    <path
                        d="M44 38 H112 M44 54 H98 M44 70 H82"
                        stroke={INK.line}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path
                        d="M124 32 L172 78 M172 32 L124 78"
                        stroke={INK.red}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={148} cy={54} text="−20%" size={8} />
                </g>
            );
        if (a === 'tip')
            return (
                <g>
                    <path d="M50 18 H158 L168 28 V94 H50 Z" fill={INK.sheet} stroke={INK.edge} />
                    <path d="M158 18 V30 H170" fill="none" stroke={INK.edge} />
                    <path
                        d="M68 44 H148 M68 58 H136 M68 72 H122"
                        stroke={INK.line}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path d="M70 84 H112" stroke={INK.hue} strokeWidth={5} strokeLinecap="round" />
                    <ArtPill cx={144} cy={84} text="TIP" size={8} />
                </g>
            );
        if (a === '÷4')
            return (
                <g>
                    <circle
                        cx={104}
                        cy={54}
                        r={18}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <ArtText x={104} y={59} size={18} weight={800} mono>
                        ÷
                    </ArtText>
                    {[0, 1, 2, 3].map((index) => (
                        <g key={index}>
                            <circle
                                cx={42 + (index % 2) * 124}
                                cy={34 + Math.floor(index / 2) * 42}
                                r={16}
                                fill={INK.amber}
                                stroke="#c98b12"
                            />
                            <ArtText
                                x={42 + (index % 2) * 124}
                                y={38 + Math.floor(index / 2) * 42}
                                size={10}
                                weight={800}
                                fill="#8a5a00"
                            >
                                $
                            </ArtText>
                        </g>
                    ))}
                    <ArtPill cx={104} cy={96} text="SPLIT" size={7.5} />
                </g>
            );
        if (a === '/kg')
            return (
                <g>
                    <path
                        d="M104 26 V42 M72 42 H136"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path
                        d="M76 42 L54 76 H98 Z M132 42 L110 76 H154 Z"
                        fill={INK.soft}
                        stroke={INK.line}
                    />
                    <circle cx={76} cy={54} r={7} fill={INK.hue} />
                    <circle cx={132} cy={54} r={7} fill={INK.green} />
                    <ArtPill cx={104} cy={90} text="/kg" size={8} />
                </g>
            );
        if (a === '+VAT')
            return (
                <g>
                    <ArtSheet x={30} y={18} w={148} h={72} r={10} />
                    <path
                        d="M48 34 H156 M48 48 H130 M48 62 H150"
                        stroke={INK.line}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <rect x={48} y={74} width={34} height={8} rx={4} fill={INK.hue} />
                    <rect x={88} y={74} width={28} height={8} rx={4} fill={INK.green} />
                    <rect x={122} y={74} width={28} height={8} rx={4} fill={INK.amber} />
                    <ArtPill cx={162} cy={26} text="VAT" size={8} />
                </g>
            );
        if (a === '/hr')
            return (
                <g>
                    <circle
                        cx={66}
                        cy={54}
                        r={30}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path
                        d="M66 54 L66 36 M66 54 L80 62"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path
                        d="M116 34 H174 M116 50 H162 M116 66 H150"
                        stroke={INK.line}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={144} cy={82} text="/HR" size={8} />
                </g>
            );
        if (a === 'fuel' || a === 'kWh')
            return (
                <g>
                    <path d="M56 22 H118 V88 H56 Z" fill={INK.sheet} stroke={INK.edge} />
                    <rect
                        x={68}
                        y={34}
                        width={34}
                        height={22}
                        rx={4}
                        fill={INK.soft}
                        stroke={INK.line}
                    />
                    <path d="M74 68 H104" stroke={INK.hue} strokeWidth={5} strokeLinecap="round" />
                    <path
                        d="M126 36 H146 V72 H162"
                        fill="none"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <circle cx={162} cy={72} r={8} fill={INK.green} />
                    <ArtPill cx={138} cy={24} text={a === 'fuel' ? 'FUEL' : 'kWh'} size={7.2} />
                </g>
            );
        return (
            <g>
                <g data-move="deal">
                    {[0, 1, 2, 3].map((index) => (
                        <ellipse
                            key={index}
                            cx={62}
                            cy={86 - index * 9}
                            rx={24}
                            ry={7}
                            fill={INK.amber}
                            stroke="#c98b12"
                        />
                    ))}
                </g>
                <ellipse cx={62} cy={59} rx={24} ry={7} fill="#ffd27a" stroke="#c98b12" />
                <ArtText x={62} y={59} size={8} weight={800} fill="#8a5a00">
                    $
                </ArtText>
                <ArtSheet x={104} y={22} w={84} h={64} r={12} />
                <path
                    d="M114 72 C130 70 140 56 152 50 S172 36 178 32"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                />
                <ArtPill cx={146} cy={76} text={a || '$'} size={8} />
            </g>
        );
    }
    if (fx === 'units') {
        if (a === '°C')
            return (
                <g>
                    <circle
                        cx={80}
                        cy={54}
                        r={22}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <rect
                        x={74}
                        y={24}
                        width={12}
                        height={50}
                        rx={6}
                        fill={INK.mute}
                        stroke={INK.line}
                    />
                    <circle cx={80} cy={78} r={13} fill={INK.red} />
                    <rect x={77} y={42} width={6} height={36} rx={3} fill={INK.red} />
                    <path
                        d="M124 34 H174 M124 52 H164 M124 70 H154"
                        stroke={INK.line}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={152} cy={88} text="°C" size={9} />
                </g>
            );
        if (a === 'MB')
            return (
                <g>
                    {[0, 1, 2, 3].map((index) => (
                        <rect
                            key={index}
                            x={38 + index * 34}
                            y={34 + (index % 2) * 14}
                            width={24}
                            height={24}
                            rx={5}
                            fill={index === 3 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <path d="M48 82 H160" stroke={INK.line} strokeWidth={2} />
                    <ArtArrow x1={82} y1={82} x2={126} y2={82} />
                    <ArtPill cx={170} cy={28} text="MB" size={8} />
                </g>
            );
        if (a === 'm²')
            return (
                <g>
                    <rect
                        x={42}
                        y={24}
                        width={70}
                        height={56}
                        rx={6}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path
                        d="M42 52 H112 M77 24 V80"
                        stroke={INK.line}
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                    />
                    <path
                        d="M126 42 H174 M126 60 H164"
                        stroke={INK.line}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={150} cy={82} text="m²" size={8} />
                </g>
            );
        return (
            <g>
                <ArtSheet x={24} y={24} w={160} h={30} r={6} />
                {Array.from({ length: 21 }, (_, index) => (
                    <rect
                        key={index}
                        x={32 + index * 7.2}
                        y={24}
                        width={1.4}
                        height={index % 5 === 0 ? 14 : 8}
                        fill={INK.ink}
                        opacity={0.5}
                    />
                ))}
                <ArtSheet x={44} y={66} w={56} h={30} r={8} />
                <ArtText x={72} y={81} size={11} weight={750}>
                    1.0
                </ArtText>
                <ArtArrow x1={106} y1={81} x2={118} y2={81} />
                <ArtSheet x={124} y={66} w={56} h={30} r={8} fill={INK.hue} stroke={INK.hue} />
                <ArtText x={152} y={81} size={10} weight={750} fill={INK.white}>
                    {a}
                </ArtText>
            </g>
        );
    }
    if (fx === 'health')
        return (
            <g>
                <path
                    data-move="grow"
                    d="M62 86 C30 64 26 44 40 34 C50 27 60 32 62 40 C64 32 74 27 84 34 C98 44 94 64 62 86 Z"
                    fill={INK.hue}
                />
                <path
                    d="M34 58 H50 L56 48 L64 68 L70 56 H90"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <ArtSheet x={112} y={30} w={74} h={48} r={10} />
                <ArtText x={149} y={48} size={13} weight={800}>
                    {a}
                </ArtText>
                <rect x={122} y={64} width={54} height={5} rx={2.5} fill={INK.mute} />
                <rect x={122} y={64} width={30} height={5} rx={2.5} fill={INK.hue} />
            </g>
        );
    if (fx === 'keypad') {
        if (a === 'sin')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <path
                        d="M38 58 C54 28 72 88 92 54 S128 22 174 60"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path d="M40 80 H174" stroke={INK.line} strokeWidth={1.5} />
                    <ArtPill cx={54} cy={28} text="sin" size={9} />
                </g>
            );
        if (a === '%')
            return (
                <g>
                    <circle
                        cx={104}
                        cy={54}
                        r={34}
                        fill={INK.soft}
                        stroke={INK.line}
                        strokeWidth={2}
                    />
                    <path d="M104 54 L104 20 A34 34 0 0 1 136 76 Z" fill={INK.hue} />
                    <circle cx={90} cy={42} r={5} fill={INK.ink} />
                    <circle cx={118} cy={66} r={5} fill={INK.ink} />
                    <path
                        d="M88 70 L122 36"
                        stroke={INK.ink}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={104} cy={96} text="%" size={10} />
                </g>
            );
        if (a === '3:4')
            return (
                <g>
                    <rect
                        x={38}
                        y={30}
                        width={46}
                        height={46}
                        rx={6}
                        fill={INK.hue}
                        opacity={0.7}
                    />
                    <rect
                        x={124}
                        y={30}
                        width={34}
                        height={46}
                        rx={6}
                        fill={INK.green}
                        opacity={0.7}
                    />
                    <path d="M38 84 H84 M124 84 H158" stroke={INK.line} strokeWidth={2} />
                    <ArtText x={61} y={56} size={16} weight={800} fill={INK.white} mono>
                        3
                    </ArtText>
                    <ArtText x={141} y={56} size={16} weight={800} fill={INK.white} mono>
                        4
                    </ArtText>
                    <ArtPill cx={104} cy={24} text=":" size={12} />
                </g>
            );
        if (a === '17')
            return (
                <g>
                    <ArtSheet x={22} y={16} w={164} h={76} r={12} />
                    {Array.from({ length: 17 }, (_, index) => (
                        <circle
                            key={index}
                            cx={50 + (index % 6) * 21}
                            cy={34 + Math.floor(index / 6) * 20}
                            r={4}
                            fill={index === 16 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <ArtPill cx={160} cy={84} text="PRIME" size={7} />
                </g>
            );
        if (a === 'gcd')
            return (
                <g>
                    <rect
                        x={42}
                        y={28}
                        width={54}
                        height={22}
                        rx={6}
                        fill={INK.soft}
                        stroke={INK.line}
                    />
                    <rect
                        x={112}
                        y={28}
                        width={54}
                        height={22}
                        rx={6}
                        fill={INK.hue}
                        opacity={0.7}
                    />
                    <rect
                        x={42}
                        y={60}
                        width={124}
                        height={22}
                        rx={6}
                        fill={INK.green}
                        opacity={0.7}
                    />
                    <path d="M96 39 H112 M104 50 V60" stroke={INK.ink} strokeWidth={2} />
                    <ArtPill cx={104} cy={94} text="GCD" size={8} />
                </g>
            );
        if (a === 'n!')
            return (
                <g>
                    <path d="M52 84 H156" stroke={INK.line} strokeWidth={2} />
                    {[0, 1, 2, 3].map((index) => (
                        <rect
                            key={index}
                            x={54 + index * 25}
                            y={76 - index * 14}
                            width={18}
                            height={8 + index * 14}
                            rx={4}
                            fill={INK.hue}
                            opacity={0.5 + index * 0.12}
                        />
                    ))}
                    <ArtPill cx={104} cy={24} text="n!" size={10} />
                </g>
            );
        if (a === 'x²')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <path d="M40 80 H174 M104 26 V84" stroke={INK.line} strokeWidth={1.5} />
                    <path
                        d="M54 68 C74 56 82 34 104 30 S134 56 154 68"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={160} cy={24} text="x²" size={9} />
                </g>
            );
        if (a === 'log')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <path
                        d="M42 80 H174 M48 76 C78 74 92 58 108 44 S140 28 168 26"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    <path
                        d="M58 80 V28"
                        stroke={INK.line}
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                    />
                    <ArtPill cx={158} cy={24} text="log" size={8} />
                </g>
            );
        if (a === 'mod')
            return (
                <g>
                    <ArtSheet x={24} y={20} w={160} h={68} r={12} />
                    {[0, 1, 2, 3, 4].map((index) => (
                        <rect
                            key={index}
                            x={42 + index * 26}
                            y={48}
                            width={18}
                            height={18}
                            rx={4}
                            fill={index === 2 ? INK.hue : INK.soft}
                            stroke={INK.line}
                        />
                    ))}
                    <path d="M42 34 H170" stroke={INK.line} strokeWidth={2} />
                    <ArtPill cx={104} cy={26} text="MOD" size={7.5} />
                </g>
            );
        if (a === '¾')
            return (
                <g>
                    <circle
                        cx={104}
                        cy={54}
                        r={34}
                        fill={INK.soft}
                        stroke={INK.line}
                        strokeWidth={2}
                    />
                    <path d="M104 54 L104 20 A34 34 0 0 1 134 70 Z" fill={INK.hue} />
                    <ArtText x={104} y={60} size={17} weight={800} mono>
                        ¾
                    </ArtText>
                </g>
            );
        if (a === '755')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <ArtPill cx={52} cy={28} text="CHMOD" size={7.5} mono />
                    {['u', 'g', 'o'].map((label, column) => (
                        <g key={label}>
                            <ArtText x={66 + column * 38} y={46} size={7.5} mono weight={800}>
                                {label}
                            </ArtText>
                            {[0, 1, 2].map((row) => (
                                <rect
                                    key={row}
                                    x={56 + column * 38 + row * 10}
                                    y={54}
                                    width={7}
                                    height={12}
                                    rx={2}
                                    fill={column === 0 || row > 0 ? INK.hue : INK.soft}
                                    stroke={INK.edge}
                                />
                            ))}
                        </g>
                    ))}
                    <ArtText x={104} y={84} size={10} mono weight={800} fill={INK.ink}>
                        755
                    </ArtText>
                </g>
            );
        if (a === '1.4.2')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <ArtPill cx={58} cy={28} text="SEMVER" size={7.5} mono />
                    {['1', '4', '2'].map((part, index) => (
                        <g key={part}>
                            <rect
                                x={40 + index * 42}
                                y={45}
                                width={30}
                                height={26}
                                rx={7}
                                fill={index === 2 ? INK.hue : INK.soft}
                                stroke={INK.edge}
                            />
                            <ArtText
                                x={55 + index * 42}
                                y={62}
                                size={12}
                                mono
                                weight={800}
                                fill={index === 2 ? INK.white : INK.ink}
                            >
                                {part}
                            </ArtText>
                            {index < 2 ? (
                                <ArtText x={76 + index * 42} y={62} size={12} mono weight={800}>
                                    .
                                </ArtText>
                            ) : null}
                        </g>
                    ))}
                    <ArtText x={104} y={85} size={7.5} mono fill={INK.green}>
                        patch release
                    </ArtText>
                </g>
            );
        if (a === '0x1F')
            return (
                <g>
                    <ArtSheet x={20} y={16} w={168} h={76} r={12} />
                    <ArtPill cx={60} cy={28} text="BASE 16" size={7.5} mono />
                    <rect
                        x={36}
                        y={43}
                        width={52}
                        height={24}
                        rx={6}
                        fill={INK.soft}
                        stroke={INK.edge}
                    />
                    <ArtText x={62} y={58} size={10} mono weight={800} fill={INK.hue}>
                        0x1F
                    </ArtText>
                    <ArtArrow x1={94} y1={55} x2={118} y2={55} />
                    <rect
                        x={124}
                        y={43}
                        width={42}
                        height={24}
                        rx={6}
                        fill={INK.green}
                        opacity={0.22}
                        stroke={INK.green}
                    />
                    <ArtText x={145} y={58} size={10} mono weight={800} fill={INK.green}>
                        31
                    </ArtText>
                    <ArtText x={104} y={84} size={7.5} mono fill={INK.ink}>
                        hex → decimal
                    </ArtText>
                </g>
            );
        return (
            <g>
                <rect
                    x={60}
                    y={4}
                    width={88}
                    height={100}
                    rx={14}
                    fill={INK.sheet}
                    stroke={INK.edge}
                />
                <rect
                    x={68}
                    y={12}
                    width={72}
                    height={24}
                    rx={6}
                    fill={INK.soft}
                    stroke={INK.edge}
                />
                <ArtText
                    x={134}
                    y={24}
                    size={a.length > 5 ? 9 : 12}
                    weight={750}
                    anchor="end"
                    fill={INK.ink}
                    mono
                >
                    {a || '42'}
                </ArtText>
                {Array.from({ length: 12 }, (_, index) => (
                    <rect
                        key={index}
                        x={68 + (index % 4) * 18.5}
                        y={42 + Math.floor(index / 4) * 19.5}
                        width={15}
                        height={15}
                        rx={4}
                        fill={index % 4 === 3 ? INK.hue : INK.line}
                        stroke={INK.edge}
                    />
                ))}
            </g>
        );
    }
    return (
        <g>
            <rect x={60} y={7} width={88} height={100} rx={14} fill={INK.hue} opacity={0.2} />
            <rect x={60} y={4} width={88} height={100} rx={14} fill={INK.sheet} stroke={INK.edge} />
            <rect x={68} y={12} width={72} height={24} rx={6} fill={INK.soft} stroke={INK.edge} />
            <ArtText
                x={134}
                y={24}
                size={a.length > 5 ? 9 : 12}
                weight={750}
                anchor="end"
                fill={INK.ink}
                mono
            >
                {a || '42'}
            </ArtText>
            {Array.from({ length: 12 }, (_, index) => (
                <rect
                    key={index}
                    x={68 + (index % 4) * 18.5}
                    y={42 + Math.floor(index / 4) * 19.5}
                    width={15}
                    height={15}
                    rx={4}
                    fill={index % 4 === 3 ? INK.hue : INK.line}
                    stroke={INK.edge}
                />
            ))}
        </g>
    );
}
function Face({
    cx,
    cy,
    r,
    hour = 10,
    minute = 2,
}: {
    cx: number;
    cy: number;
    r: number;
    hour?: number;
    minute?: number;
}) {
    const hand = (value: number, total: number, length: number) => {
        const angle = (value / total) * Math.PI * 2 - Math.PI / 2;
        return `M${cx} ${cy} L${(cx + Math.cos(angle) * length).toFixed(2)} ${(cy + Math.sin(angle) * length).toFixed(2)}`;
    };
    return (
        <g>
            <circle cx={cx} cy={cy + 3} r={r} fill={INK.hue} opacity={0.18} />
            <circle cx={cx} cy={cy} r={r} fill={INK.sheet} stroke={INK.edge} />
            {Array.from({ length: 12 }, (_, index) => {
                const angle = (index / 12) * Math.PI * 2;
                return (
                    <circle
                        key={index}
                        cx={(cx + Math.cos(angle) * r * 0.8).toFixed(2)}
                        cy={(cy + Math.sin(angle) * r * 0.8).toFixed(2)}
                        r={index % 3 === 0 ? 1.6 : 0.9}
                        fill={INK.ink}
                        opacity={0.6}
                    />
                );
            })}
            <path
                data-move="tick"
                style={{ transformOrigin: `${cx}px ${cy}px` }}
                d={hand(hour, 12, r * 0.45)}
                stroke={INK.ink}
                strokeWidth={2.4}
                strokeLinecap="round"
            />
            <path
                data-move="spin"
                style={{ transformOrigin: `${cx}px ${cy}px` }}
                d={hand(minute, 12, r * 0.65)}
                stroke={INK.hue}
                strokeWidth={2}
                strokeLinecap="round"
            />
            <circle cx={cx} cy={cy} r={2.4} fill={INK.hue} />
        </g>
    );
}

export function ClockArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'calendar':
        case 'cron':
            return (
                <g>
                    <ArtSheet x={46} y={10} w={116} h={90} r={10} />
                    <rect x={46} y={10} width={116} height={20} rx={10} fill={INK.hue} />
                    <rect x={46} y={20} width={116} height={10} fill={INK.hue} />
                    <g data-move="deal">
                        {Array.from({ length: 21 }, (_, index) => {
                            const on = fx === 'cron' ? index % 5 === 0 : index >= 8 && index <= 12;
                            return (
                                <rect
                                    key={index}
                                    x={54 + (index % 7) * 15}
                                    y={38 + Math.floor(index / 7) * 18}
                                    width={11}
                                    height={11}
                                    rx={3}
                                    fill={on ? INK.hue : INK.mute}
                                    opacity={on ? 0.85 : 1}
                                />
                            );
                        })}
                    </g>
                    {a ? <ArtPill cx={150} cy={96} text={a} size={8} mono={fx === 'cron'} /> : null}
                </g>
            );
        case 'world':
            return (
                <g>
                    <Face cx={58} cy={54} r={30} hour={9} minute={0} />
                    <Face cx={150} cy={54} r={30} hour={3} minute={0} />
                    <ArtText x={58} y={98} size={7.5}>
                        London
                    </ArtText>
                    <ArtText x={150} y={98} size={7.5}>
                        Tokyo
                    </ArtText>
                </g>
            );
        case 'timezone':
            return (
                <g>
                    <Face cx={58} cy={54} r={30} hour={9} minute={0} />
                    <Face cx={150} cy={54} r={30} hour={3} minute={0} />
                    <ArtArrow x1={88} y1={54} x2={120} y2={54} />
                    <ArtPill cx={58} cy={98} text="09:00" size={7.5} mono />
                    <ArtPill cx={150} cy={98} text="14:00" size={7.5} mono />
                </g>
            );
        case 'countdown':
        case 'pomodoro':
        case 'stopwatch':
            return (
                <g>
                    <circle
                        cx={104}
                        cy={56}
                        r={40}
                        fill={INK.sheet}
                        stroke={INK.mute}
                        strokeWidth={8}
                    />
                    <path
                        data-move="spin"
                        style={{ transformOrigin: '104px 56px' }}
                        d="M104 16 A40 40 0 1 1 64.5 62"
                        fill="none"
                        stroke={fx === 'pomodoro' ? INK.red : INK.hue}
                        strokeWidth={8}
                        strokeLinecap="round"
                    />
                    {fx === 'stopwatch' ? (
                        <rect x={98} y={2} width={12} height={8} rx={2} fill={INK.ink} />
                    ) : null}
                    <ArtText x={104} y={56} size={14} weight={750} mono>
                        {fx === 'pomodoro' ? '25:00' : fx === 'stopwatch' ? '0:42.3' : '04:59'}
                    </ArtText>
                </g>
            );
        case 'metronome':
            return (
                <g>
                    <path d="M80 98 L94 12 H114 L128 98 Z" fill={INK.sheet} stroke={INK.edge} />
                    <g data-move="tick" style={{ transformOrigin: '104px 86px' }}>
                        <path
                            d="M104 86 L132 26"
                            stroke={INK.hue}
                            strokeWidth={3}
                            strokeLinecap="round"
                        />
                        <rect
                            x={116}
                            y={44}
                            width={12}
                            height={8}
                            rx={2}
                            fill={INK.hue}
                            transform="rotate(-24 122 48)"
                        />
                    </g>
                    <ArtPill cx={160} cy={30} text="120 bpm" size={7.5} />
                </g>
            );
        case 'timestamp':
            return (
                <g>
                    <Face cx={56} cy={52} r={30} />
                    <ArtSheet x={96} y={38} w={98} h={30} r={8} />
                    <ArtText x={145} y={53} size={9} mono weight={700}>
                        {a}
                    </ArtText>
                </g>
            );
        default:
            return (
                <g>
                    <Face cx={74} cy={54} r={38} />
                    {a ? <ArtPill cx={150} cy={54} text={a} size={9} /> : null}
                </g>
            );
    }
}

export function SwatchArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    const card = (fill: string, extra?: ReactNode) => (
        <g>
            <ArtSheet x={40} y={12} w={128} h={84} r={14} fill={fill} />
            {extra}
        </g>
    );
    switch (fx) {
        case 'palette':
        case 'random':
            return (
                <g>
                    {['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].map(
                        (color, index) => (
                            <g key={color} data-move={index < 3 ? 'fan-l' : 'fan-r'}>
                                <g transform={`rotate(${(index - 2.5) * 6} 104 120)`}>
                                    <rect
                                        x={88}
                                        y={14}
                                        width={32}
                                        height={78}
                                        rx={8}
                                        fill={color}
                                        stroke="rgb(0 0 0 / .08)"
                                    />
                                    <rect
                                        x={88}
                                        y={74}
                                        width={32}
                                        height={18}
                                        rx={0}
                                        fill="rgb(255 255 255 / .85)"
                                    />
                                </g>
                            </g>
                        ),
                    )}
                    {fx === 'random' ? (
                        <ArtPill cx={170} cy={22} text="⚄ shuffle" size={7.5} />
                    ) : null}
                </g>
            );
        case 'gradient':
        case 'background':
        case 'mesh':
            return (
                <g>
                    <defs>
                        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0" stopColor="#7c5cff" />
                            <stop offset=".5" stopColor="#ff6bb5" />
                            <stop offset="1" stopColor="#ffb84d" />
                        </linearGradient>
                        <filter id={`${uid}-m`}>
                            <feGaussianBlur stdDeviation="12" />
                        </filter>
                        <clipPath id={`${uid}-c`}>
                            <rect x={40} y={12} width={128} height={84} rx={14} />
                        </clipPath>
                    </defs>
                    <rect
                        x={40}
                        y={15}
                        width={128}
                        height={84}
                        rx={14}
                        fill={INK.hue}
                        opacity={0.2}
                    />
                    {fx === 'mesh' ? (
                        <g clipPath={`url(#${uid}-c)`}>
                            <rect x={40} y={12} width={128} height={84} fill="#7c5cff" />
                            <g data-move="turn" filter={`url(#${uid}-m)`}>
                                <circle cx={70} cy={30} r={30} fill="#ff6bb5" />
                                <circle cx={150} cy={80} r={34} fill="#22d3ee" />
                                <circle cx={130} cy={24} r={22} fill="#ffd43b" />
                            </g>
                        </g>
                    ) : (
                        <rect
                            data-move="grow"
                            x={40}
                            y={12}
                            width={128}
                            height={84}
                            rx={14}
                            fill={`url(#${uid}-g)`}
                        />
                    )}
                    {fx === 'gradient' ? (
                        <g>
                            <path
                                d="M48 104 H160"
                                stroke={INK.line}
                                strokeWidth={3}
                                strokeLinecap="round"
                            />
                            <g data-move="deal">
                                {[48, 104, 160].map((x, index) => (
                                    <circle
                                        key={x}
                                        cx={x}
                                        cy={104}
                                        r={4}
                                        fill={['#7c5cff', '#ff6bb5', '#ffb84d'][index]}
                                        stroke="#ffffff"
                                        strokeWidth={1.5}
                                    />
                                ))}
                            </g>
                        </g>
                    ) : null}
                </g>
            );
        case 'pattern':
        case 'noise':
        case 'placeholder':
            return (
                <g>
                    <defs>
                        <pattern
                            id={`${uid}-p`}
                            width="12"
                            height="12"
                            patternUnits="userSpaceOnUse"
                        >
                            <rect width="12" height="12" fill={INK.soft} />
                            <circle cx="6" cy="6" r="2.2" fill={INK.hue} />
                        </pattern>
                        <filter id={`${uid}-n`}>
                            <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" />
                            <feColorMatrix type="saturate" values="0" />
                            <feComponentTransfer>
                                <feFuncA type="linear" slope=".55" />
                            </feComponentTransfer>
                        </filter>
                    </defs>
                    {fx === 'placeholder' ? (
                        <g>
                            <ArtSheet
                                x={40}
                                y={12}
                                w={128}
                                h={84}
                                r={8}
                                fill="#dfe5ec"
                                stroke="#c4ccd6"
                            />
                            <path
                                data-move="draw-x"
                                d="M40 12 L168 96 M168 12 L40 96"
                                stroke="#c4ccd6"
                            />
                            <rect x={74} y={44} width={60} height={20} rx={4} fill="#dfe5ec" />
                            <ArtText x={104} y={54} size={9} mono fill="#64748b">
                                600×400
                            </ArtText>
                        </g>
                    ) : (
                        <g>
                            <rect
                                data-move="grow"
                                x={40}
                                y={15}
                                width={128}
                                height={84}
                                rx={14}
                                fill={INK.hue}
                                opacity={0.2}
                            />
                            <rect
                                x={40}
                                y={12}
                                width={128}
                                height={84}
                                rx={14}
                                fill={fx === 'noise' ? INK.hue : `url(#${uid}-p)`}
                            />
                            {fx === 'noise' ? (
                                <rect
                                    x={40}
                                    y={12}
                                    width={128}
                                    height={84}
                                    rx={14}
                                    filter={`url(#${uid}-n)`}
                                />
                            ) : null}
                        </g>
                    )}
                    {a ? <ArtPill cx={160} cy={96} text={a} size={7.5} /> : null}
                </g>
            );
        case 'shadow':
            return (
                <g>
                    <rect
                        data-move="sink"
                        x={64}
                        y={34}
                        width={80}
                        height={56}
                        rx={12}
                        fill={INK.hue}
                        opacity={0.12}
                    />
                    <rect
                        x={60}
                        y={28}
                        width={88}
                        height={56}
                        rx={12}
                        fill={INK.hue}
                        opacity={0.1}
                    />
                    <rect
                        x={58}
                        y={18}
                        width={92}
                        height={60}
                        rx={12}
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    <ArtText x={104} y={48} size={8} mono fill={INK.ink}>
                        0 12px 24px
                    </ArtText>
                </g>
            );
        case 'radius':
            return (
                <g>
                    <rect
                        data-move="lift"
                        x={52}
                        y={14}
                        width={104}
                        height={80}
                        rx={26}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <path d="M52 40 V14 H78" fill="none" stroke={INK.ink} strokeDasharray="3 3" />
                    <ArtPill cx={104} cy={54} text="26px" size={9} mono />
                </g>
            );
        case 'type':
        case 'clamp':
        case 'pair':
            return (
                <g>
                    {fx === 'pair' ? (
                        <g>
                            <text
                                data-move="right"
                                x={70}
                                y={58}
                                fontSize={40}
                                fontWeight={600}
                                fill={INK.ink}
                                textAnchor="middle"
                                dominantBaseline="central"
                                style={{ fontFamily: 'Georgia, serif' }}
                            >
                                Aa
                            </text>
                            <ArtText
                                move="left"
                                x={140}
                                y={58}
                                size={40}
                                weight={700}
                                fill={INK.hue}
                            >
                                Aa
                            </ArtText>
                        </g>
                    ) : (
                        <g data-move="deal">
                            {[34, 26, 19, 14, 10].map((size, index) => (
                                <ArtText
                                    key={size}
                                    x={32 + index * 34 + size / 2}
                                    y={70 - size / 2}
                                    size={size}
                                    weight={700}
                                    fill={index === 0 ? INK.hue : INK.ink}
                                    opacity={1 - index * 0.12}
                                >
                                    {a || 'Aa'}
                                </ArtText>
                            ))}
                        </g>
                    )}
                    {fx === 'clamp' ? (
                        <g>
                            <rect x={30} y={88} width={148} height={6} rx={3} fill={INK.mute} />
                            <rect x={70} y={88} width={66} height={6} rx={3} fill={INK.hue} />
                        </g>
                    ) : null}
                </g>
            );
        case 'textshadow':
            return (
                <g>
                    <ArtText x={108} y={58} size={40} weight={850} fill={INK.hue} opacity={0.35}>
                        Aa
                    </ArtText>
                    <ArtText move="left" x={104} y={54} size={40} weight={850} fill={INK.ink}>
                        Aa
                    </ArtText>
                </g>
            );
        case 'glass':
            return (
                <g>
                    <circle cx={76} cy={40} r={26} fill="#ff6bb5" />
                    <circle data-move="right" cx={138} cy={72} r={30} fill="#4dabf7" />
                    <defs>
                        <filter id={`${uid}-b`}>
                            <feGaussianBlur stdDeviation="2" />
                        </filter>
                    </defs>
                    <rect
                        x={52}
                        y={24}
                        width={104}
                        height={64}
                        rx={14}
                        fill="rgb(255 255 255 / .45)"
                        stroke="rgb(255 255 255 / .8)"
                    />
                    <ArtLines
                        x={64}
                        y={40}
                        w={70}
                        rows={[1, 0.6]}
                        gap={10}
                        h={4}
                        fill="rgb(255 255 255 / .9)"
                    />
                </g>
            );
        case 'neu':
            return (
                <g>
                    <rect x={28} y={8} width={152} height={92} rx={16} fill={INK.soft} />
                    <rect
                        x={66}
                        y={30}
                        width={76}
                        height={50}
                        rx={14}
                        fill={INK.soft}
                        stroke="rgb(255 255 255 / .7)"
                        strokeWidth={2}
                    />
                    <rect
                        data-move="sink"
                        x={70}
                        y={34}
                        width={76}
                        height={50}
                        rx={14}
                        fill="none"
                        stroke={INK.hue}
                        strokeOpacity={0.25}
                        strokeWidth={3}
                    />
                </g>
            );
        case 'brutal':
        case 'button':
            return fx === 'brutal' ? (
                <g>
                    <rect
                        data-move="grow"
                        x={62}
                        y={32}
                        width={96}
                        height={48}
                        rx={4}
                        fill={INK.night}
                    />
                    <rect
                        data-move="slide"
                        x={54}
                        y={24}
                        width={96}
                        height={48}
                        rx={4}
                        fill="#ffd43b"
                        stroke={INK.ink}
                        strokeWidth={3}
                    />
                    <ArtText x={102} y={48} size={12} weight={900} fill={INK.ink}>
                        BOLD
                    </ArtText>
                </g>
            ) : (
                <g>
                    <rect
                        x={52}
                        y={42}
                        width={104}
                        height={32}
                        rx={10}
                        fill={INK.hue}
                        opacity={0.25}
                    />
                    <rect
                        data-move="sink"
                        x={52}
                        y={36}
                        width={104}
                        height={32}
                        rx={10}
                        fill={INK.hue}
                    />
                    <ArtText x={104} y={52} size={11} weight={750} fill={INK.white}>
                        Get started
                    </ArtText>
                    <path
                        data-move="glide"
                        d="M138 70 l10 22 l3 -9 l9 -3 Z"
                        fill={INK.night}
                        stroke="#ffffff"
                    />
                </g>
            );
        case 'blob':
            return (
                <path
                    data-move="turn"
                    d="M104 12 C134 10 166 30 160 60 C154 92 120 100 96 94 C66 88 44 70 50 44 C56 20 80 14 104 12 Z"
                    fill={INK.hue}
                />
            );
        case 'picker':
            return (
                <g>
                    <defs>
                        <linearGradient id={`${uid}-h`} x1="0" x2="1">
                            <stop offset="0" stopColor="#ffffff" />
                            <stop offset="1" stopColor="#ff3d6e" />
                        </linearGradient>
                        <linearGradient id={`${uid}-v`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#000000" stopOpacity="0" />
                            <stop offset="1" stopColor="#000000" />
                        </linearGradient>
                        <linearGradient id={`${uid}-r`} x1="0" x2="1">
                            {[
                                '#ff0000',
                                '#ffff00',
                                '#00ff00',
                                '#00ffff',
                                '#0000ff',
                                '#ff00ff',
                                '#ff0000',
                            ].map((color, index) => (
                                <stop key={index} offset={index / 6} stopColor={color} />
                            ))}
                        </linearGradient>
                    </defs>
                    <rect x={44} y={10} width={120} height={70} rx={8} fill={`url(#${uid}-h)`} />
                    <rect x={44} y={10} width={120} height={70} rx={8} fill={`url(#${uid}-v)`} />
                    <circle
                        data-move="left"
                        cx={128}
                        cy={30}
                        r={6}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={2.5}
                    />
                    <rect x={44} y={88} width={120} height={10} rx={5} fill={`url(#${uid}-r)`} />
                </g>
            );
        case 'contrast':
            return (
                <g>
                    <ArtSheet
                        x={24}
                        y={16}
                        w={76}
                        h={76}
                        r={14}
                        fill={INK.night}
                        stroke={INK.night}
                    />
                    <ArtText x={62} y={54} size={28} weight={800} fill="#ffffff">
                        Aa
                    </ArtText>
                    <ArtSheet x={108} y={16} w={76} h={76} r={14} fill="#fff7d6" />
                    <ArtText x={146} y={54} size={28} weight={800} fill="#b08800" opacity={0.75}>
                        Aa
                    </ArtText>
                    <ArtCheck cx={92} cy={86} r={8} />
                    <ArtPill cx={104} cy={102} text="AA 7.4:1" size={7} />
                </g>
            );
        case 'spacing':
            return (
                <g>
                    <g data-move="bars">
                        {[8, 16, 24, 32].map((size, index) => (
                            <g key={size}>
                                <rect
                                    x={36 + index * 38}
                                    y={84 - size * 1.8}
                                    width={26}
                                    height={size * 1.8}
                                    rx={4}
                                    fill={INK.hue}
                                    opacity={0.4 + index * 0.18}
                                />
                                <ArtText x={49 + index * 38} y={94} size={7.5} mono>
                                    {size}
                                </ArtText>
                            </g>
                        ))}
                    </g>
                </g>
            );
        case 'grid8':
            return (
                <g>
                    <rect
                        x={34}
                        y={12}
                        width={140}
                        height={84}
                        rx={8}
                        fill={INK.soft}
                        stroke={INK.edge}
                    />
                    {Array.from({ length: 8 }, (_, index) => (
                        <path
                            key={index}
                            d={`M${42 + index * 16} 12 V96 M34 ${20 + index * 10.5} H174`}
                            stroke={index === 0 || index === 4 ? INK.hue : INK.line}
                            strokeWidth={index === 0 || index === 4 ? 1.5 : 0.8}
                            opacity={index === 0 || index === 4 ? 0.9 : 0.65}
                        />
                    ))}
                    <ArtPill cx={150} cy={84} text={a || '8px'} size={8} mono />
                </g>
            );
        case 'golden':
            return (
                <g data-move="grow" fill="none" stroke={INK.hue} strokeWidth={1.6}>
                    <rect x={40} y={14} width={128} height={79} rx={4} />
                    <path d="M119 14 V93 M119 44 H168 M138 44 V93" stroke={INK.line} />
                    <path d="M119 93 A79 79 0 0 1 40 14 M119 93" />
                    <path d="M119 14 A49 49 0 0 1 168 63" />
                </g>
            );
        case 'ratio':
        case 'print':
            return (
                <g>
                    <rect
                        x={28}
                        y={20}
                        width={128}
                        height={72}
                        rx={6}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={1.6}
                    />
                    <rect
                        x={120}
                        y={12}
                        width={60}
                        height={60}
                        rx={6}
                        fill="none"
                        stroke={INK.line}
                        strokeDasharray="4 3"
                    />
                    <ArtPill cx={92} cy={56} text={a} size={9} mono />
                </g>
            );
        case 'svgview':
            return (
                <g>
                    <rect
                        x={34}
                        y={10}
                        width={140}
                        height={90}
                        rx={10}
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    {Array.from({ length: 6 }, (_, index) => (
                        <rect
                            key={index}
                            x={44 + (index % 3) * 40}
                            y={20 + Math.floor(index / 3) * 34}
                            width={40}
                            height={34}
                            fill={index % 2 ? INK.sheet : INK.soft}
                            opacity={0.7}
                        />
                    ))}
                    <path
                        data-move="draw-x"
                        d="M48 78 C72 28 102 32 116 56 S144 82 164 30"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                    />
                    <circle cx={116} cy={56} r={4} fill={INK.hue} />
                    <ArtPill cx={150} cy={94} text={a || 'VIEW'} size={7} mono />
                </g>
            );
        case 'svg':
            return (
                <g>
                    {card(INK.sheet)}
                    <path
                        data-move="draw-x"
                        d="M62 78 C70 30 110 28 120 52 S150 80 150 34"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2.4}
                    />
                    {[
                        [62, 78],
                        [120, 52],
                        [150, 34],
                    ].map(([x, y]) => (
                        <rect
                            key={x}
                            x={x - 4}
                            y={y - 4}
                            width={8}
                            height={8}
                            fill={INK.sheet}
                            stroke={INK.hue}
                            strokeWidth={1.6}
                        />
                    ))}
                    {a !== 'SVG' ? <ArtPill cx={150} cy={88} text={a} size={7} mono /> : null}
                </g>
            );
        default:
            return card(INK.soft, a ? <ArtPill cx={104} cy={54} text={a} /> : undefined);
    }
}

function Padlock({
    cx,
    cy,
    open = false,
    size = 1,
}: {
    cx: number;
    cy: number;
    open?: boolean;
    size?: number;
}) {
    const w = 46 * size;
    const h = 38 * size;
    return (
        <g>
            <g data-move={open ? 'open' : 'click'}>
                <path
                    d={`M${cx - 13 * size} ${cy - h / 2} v${-10 * size} a${13 * size} ${13 * size} 0 0 1 ${26 * size} 0 v${open ? -6 * size : 10 * size}`}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={5 * size}
                    strokeLinecap="round"
                    transform={open ? `translate(${12 * size} ${-4 * size})` : undefined}
                />
            </g>
            <rect
                x={cx - w / 2}
                y={cy - h / 2 + 3}
                width={w}
                height={h}
                rx={9 * size}
                fill={INK.hue}
                opacity={0.25}
            />
            <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={9 * size} fill={INK.hue} />
            <circle data-move="glide" cx={cx} cy={cy - 3 * size} r={4.5 * size} fill="#ffffff" />
            <rect
                x={cx - 1.6 * size}
                y={cy - 2 * size}
                width={3.2 * size}
                height={9 * size}
                rx={1.6 * size}
                fill="#ffffff"
            />
        </g>
    );
}

export function SecureArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'password':
            if (a === 'horse-cell')
                return (
                    <g>
                        {[0, 1, 2].map((index) => (
                            <g key={index}>
                                <ArtSheet
                                    x={20 + index * 62}
                                    y={34 + (index === 1 ? -10 : 10)}
                                    w={54}
                                    h={30}
                                    r={8}
                                    fill={index === 1 ? INK.hue : INK.sheet}
                                    stroke={index === 1 ? INK.hue : INK.edge}
                                />
                                <ArtText
                                    x={47 + index * 62}
                                    y={53 + (index === 1 ? -10 : 10)}
                                    size={7.5}
                                    mono
                                    fill={index === 1 ? INK.white : INK.ink}
                                >
                                    {{ 0: 'horse', 1: 'cell', 2: 'word' }[index]}
                                </ArtText>
                            </g>
                        ))}
                        <ArtArrow x1={82} y1={54} x2={126} y2={54} />
                        <ArtPill cx={104} cy={94} text="PASSPHRASE" size={6.5} />
                    </g>
                );
            return (
                <g>
                    <ArtSheet x={26} y={26} w={156} h={34} r={10} />
                    {a ? (
                        <ArtText x={104} y={43} size={10} weight={700} mono>
                            {a}
                        </ArtText>
                    ) : (
                        Array.from({ length: 12 }, (_, index) => (
                            <circle
                                key={index}
                                cx={44 + index * 11}
                                cy={43}
                                r={3.4}
                                fill={INK.ink}
                            />
                        ))
                    )}
                    {[0, 1, 2, 3].map((index) => (
                        <rect
                            data-move="draw-x"
                            key={index}
                            x={26 + index * 40}
                            y={72}
                            width={36}
                            height={6}
                            rx={3}
                            fill={INK.hue}
                            opacity={index < 3 ? 1 : 0.25}
                        />
                    ))}
                    <ArtText x={104} y={92} size={8}>
                        Strong
                    </ArtText>
                </g>
            );
        case 'pin':
            return (
                <g>
                    <ArtSheet x={36} y={18} w={136} h={72} r={12} />
                    <ArtText x={104} y={42} size={17} weight={800} mono>
                        {a || '4821'}
                    </ArtText>
                    {[0, 1, 2, 3].map((index) => (
                        <circle
                            key={index}
                            cx={68 + index * 24}
                            cy={68}
                            r={5}
                            fill={index < 3 ? INK.hue : INK.mute}
                        />
                    ))}
                    <ArtPill cx={104} cy={96} text="PIN" size={8} />
                </g>
            );
        case 'hash':
            return (
                <g>
                    <ArtSheet x={16} y={34} w={60} h={40} r={10} />
                    <ArtText x={46} y={54} size={13} weight={700}>
                        Aa
                    </ArtText>
                    <ArtArrow x1={82} y1={54} x2={98} y2={54} />
                    <ArtSheet x={104} y={22} w={88} h={64} r={10} />
                    {['9f86d0', '81884c', '7d659a'].map((row, index) => (
                        <ArtText
                            key={row}
                            x={148}
                            y={38 + index * 15}
                            size={9}
                            mono
                            fill={index === 0 ? INK.hue : INK.ink}
                        >
                            {row}
                        </ArtText>
                    ))}
                    <ArtPill cx={164} cy={18} text={a} size={7} />
                </g>
            );
        case 'pair':
            return (
                <g>
                    <ArtSheet x={16} y={22} w={72} h={64} r={10} />
                    <ArtText x={52} y={38} size={8} mono fill={INK.line}>
                        public
                    </ArtText>
                    <ArtText x={52} y={58} size={9} mono weight={700}>
                        e = 65537
                    </ArtText>
                    <ArtArrow x1={94} y1={54} x2={112} y2={54} />
                    <ArtSheet x={118} y={22} w={72} h={64} r={10} fill={INK.hue} stroke={INK.hue} />
                    <ArtText x={154} y={38} size={8} mono fill={INK.white}>
                        private
                    </ArtText>
                    <ArtText x={154} y={58} size={9} mono weight={700} fill={INK.white}>
                        d = …
                    </ArtText>
                    <ArtPill cx={154} cy={76} text={a || 'PUB'} size={7} />
                </g>
            );
        case 'rsa':
            return (
                <g>
                    <circle cx={60} cy={54} r={24} fill="none" stroke={INK.hue} strokeWidth={9} />
                    <path
                        d="M82 54 H158 M132 54 v16 M148 54 v12"
                        stroke={INK.hue}
                        strokeWidth={9}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={154} cy={24} text="RSA" size={7.5} />
                    <ArtPill cx={82} cy={88} text="2048 bit" size={7} mono />
                </g>
            );
        case 'ssh':
            return (
                <g>
                    <ArtSheet x={18} y={18} w={118} h={72} r={10} />
                    <ArtText x={30} y={36} size={8} mono anchor="start" fill={INK.hue}>
                        $ ssh-keygen
                    </ArtText>
                    <ArtLines x={30} y={50} w={86} rows={[1, 0.8, 0.6]} gap={11} h={3} />
                    <circle cx={160} cy={54} r={22} fill="none" stroke={INK.hue} strokeWidth={8} />
                    <path
                        d="M180 54h18m-10 0v10"
                        stroke={INK.hue}
                        strokeWidth={8}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={158} cy={94} text={a || 'SSH'} size={7} />
                </g>
            );
        case 'secret':
            return (
                <g>
                    <circle cx={62} cy={54} r={24} fill="none" stroke={INK.hue} strokeWidth={9} />
                    <path
                        d="M84 54 H150 M132 54 v16 M146 54 v12"
                        stroke={INK.hue}
                        strokeWidth={9}
                        strokeLinecap="round"
                    />
                    <ArtSheet x={106} y={72} w={84} h={24} r={8} fill={INK.sheet} />
                    <ArtText x={148} y={84} size={7.5} mono>
                        9f86…7d65
                    </ArtText>
                    <ArtPill cx={152} cy={24} text={a || 'KEY'} size={7.5} />
                </g>
            );
        case 'key':
            return (
                <g>
                    <circle cx={64} cy={54} r={24} fill="none" stroke={INK.hue} strokeWidth={9} />
                    <path
                        d="M86 54 H166 M140 54 v16 M156 54 v12"
                        stroke={INK.hue}
                        strokeWidth={9}
                        strokeLinecap="round"
                    />
                    <ArtPill cx={150} cy={26} text={a} size={7.5} />
                </g>
            );
        case 'totp':
            return (
                <g>
                    <ArtSheet x={30} y={24} w={148} h={60} r={12} />
                    <ArtText x={92} y={54} size={18} weight={800} mono>
                        {a}
                    </ArtText>
                    <circle cx={156} cy={54} r={10} fill="none" stroke={INK.mute} strokeWidth={4} />
                    <path
                        data-move="spin"
                        style={{ transformOrigin: '156px 54px' }}
                        d="M156 44 A10 10 0 1 1 147 58"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                </g>
            );
        case 'cert':
        case 'shield':
            return fx === 'cert' ? (
                <g>
                    <ArtSheet x={36} y={14} w={112} h={80} r={6} />
                    <ArtLines x={48} y={28} w={70} rows={[1, 0.8, 0.9, 0.5]} gap={10} h={3.5} />
                    <circle cx={140} cy={78} r={16} fill={INK.hue} />
                    <path
                        d="M130 90 l-4 14 l8 -4 l4 8 l2 -14 M150 90 l4 14 l-8 -4 l-4 8"
                        fill={INK.hue}
                    />
                    <ArtPill cx={74} cy={80} text={a} size={7} />
                </g>
            ) : (
                <g>
                    <path
                        d="M104 8 L144 22 V54 C144 78 126 94 104 102 C82 94 64 78 64 54 V22 Z"
                        fill={INK.hue}
                    />
                    <path
                        d="M88 54 l11 11 l20 -22"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <ArtPill cx={164} cy={88} text={a} size={7.5} />
                </g>
            );
        case 'encrypt':
        case 'decrypt':
            return (
                <g>
                    <ArtSheet x={10} y={34} w={54} h={40} r={10} />
                    <ArtText
                        x={37}
                        y={54}
                        size={fx === 'encrypt' ? 12 : 9}
                        weight={700}
                        mono={fx === 'decrypt'}
                    >
                        {fx === 'encrypt' ? a : 'x9#Q'}
                    </ArtText>
                    <Padlock cx={104} cy={60} open={fx === 'decrypt'} size={0.8} />
                    <ArtSheet x={144} y={34} w={54} h={40} r={10} fill={INK.hue} stroke={INK.hue} />
                    <ArtText
                        x={171}
                        y={54}
                        size={fx === 'encrypt' ? 9 : 12}
                        weight={700}
                        mono={fx === 'encrypt'}
                        fill={INK.white}
                    >
                        {fx === 'encrypt' ? 'x9#Q' : a}
                    </ArtText>
                </g>
            );
        case 'sign':
            return (
                <g>
                    <g data-move="type">
                        {['#e5484d', '#8e4ec6', '#0797b9'].map((color, index) => (
                            <rect
                                key={color}
                                x={24 + index * 36}
                                y={42}
                                width={32}
                                height={22}
                                rx={6}
                                fill={color}
                            />
                        ))}
                    </g>
                    <path d="M100 52 h4" stroke="#ffffff" strokeWidth={2} />
                    <circle cx={160} cy={54} r={22} fill={INK.hue} opacity={0.2} />
                    <circle cx={160} cy={54} r={16} fill={INK.hue} />
                    <ArtCheck cx={160} cy={54} r={8} fill="transparent" />
                </g>
            );
        default:
            return (
                <g>
                    <Padlock cx={86} cy={60} open={fx === 'unlock'} />
                    {a ? <ArtPill cx={150} cy={76} text={a} /> : null}
                </g>
            );
    }
}

export function NetArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'request':
        case 'webhook':
        case 'cors':
            return (
                <g>
                    <ArtSheet x={14} y={20} w={80} h={68} r={10} />
                    <ArtPill cx={38} cy={34} text={a} size={7} />
                    <ArtLines x={24} y={50} w={60} rows={[1, 0.7, 0.85]} gap={9} h={3} />
                    <ArtArrow x1={98} y1={44} x2={112} y2={44} />
                    <ArtArrow x1={112} y1={64} x2={98} y2={64} color={INK.green} />
                    <ArtSheet x={116} y={20} w={80} h={68} r={10} />
                    <ArtPill
                        cx={140}
                        cy={34}
                        text={fx === 'cors' ? 'Allow' : '200'}
                        fill={INK.green}
                        size={7}
                    />
                    <ArtLines x={126} y={50} w={60} rows={[0.9, 1, 0.6]} gap={9} h={3} />
                </g>
            );
        case 'socket':
        case 'stun':
            return (
                <g>
                    {[
                        [36, 54],
                        [172, 54],
                    ].map(([x, y]) => (
                        <g key={x}>
                            <circle
                                cx={x}
                                cy={y}
                                r={20}
                                fill={INK.soft}
                                stroke={INK.hue}
                                strokeWidth={2}
                            />
                            <rect
                                x={x - 9}
                                y={y - 7}
                                width={18}
                                height={12}
                                rx={2}
                                fill={INK.hue}
                            />
                        </g>
                    ))}
                    {fx === 'stun' ? (
                        <g>
                            <rect
                                data-move="pop"
                                x={88}
                                y={20}
                                width={32}
                                height={26}
                                rx={6}
                                fill={INK.hue}
                            />
                            <ArtText x={104} y={33} size={7} fill="#ffffff">
                                {a}
                            </ArtText>
                            <path
                                d="M56 50 L88 36 M120 36 L152 50"
                                stroke={INK.hue}
                                strokeDasharray="3 3"
                            />
                        </g>
                    ) : (
                        <g>
                            <ArtArrow x1={60} y1={46} x2={148} y2={46} />
                            <ArtArrow x1={148} y1={62} x2={60} y2={62} color={INK.line} />
                            <ArtPill cx={104} cy={86} text={a} size={7.5} />
                        </g>
                    )}
                </g>
            );
        case 'mail':
            return (
                <g>
                    <rect
                        x={44}
                        y={26}
                        width={120}
                        height={72}
                        rx={10}
                        fill={INK.hue}
                        opacity={0.2}
                    />
                    <rect
                        x={44}
                        y={22}
                        width={120}
                        height={72}
                        rx={10}
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    <path
                        d="M48 28 L104 64 L160 28"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2.4}
                        strokeLinejoin="round"
                    />
                    {a ? <ArtPill cx={160} cy={24} text={a} size={8} /> : null}
                </g>
            );
        case 'url':
        case 'clean':
        case 'link':
            return (
                <g>
                    <ArtSheet x={12} y={38} w={184} h={30} r={15} />
                    <ArtText
                        move="draw-x"
                        x={24}
                        y={53}
                        size={8.5}
                        mono
                        anchor="start"
                        fill={INK.ink}
                    >
                        {fx === 'link' ? a : 'https://site.com/p'}
                    </ArtText>
                    {fx === 'link' ? null : (
                        <g>
                            <rect
                                data-move="grow"
                                x={124}
                                y={45}
                                width={64}
                                height={16}
                                rx={8}
                                fill={fx === 'clean' ? INK.red : INK.hue}
                                opacity={0.18}
                            />
                            <ArtText
                                x={156}
                                y={53}
                                size={8}
                                mono
                                fill={fx === 'clean' ? INK.red : INK.hue}
                            >
                                ?{a === 'URL' ? 'q=1' : a.replace('?', '')}
                            </ArtText>
                            {fx === 'clean' ? (
                                <path
                                    data-move="draw-x"
                                    d="M126 53 H186"
                                    stroke={INK.red}
                                    strokeWidth={1.6}
                                />
                            ) : null}
                        </g>
                    )}
                    {fx === 'url' ? (
                        <g>
                            {[
                                [36, 'scheme'],
                                [84, 'host'],
                                [156, 'query'],
                            ].map(([x, label]) => (
                                <ArtPill
                                    key={String(label)}
                                    cx={Number(x)}
                                    cy={84}
                                    text={String(label)}
                                    size={6.5}
                                    fill={INK.soft}
                                    color={INK.ink}
                                />
                            ))}
                        </g>
                    ) : null}
                </g>
            );
        case 'har':
            return (
                <g>
                    <ArtSheet x={20} y={10} w={168} h={88} r={10} />
                    <g data-move="type">
                        {[0, 1, 2, 3, 4].map((row) => (
                            <g key={row}>
                                <ArtLines x={30} y={24 + row * 15} w={40} rows={[0.8]} h={3} />
                                <rect
                                    x={78 + row * 14}
                                    y={22 + row * 15}
                                    width={[40, 26, 52, 18, 30][row]}
                                    height={7}
                                    rx={3}
                                    fill={INK.hue}
                                    opacity={0.5 + row * 0.1}
                                />
                            </g>
                        ))}
                    </g>
                </g>
            );
        case 'rss':
        case 'preview':
        case 'robots':
            return (
                <g>
                    <ArtSheet x={44} y={10} w={120} h={88} r={10} />
                    <rect x={44} y={10} width={120} height={40} rx={10} fill={INK.soft} />
                    <rect x={44} y={40} width={120} height={10} fill={INK.soft} />
                    {fx === 'rss' ? (
                        <g fill="none" stroke={INK.hue} strokeWidth={3} strokeLinecap="round">
                            <path d="M92 40 a12 12 0 0 0 -12 -12 M100 40 a20 20 0 0 0 -20 -20" />
                            <circle cx={81} cy={39} r={2} fill={INK.hue} />
                        </g>
                    ) : fx === 'robots' ? (
                        <g>
                            <rect x={88} y={18} width={32} height={24} rx={6} fill={INK.hue} />
                            <circle cx={97} cy={30} r={3} fill="#ffffff" />
                            <circle cx={111} cy={30} r={3} fill="#ffffff" />
                        </g>
                    ) : (
                        <rect
                            x={52}
                            y={16}
                            width={104}
                            height={28}
                            rx={6}
                            fill={INK.hue}
                            opacity={0.5}
                        />
                    )}
                    <ArtLines x={54} y={60} w={96} rows={[1, 0.8, 0.6]} gap={10} h={3.5} />
                </g>
            );
        default:
            return (
                <g>
                    <circle
                        cx={64}
                        cy={54}
                        r={34}
                        fill={INK.soft}
                        stroke={INK.hue}
                        strokeWidth={2}
                    />
                    <ellipse
                        cx={64}
                        cy={54}
                        rx={14}
                        ry={34}
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={1.6}
                    />
                    <path d="M30 54 H98 M36 36 H92 M36 72 H92" stroke={INK.hue} strokeWidth={1.4} />
                    <ArtArrow x1={104} y1={54} x2={120} y2={54} />
                    <ArtSheet x={124} y={38} w={72} h={32} r={10} />
                    <ArtText x={160} y={54} size={9} mono weight={700}>
                        {a}
                    </ArtText>
                </g>
            );
    }
}

export function QrArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    if (fx === 'barcode')
        return (
            <g>
                <ArtSheet x={34} y={14} w={140} h={82} r={10} />
                {Array.from({ length: 38 }, (_, index) => (
                    <rect
                        key={index}
                        x={46 + index * 3.1}
                        y={24}
                        width={[1, 2, 1, 1.6, 0.8][(index * 7) % 5]}
                        height={48}
                        fill="#64748b"
                    />
                ))}
                <rect
                    data-move="scan"
                    x={40}
                    y={22}
                    width={128}
                    height={2.4}
                    rx={1.2}
                    fill={INK.red}
                    style={{ '--scan': '50px' } as CSSProperties}
                />
                <ArtText x={104} y={84} size={8} mono>
                    {a || '5 012345 678900'}
                </ArtText>
            </g>
        );
    const cells = 15;
    const size = 5.2;
    const x0 = fx === 'scan' ? 30 : 65;
    const y0 = 15;
    const finder = (cx: number, cy: number) => cx < 4 && cy < 4;
    return (
        <g>
            {fx === 'scan' ? (
                <g>
                    <rect
                        x={124}
                        y={6}
                        width={54}
                        height={98}
                        rx={10}
                        fill={INK.sheet}
                        stroke={INK.edge}
                    />
                    <rect
                        x={128}
                        y={14}
                        width={46}
                        height={80}
                        rx={6}
                        fill={INK.soft}
                        stroke={INK.edge}
                    />
                    <ArtFrame uid={uid} x={134} y={36} w={34} h={34} r={3} lift={false}>
                        <ArtPicture uid={uid} w={34} h={34} />
                    </ArtFrame>
                </g>
            ) : null}
            <ArtSheet x={x0 - 6} y={y0 - 6} w={cells * size + 12} h={cells * size + 12} r={8} />
            {Array.from({ length: cells * cells }, (_, index) => {
                const cx = index % cells;
                const cy = Math.floor(index / cells);
                const corner =
                    finder(cx, cy) || finder(cells - 1 - cx, cy) || finder(cx, cells - 1 - cy);
                const on = corner
                    ? cx % 3 === 0 ||
                      cy % 3 === 0 ||
                      (cells - 1 - cx) % 3 === 0 ||
                      (cells - 1 - cy) % 3 === 0
                        ? !(
                              (cx === 1 ||
                                  cx === 2 ||
                                  cells - 1 - cx === 1 ||
                                  cells - 1 - cx === 2) &&
                              (cy === 1 || cy === 2 || cells - 1 - cy === 1 || cells - 1 - cy === 2)
                          )
                        : true
                    : (cx * 7 + cy * 13 + cx * cy) % 3 === 0;
                return on ? (
                    <rect
                        key={index}
                        x={x0 + cx * size}
                        y={y0 + cy * size}
                        width={size}
                        height={size}
                        fill="#64748b"
                    />
                ) : null;
            })}
            <rect
                data-move="scan"
                x={x0 - 8}
                y={y0 - 2}
                width={cells * size + 16}
                height={2.4}
                rx={1.2}
                fill={INK.hue}
                style={{ '--scan': '78px' } as CSSProperties}
            />
            {fx === 'scan' ? (
                <path
                    d={`M${x0 - 10} ${y0 + 40} H${x0 + cells * size + 10}`}
                    stroke={INK.hue}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                />
            ) : null}
        </g>
    );
}

export function SocialArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    switch (fx) {
        case 'story':
            return (
                <g>
                    <ArtFrame uid={uid} x={78} y={4} w={52} h={100} r={10}>
                        <g transform="translate(-40 0)">
                            <ArtPicture uid={uid} w={132} h={100} person />
                        </g>
                        <g data-move="type">
                            {[0, 1, 2].map((index) => (
                                <rect
                                    key={index}
                                    x={5 + index * 14.5}
                                    y={5}
                                    width={12.5}
                                    height={2}
                                    rx={1}
                                    fill="#ffffff"
                                    opacity={index ? 0.5 : 1}
                                />
                            ))}
                        </g>
                    </ArtFrame>
                    <ArtPill cx={154} cy={88} text="9:16" size={7.5} mono />
                </g>
            );
        case 'banner':
            return (
                <g>
                    <ArtSheet x={16} y={14} w={176} h={82} r={10} />
                    <ArtFrame uid={uid} x={16} y={14} w={176} h={44} r={10} lift={false}>
                        <ArtPicture uid={uid} w={176} h={44} />
                    </ArtFrame>
                    <circle
                        cx={44}
                        cy={60}
                        r={16}
                        fill={INK.hue}
                        stroke={INK.sheet}
                        strokeWidth={3}
                    />
                    <ArtText x={44} y={60} size={a.length > 1 ? 9 : 12} fill="#ffffff" weight={800}>
                        {a}
                    </ArtText>
                    <ArtLines x={68} y={70} w={90} rows={[0.8, 0.5]} gap={8} h={3.5} />
                </g>
            );
        case 'thread':
        case 'breaks':
        case 'hashtag':
        case 'count':
            return (
                <g>
                    <g data-move="deal">
                        {[0, 1, 2].map((index) => (
                            <g key={index}>
                                <ArtSheet
                                    x={40 + index * 6}
                                    y={8 + index * 32}
                                    w={128}
                                    h={26}
                                    r={10}
                                />
                                <circle
                                    cx={54 + index * 6}
                                    cy={21 + index * 32}
                                    r={7}
                                    fill={INK.hue}
                                    opacity={0.8}
                                />
                                <ArtLines
                                    x={66 + index * 6}
                                    y={16 + index * 32}
                                    w={90}
                                    rows={[0.9, 0.6]}
                                    gap={7}
                                    h={3}
                                />
                                {fx === 'hashtag' ? (
                                    <ArtPill
                                        cx={146 + index * 6}
                                        cy={21 + index * 32}
                                        text={['#ai', '#dev', '#ux'][index]}
                                        size={6.5}
                                    />
                                ) : null}
                                {fx === 'breaks' ? (
                                    <ArtText
                                        x={158 + index * 6}
                                        y={21 + index * 32}
                                        size={9}
                                        fill={INK.hue}
                                    >
                                        ↵
                                    </ArtText>
                                ) : null}
                                {fx === 'thread' ? (
                                    <ArtText
                                        x={158 + index * 6}
                                        y={21 + index * 32}
                                        size={7}
                                        mono
                                    >{`${index + 1}/3`}</ArtText>
                                ) : null}
                            </g>
                        ))}
                    </g>
                </g>
            );
        case 'resize':
            return (
                <g>
                    <g data-move="deal">
                        {[
                            [20, 22, 64, 64],
                            [92, 34, 52, 64],
                            [152, 10, 36, 64],
                        ].map(([x, y, w, h], index) => (
                            <ArtFrame
                                key={index}
                                uid={`${uid}-${index}`}
                                x={x}
                                y={y}
                                w={w}
                                h={h}
                                r={6}
                            >
                                <g transform={`translate(${(w - 96) / 2} 0)`}>
                                    <ArtPicture uid={`${uid}-${index}`} w={96} h={h} person />
                                </g>
                            </ArtFrame>
                        ))}
                    </g>
                </g>
            );
        case 'profile':
            return (
                <g>
                    <circle data-move="grow" cx={104} cy={54} r={44} fill={INK.soft} />
                    <ArtFrame uid={uid} x={66} y={16} w={76} h={76} r={38}>
                        <rect width={76} height={76} fill={INK.hue} />
                        <g transform="translate(-28 0)">
                            <ArtPicture uid={uid} w={132} h={76} person />
                        </g>
                    </ArtFrame>
                </g>
            );
        case 'share':
            return (
                <g>
                    <ArtSheet x={36} y={14} w={136} h={82} r={14} />
                    <g data-move="deal">
                        {['🔗', '✉', '✦'].map((icon, index) => (
                            <g key={icon}>
                                <circle
                                    cx={70 + index * 34}
                                    cy={46}
                                    r={14}
                                    fill={index === 0 ? INK.hue : INK.soft}
                                />
                                <ArtText
                                    x={70 + index * 34}
                                    y={46}
                                    size={11}
                                    fill={index === 0 ? '#ffffff' : INK.ink}
                                >
                                    {icon}
                                </ArtText>
                            </g>
                        ))}
                    </g>
                    <ArtLines x={52} y={74} w={104} rows={[1]} h={8} fill={INK.mute} />
                </g>
            );
        case 'letter':
            return (
                <g>
                    <ArtSheet x={24} y={12} w={160} h={84} r={12} />
                    <ArtText x={104} y={64} size={38} weight={800} fill={INK.hue}>
                        {a || 'Aa'}
                    </ArtText>
                    <ArtPill cx={56} cy={26} text="Aa" size={7.5} />
                    <ArtPill cx={152} cy={88} text="TEXT" size={7} mono />
                </g>
            );
        default:
            break;
    }
    if (fx === 'meme' || fx === 'caption' || fx === 'thumb')
        return (
            <g>
                <ArtFrame uid={uid} x={30} y={10} w={148} h={fx === 'thumb' ? 84 : 88} r={8}>
                    <ArtPicture uid={uid} w={148} h={88} person={fx !== 'caption'} />
                    {fx === 'meme' ? (
                        <g>
                            <text
                                data-move="deal"
                                x={74}
                                y={16}
                                fontSize={13}
                                fontWeight={900}
                                fill="#ffffff"
                                stroke="#000000"
                                strokeWidth={0.8}
                                textAnchor="middle"
                                dominantBaseline="central"
                                style={{ fontFamily: 'Impact, var(--font-sans)' }}
                            >
                                WHEN IT WORKS
                            </text>
                            <text
                                data-move="deal"
                                x={74}
                                y={76}
                                fontSize={13}
                                fontWeight={900}
                                fill="#ffffff"
                                stroke="#000000"
                                strokeWidth={0.8}
                                textAnchor="middle"
                                dominantBaseline="central"
                                style={{ fontFamily: 'Impact, var(--font-sans)' }}
                            >
                                FIRST TRY
                            </text>
                        </g>
                    ) : fx === 'thumb' ? (
                        <g>
                            <rect
                                data-move="pop"
                                x={8}
                                y={8}
                                width={68}
                                height={22}
                                rx={3}
                                fill={INK.hue}
                            />
                            <ArtText x={42} y={19} size={10} fill="#ffffff" weight={900}>
                                WOW!
                            </ArtText>
                            <rect
                                x={112}
                                y={68}
                                width={30}
                                height={11}
                                rx={2}
                                fill="rgb(0 0 0 / .7)"
                            />
                            <ArtText x={127} y={73.5} size={6.5} fill="#ffffff" mono>
                                12:04
                            </ArtText>
                        </g>
                    ) : (
                        <g>
                            <rect
                                data-move="type"
                                y={64}
                                width={148}
                                height={24}
                                fill="rgb(0 0 0 / .55)"
                            />
                            <ArtLines x={14} y={74} w={120} rows={[0.8]} h={4} fill="#ffffff" />
                        </g>
                    )}
                </ArtFrame>
            </g>
        );
    return (
        <g>
            <ArtSheet x={52} y={4} w={104} h={100} r={10} />
            <circle cx={66} cy={18} r={7} fill={INK.hue} />
            <ArtText x={66} y={18} size={a.length > 1 ? 5.5 : 7} fill="#ffffff" weight={800}>
                {a}
            </ArtText>
            <ArtLines x={78} y={15} w={50} rows={[0.8]} h={3} />
            <ArtFrame uid={uid} x={58} y={30} w={92} h={56} r={4} lift={false}>
                <ArtPicture uid={uid} w={92} h={56} person />
            </ArtFrame>
            <path d="M64 96 c-2 -3 -6 -1 -4 2 l4 4 l4 -4 c2 -3 -2 -5 -4 -2 Z" fill={INK.red} />
            <ArtLines x={76} y={94} w={40} rows={[0.6]} h={3} />
        </g>
    );
}

export function FolderArt({ fx, a }: { fx: string; a: string }) {
    const folder = (
        <g>
            <path
                d="M36 28 q0 -6 6 -6 h30 l8 8 h56 q6 0 6 6 v8 H36 Z"
                fill={INK.hue}
                opacity={0.7}
            />
            <rect x={36} y={38} width={108} height={62} rx={8} fill={INK.hue} />
        </g>
    );
    switch (fx) {
        case 'archive':
            return (
                <g>
                    <ArtSheet x={22} y={12} w={166} h={88} r={10} />
                    <rect x={22} y={12} width={166} height={20} rx={10} fill={INK.hue} />
                    <rect x={22} y={22} width={166} height={10} fill={INK.hue} />
                    <ArtPill cx={50} cy={22} text={a || 'TAR'} size={7.5} />
                    {['index.html', 'assets/app.js', 'styles.css'].map((name, index) => (
                        <g key={name}>
                            <rect
                                x={34}
                                y={42 + index * 17}
                                width={5}
                                height={5}
                                rx={1}
                                fill={index === 1 ? INK.hue : INK.mute}
                            />
                            <ArtText x={46} y={46 + index * 17} size={7.5} mono anchor="start">
                                {name}
                            </ArtText>
                            <ArtText
                                x={172}
                                y={46 + index * 17}
                                size={7}
                                mono
                                anchor="end"
                                fill={INK.line}
                            >
                                {['1.2 MB', '84 KB', '6 KB'][index]}
                            </ArtText>
                        </g>
                    ))}
                </g>
            );
        case 'zip':
        case 'unzip':
            return (
                <g>
                    <rect x={66} y={16} width={76} height={84} rx={10} fill={INK.hue} />
                    {Array.from({ length: 8 }, (_, index) => (
                        <rect
                            key={index}
                            x={index % 2 ? 104 : 98}
                            y={18 + index * 7}
                            width={6}
                            height={5}
                            fill="#ffffff"
                            opacity={0.85}
                        />
                    ))}
                    <rect x={94} y={74} width={20} height={16} rx={4} fill="#ffffff" />
                    <ArtText x={104} y={82} size={6.5} fill={INK.ink} weight={800}>
                        {a}
                    </ArtText>
                    {fx === 'zip' ? (
                        <g>
                            <ArtSheet x={20} y={30} w={30} h={38} r={4} />
                            <ArtArrow x1={52} y1={50} x2={62} y2={50} />
                        </g>
                    ) : (
                        <g>
                            <ArtArrow x1={146} y1={50} x2={156} y2={50} />
                            <ArtSheet x={160} y={30} w={30} h={38} r={4} />
                        </g>
                    )}
                </g>
            );
        case 'size':
            return (
                <g>
                    <g data-move="bars">
                        {[
                            [28, 14, 90, 84, 1],
                            [122, 14, 58, 44, 0.75],
                            [122, 62, 28, 36, 0.55],
                            [154, 62, 26, 36, 0.4],
                        ].map(([x, y, w, h, alpha], index) => (
                            <rect
                                key={index}
                                x={x}
                                y={y}
                                width={w}
                                height={h}
                                rx={6}
                                fill={INK.hue}
                                opacity={alpha}
                            />
                        ))}
                    </g>
                    <ArtText x={73} y={56} size={11} fill="#ffffff" weight={800}>
                        {a}
                    </ArtText>
                </g>
            );
        case 'rename':
            return (
                <g>
                    <g data-move="type">
                        {[0, 1, 2].map((row) => (
                            <g key={row}>
                                <ArtSheet x={20} y={14 + row * 30} w={70} h={22} r={6} />
                                <ArtText
                                    x={55}
                                    y={25 + row * 30}
                                    size={7.5}
                                    mono
                                >{`IMG_${410 + row}`}</ArtText>
                                <ArtArrow x1={96} y1={25 + row * 30} x2={110} y2={25 + row * 30} />
                                <ArtSheet
                                    x={116}
                                    y={14 + row * 30}
                                    w={74}
                                    h={22}
                                    r={6}
                                    fill={INK.soft}
                                />
                                <ArtText
                                    x={153}
                                    y={25 + row * 30}
                                    size={7.5}
                                    mono
                                >{`trip-${row + 1}`}</ArtText>
                            </g>
                        ))}
                    </g>
                </g>
            );
        case 'dup':
        case 'compare':
            return (
                <g>
                    {[0, 1].map((side) => (
                        <g key={side}>
                            <ArtSheet x={40 + side * 70} y={18 + side * 8} w={56} h={70} r={6} />
                            <ArtLines
                                x={48 + side * 70}
                                y={32 + side * 8}
                                w={40}
                                rows={[1, 0.7, 0.9, 0.5]}
                                gap={9}
                                h={3}
                            />
                        </g>
                    ))}
                    <ArtPill cx={104} cy={96} text={a} fill={fx === 'dup' ? INK.amber : INK.hue} />
                </g>
            );
        case 'hex':
            return (
                <g>
                    <ArtSheet x={20} y={10} w={168} h={88} r={10} />
                    <g data-move="type">
                        {['4D 5A 90 00', '03 00 00 00', '04 00 FF FF', 'B8 00 00 00'].map(
                            (row, index) => (
                                <g key={row}>
                                    <ArtText
                                        x={30}
                                        y={26 + index * 18}
                                        size={7}
                                        mono
                                        anchor="start"
                                        fill={INK.line}
                                    >
                                        {`000${index}0`}
                                    </ArtText>
                                    <ArtText
                                        x={66}
                                        y={26 + index * 18}
                                        size={8}
                                        mono
                                        anchor="start"
                                        fill={index === 0 ? INK.hue : INK.ink}
                                    >
                                        {row}
                                    </ArtText>
                                    <ArtText
                                        x={150}
                                        y={26 + index * 18}
                                        size={8}
                                        mono
                                        anchor="start"
                                        fill={INK.line}
                                    >
                                        {index === 0 ? 'MZ..' : '....'}
                                    </ArtText>
                                </g>
                            ),
                        )}
                    </g>
                </g>
            );
        case 'inspect':
            return (
                <g>
                    <ArtSheet x={24} y={10} w={160} h={88} r={10} />
                    <ArtPill cx={54} cy={27} text="INFO" size={7.5} mono />
                    <ArtLines x={38} y={45} w={104} rows={[1, 0.75, 0.9, 0.6]} gap={12} h={4} />
                    <ArtText x={164} y={45} size={7} mono anchor="end" fill={INK.hue}>
                        12 KB
                    </ArtText>
                    <ArtText x={164} y={57} size={7} mono anchor="end" fill={INK.hue}>
                        PNG
                    </ArtText>
                    <ArtText x={164} y={69} size={7} mono anchor="end" fill={INK.hue}>
                        2026
                    </ArtText>
                </g>
            );
        case 'type':
            return (
                <g>
                    <ArtSheet x={70} y={10} w={68} h={88} r={8} />
                    <circle data-move="grow" cx={104} cy={50} r={18} fill={INK.soft} />
                    <ArtText x={104} y={50} size={20} weight={800} fill={INK.hue}>
                        ?
                    </ArtText>
                    <ArtPill cx={150} cy={86} text="image/png" size={7} mono />
                </g>
            );
        default:
            return (
                <g>
                    {folder}
                    <ArtSheet x={52} y={14} w={40} h={46} r={4} />
                    <ArtSheet x={96} y={10} w={40} h={46} r={4} />
                    <path
                        data-move="sink"
                        d="M36 50 h108 v42 q0 8 -8 8 h-92 q-8 0 -8 -8 Z"
                        fill={INK.hue}
                    />
                    {a ? <ArtPill cx={160} cy={88} text={a} /> : null}
                </g>
            );
    }
}

export function RandomArt({ fx, a }: { fx: string; a: string }) {
    switch (fx) {
        case 'dice': {
            const pips: Record<number, number[][]> = {
                3: [
                    [-1, -1],
                    [0, 0],
                    [1, 1],
                ],
                5: [
                    [-1, -1],
                    [1, -1],
                    [0, 0],
                    [-1, 1],
                    [1, 1],
                ],
            };
            return (
                <g>
                    {[
                        [52, 30, -10, 5],
                        [116, 40, 12, 3],
                    ].map(([x, y, turn, count]) => (
                        <g key={x} data-move="roll">
                            <g transform={`rotate(${turn} ${x + 22} ${y + 22})`}>
                                <rect
                                    x={x}
                                    y={y + 4}
                                    width={44}
                                    height={44}
                                    rx={10}
                                    fill={INK.hue}
                                    opacity={0.25}
                                />
                                <rect x={x} y={y} width={44} height={44} rx={10} fill={INK.hue} />
                                {pips[count].map(([dx, dy], index) => (
                                    <circle
                                        key={index}
                                        cx={x + 22 + dx * 11}
                                        cy={y + 22 + dy * 11}
                                        r={4}
                                        fill="#ffffff"
                                    />
                                ))}
                            </g>
                        </g>
                    ))}
                    {a ? <ArtPill cx={170} cy={22} text={a} /> : null}
                </g>
            );
        }
        case 'picker':
            return (
                <g>
                    <g data-move="spin" style={{ transformOrigin: '104px 54px' }}>
                        {Array.from({ length: 6 }, (_, index) => {
                            const start = (index / 6) * Math.PI * 2;
                            const end = ((index + 1) / 6) * Math.PI * 2;
                            const r = 42;
                            return (
                                <path
                                    key={index}
                                    d={`M104 54 L${(104 + Math.cos(start) * r).toFixed(2)} ${(54 + Math.sin(start) * r).toFixed(2)} A${r} ${r} 0 0 1 ${(104 + Math.cos(end) * r).toFixed(2)} ${(54 + Math.sin(end) * r).toFixed(2)} Z`}
                                    fill={INK.hue}
                                    opacity={0.3 + (index % 3) * 0.3}
                                />
                            );
                        })}
                    </g>
                    <circle cx={104} cy={54} r={8} fill={INK.sheet} />
                    <path d="M104 6 l-6 -2 l6 12 l6 -12 Z" fill={INK.ink} />
                </g>
            );
        case 'name':
            return (
                <g>
                    <ArtSheet x={44} y={20} w={120} h={70} r={10} />
                    <rect x={44} y={20} width={120} height={22} rx={10} fill={INK.hue} />
                    <rect x={44} y={32} width={120} height={10} fill={INK.hue} />
                    <ArtText x={104} y={31} size={8} fill="#ffffff" weight={800}>
                        HELLO my name is
                    </ArtText>
                    <ArtText move="pop" x={104} y={66} size={18} weight={700} fill={INK.ink}>
                        {a}
                    </ArtText>
                </g>
            );
        case 'uuid':
            return (
                <g>
                    <ArtSheet x={18} y={28} w={172} h={52} r={12} />
                    <ArtText x={104} y={54} size={11} mono weight={800} fill={INK.hue}>
                        3f2a9c1e-7b4d-9c41-e0b2-15aa
                    </ArtText>
                    <ArtPill cx={104} cy={94} text="UUID" size={8} />
                </g>
            );
        case 'hex':
            return (
                <g>
                    {[0, 1, 2, 3].map((index) => (
                        <g key={index}>
                            <rect
                                x={30 + index * 42}
                                y={32}
                                width={32}
                                height={32}
                                rx={6}
                                fill={index === 3 ? INK.hue : INK.soft}
                                stroke={INK.line}
                            />
                            <ArtText
                                x={46 + index * 42}
                                y={49}
                                size={9}
                                mono
                                weight={800}
                                fill={index === 3 ? INK.white : INK.ink}
                            >
                                {['a3', 'f9', '7k', 'Q2'][index]}
                            </ArtText>
                        </g>
                    ))}
                    <ArtArrow x1={44} y1={80} x2={166} y2={80} />
                    <ArtPill cx={104} cy={18} text="HEX" size={8} />
                </g>
            );
        case 'string':
            return a === 'nanoid' ? (
                <g>
                    <ArtSheet x={20} y={24} w={168} h={60} r={12} />
                    <ArtText x={104} y={54} size={11} mono weight={800} fill={INK.hue}>
                        V1StGXR8_Z5j
                    </ArtText>
                    <ArtPill cx={104} cy={94} text="NANOID" size={7.5} />
                </g>
            ) : (
                <g>
                    <path
                        d="M34 72 C58 24 82 84 108 38 S154 30 176 72"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={3}
                        strokeLinecap="round"
                    />
                    {Array.from({ length: 7 }, (_, index) => (
                        <circle
                            key={index}
                            cx={44 + index * 20}
                            cy={62 - [0, 8, -4, 12, -6, 6, 0][index]}
                            r={4}
                            fill={index % 2 ? INK.green : INK.hue}
                        />
                    ))}
                    <ArtPill cx={104} cy={18} text="STRING" size={7.5} />
                </g>
            );
        default:
            return (
                <g>
                    <g data-move="deal">
                        {[0, 1, 2].map((row) => (
                            <g key={row}>
                                <ArtSheet
                                    x={30 + row * 6}
                                    y={14 + row * 28}
                                    w={148}
                                    h={22}
                                    r={8}
                                    fill={row === 2 ? INK.hue : INK.sheet}
                                    stroke={row === 2 ? INK.hue : INK.edge}
                                />
                                <ArtText
                                    x={104 + row * 6}
                                    y={25 + row * 28}
                                    size={8.5}
                                    mono
                                    fill={row === 2 ? '#ffffff' : INK.ink}
                                    opacity={row === 2 ? 1 : 0.55}
                                >
                                    {a === 'uuid'
                                        ? ['3f2a9c1e-7b4d', '9c41e0b2-15aa', '1b9e7d0a-c3f4'][row]
                                        : a === 'nanoid'
                                          ? ['V1StGXR8_Z5j', 'pk2Nq0xLs9Uc', 'xQ8rTz1Lm3Wa'][row]
                                          : [`${a}7kQ2`, `${a}x9Pz`, `${a}Lm4T`][row]}
                                </ArtText>
                            </g>
                        ))}
                    </g>
                </g>
            );
    }
}
