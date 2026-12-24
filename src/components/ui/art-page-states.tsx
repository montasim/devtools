import type { ReactNode } from 'react';

import {
    ArtCheck,
    ArtCross,
    ArtLines,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
    STAGE,
} from '@/components/ui/art-parts';
import { ArtStage } from '@/components/ui/art-stage';
import { ART_HUES } from '@/lib/tool-art';

export type PageStateScene = 'missing' | 'stopped' | 'unplugged' | 'updated';

export const SCENE_HUES: Record<PageStateScene, string> = {
    missing: ART_HUES.blue,
    stopped: ART_HUES.orange,
    unplugged: ART_HUES.orange,
    updated: ART_HUES.green,
};

function gearPath(cx: number, cy: number, r: number, teeth: number) {
    const points = Array.from({ length: teeth * 4 }, (_, index) => {
        const angle = ((index - 0.5) / (teeth * 4)) * Math.PI * 2;
        const reach = index % 4 < 2 ? r : r * 0.76;
        return `${(cx + reach * Math.cos(angle)).toFixed(2)} ${(cy + reach * Math.sin(angle)).toFixed(2)}`;
    });
    return `M${points.join(' L')} Z`;
}

function Gear({ cx, cy, r, teeth }: { cx: number; cy: number; r: number; teeth: number }) {
    return (
        <g data-move="jolt">
            <path
                d={gearPath(cx, cy, r, teeth)}
                fill={INK.hue}
                stroke={INK.hue}
                strokeWidth={2}
                strokeLinejoin="round"
            />
            <circle cx={cx} cy={cy} r={r * 0.34} fill={INK.sheet} />
        </g>
    );
}

function Sparks({ children }: { children: string }) {
    return (
        <path
            data-move="blink"
            d={children}
            fill="none"
            stroke={INK.amber}
            strokeWidth={2.4}
            strokeLinecap="round"
        />
    );
}

function MissingScene({ address }: { address: string }) {
    const shown = address.length > 24 ? `${address.slice(0, 23)}…` : address;
    return (
        <g>
            <ArtSheet x={14} y={6} w={180} h={96} r={10} />
            <path d="M14 26 H194" stroke={INK.edge} />
            {[24, 31, 38].map((cx) => (
                <circle key={cx} cx={cx} cy={16} r={2} fill={INK.line} />
            ))}
            <rect x={48} y={10.5} width={136} height={11} rx={5.5} fill={INK.mute} />
            <ArtText x={55} y={16.5} size={6.5} anchor="start" mono weight={600}>
                {shown}
            </ArtText>
            <g data-move="deal">
                {[28, 132].map((x) => (
                    <g key={x}>
                        <ArtSheet x={x} y={36} w={48} h={56} r={6} />
                        <rect x={x + 7} y={43} width={34} height={18} rx={4} fill={INK.soft} />
                        <ArtLines x={x + 7} y={68} w={34} rows={[1, 0.8, 0.5]} gap={7} />
                    </g>
                ))}
            </g>
            <rect
                x={81}
                y={36}
                width={46}
                height={56}
                rx={6}
                fill="none"
                stroke={INK.hue}
                strokeWidth={1.4}
                strokeDasharray="4 4"
            />
            <ArtText x={104} y={65} size={24} fill={INK.hue} weight={750} move="pop">
                ?
            </ArtText>
            <g data-move="search">
                <path d="M124 80 L134 91" stroke={INK.ink} strokeWidth={5} strokeLinecap="round" />
                <circle
                    cx={114}
                    cy={69}
                    r={14}
                    fill={INK.hue}
                    fillOpacity={0.14}
                    stroke={INK.ink}
                    strokeWidth={3}
                />
                <path
                    d="M105 66 A10 10 0 0 1 112 59.5"
                    fill="none"
                    stroke={INK.white}
                    strokeWidth={2}
                    strokeLinecap="round"
                />
            </g>
        </g>
    );
}

function StoppedScene() {
    return (
        <g>
            <ArtSheet x={12} y={8} w={114} h={92} r={10} />
            <Gear cx={50} cy={60} r={24} teeth={9} />
            <Gear cx={91} cy={39} r={17} teeth={7} />
            <Sparks>M75 66 l7 7 M82 60 l10 2 M71 73 l1 10</Sparks>
            <g data-move="pop">
                <ArtCross cx={118} cy={14} r={9} />
            </g>
            <g data-move="deal">
                <g>
                    <ArtSheet x={144} y={24} w={48} h={62} r={7} />
                    <ArtLines x={152} y={34} w={32} rows={[0.6, 1, 0.8, 1]} gap={8} />
                </g>
            </g>
            <ArtPill cx={168} cy={76} text="Saved" size={7} fill={INK.green} />
            <ArtCheck cx={190} cy={26} r={8} />
        </g>
    );
}

function UnpluggedScene() {
    return (
        <g strokeLinecap="round">
            <g data-move="plug">
                <path d="M-6 86 C22 96 12 54 44 54" fill="none" stroke={INK.ink} strokeWidth={4} />
                <path d="M82 45 H94 M82 63 H94" stroke={INK.night} strokeWidth={4.5} />
                <rect x={42} y={34} width={40} height={40} rx={10} fill={INK.hue} />
                <path
                    d="M54 46 V62 M62 46 V62"
                    stroke={INK.white}
                    strokeWidth={2.5}
                    opacity={0.7}
                />
            </g>
            <Sparks>M108 32 l-4 -9 M116 28 l1 -10 M108 76 l-4 9 M116 80 l1 10</Sparks>
            <path d="M166 54 C192 54 184 20 216 26" fill="none" stroke={INK.ink} strokeWidth={4} />
            <ArtSheet x={124} y={28} w={44} h={52} r={10} />
            <path d="M125 45 H137 M125 63 H137" stroke={INK.ink} strokeWidth={5} />
            <g data-move="blink">
                <circle cx={154} cy={54} r={4} fill={INK.red} />
            </g>
        </g>
    );
}

function UpdatedScene() {
    return (
        <g>
            <g opacity={0.5}>
                <ArtSheet x={22} y={24} w={56} h={64} r={7} />
                <ArtLines x={31} y={36} w={38} rows={[0.6, 1, 0.8, 1, 0.5]} gap={9} />
            </g>
            <g data-move="travel">
                <circle cx={88} cy={56} r={3} fill={INK.hue} />
                <circle cx={98} cy={56} r={3} fill={INK.hue} />
            </g>
            <ArtSheet x={128} y={16} w={62} h={74} r={8} />
            <rect x={137} y={25} width={44} height={20} rx={4} fill={INK.soft} />
            <ArtLines x={137} y={54} w={44} rows={[1, 0.8, 1, 0.5]} gap={8} />
            <ArtPill cx={186} cy={18} text="New" size={8} />
        </g>
    );
}

const SCENES: Record<PageStateScene, (address: string) => ReactNode> = {
    missing: (address) => <MissingScene address={address} />,
    stopped: () => <StoppedScene />,
    unplugged: () => <UnpluggedScene />,
    updated: () => <UpdatedScene />,
};

export function PageStateArt({ scene, address = '' }: { scene: PageStateScene; address?: string }) {
    return (
        <ArtStage hue={SCENE_HUES[scene]} size="hero" surface="bare" play>
            <svg
                viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
                className="h-auto w-[min(340px,94%)] overflow-visible"
            >
                {SCENES[scene](address)}
            </svg>
        </ArtStage>
    );
}
