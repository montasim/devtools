import type { CSSProperties } from 'react';

import {
    ArtArrow,
    ArtCheck,
    ArtCross,
    ArtFile,
    ArtFrame,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

const VIEW = { w: 300, h: 170 };

function SizeScene({ uid }: { uid: string }) {
    return (
        <g>
            <rect
                data-move="resolve"
                x={96}
                y={18}
                width={108}
                height={135}
                rx={6}
                fill="none"
                stroke={INK.hue}
                strokeDasharray="4 4"
                opacity={0.45}
            />
            <ArtFrame uid={uid} x={96} y={30} w={108} h={108} r={6}>
                <ArtPicture uid={`${uid}-p`} w={108} h={108} />
            </ArtFrame>
            <ArtArrow x1={96} y1={150} x2={204} y2={150} />
            <ArtArrow x1={204} y1={150} x2={96} y2={150} />
            <ArtText x={150} y={162} size={9} weight={750}>
                1080
            </ArtText>
            <ArtArrow x1={218} y1={30} x2={218} y2={138} />
            <ArtArrow x1={218} y1={138} x2={218} y2={30} />
            <ArtText x={240} y={84} size={9} weight={750}>
                1080
            </ArtText>
            <ArtPill cx={62} cy={40} text="4:5 · 1350" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function PrivacyScene({ uid }: { uid: string }) {
    return (
        <g>
            <ArtSheet x={70} y={26} w={128} h={92} r={10} />
            <ArtFrame uid={uid} x={80} y={36} w={108} h={64} r={5} lift={false}>
                <ArtPicture uid={`${uid}-p`} w={108} h={64} />
            </ArtFrame>
            <rect x={56} y={118} width={156} height={10} rx={5} fill={INK.edge} />
            <g data-move="pop">
                <circle cx={134} cy={68} r={16} fill={INK.hue} />
                <rect x={126} y={66} width={16} height={12} rx={3} fill={INK.white} />
                <path
                    d="M129 66 v-4 a5 5 0 0 1 10 0 v4"
                    fill="none"
                    stroke={INK.white}
                    strokeWidth={2.2}
                />
            </g>
            <ArtArrow x1={206} y1={60} x2={244} y2={42} dashed bend={6} color={INK.mute} />
            <path
                d="M246 50 a10 10 0 0 1 4 -19 a13 13 0 0 1 25 4 a8 8 0 0 1 -1 15 Z"
                fill={INK.sheet}
                stroke={INK.edge}
            />
            <g data-move="pop">
                <ArtCross cx={268} cy={52} r={8} />
            </g>
            <ArtText x={134} y={146} size={9} fill={INK.ink}>
                Drawn on this device
            </ArtText>
        </g>
    );
}

function PhotoScene({ uid }: { uid: string }) {
    const files = [
        { label: 'JPG', tone: INK.hue },
        { label: 'PNG', tone: INK.amber },
        { label: 'WEBP', tone: INK.green },
    ];
    return (
        <g>
            <g data-move="deal">
                {files.map((file, index) => (
                    <g key={file.label}>
                        <ArtFile
                            x={14 + index * 30}
                            y={30 + index * 14}
                            w={44}
                            h={56}
                            label={file.label}
                            tone={file.tone}
                        />
                    </g>
                ))}
            </g>
            <ArtArrow x1={120} y1={92} x2={152} y2={92} bend={10} />
            <ArtFrame uid={uid} x={162} y={36} w={100} h={100} r={6}>
                <ArtPicture uid={`${uid}-p`} w={100} h={100} />
            </ArtFrame>
            <ArtPill cx={212} cy={150} text="Up to 30 MB" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function TextScene({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={40} y={30} w={100} h={100} r={6}>
                <rect width={100} height={100} fill={INK.hue} opacity={0.85} />
                <rect x={8} y={36} width={120} height={11} rx={3} fill={INK.white} />
                <rect x={8} y={52} width={110} height={11} rx={3} fill={INK.white} />
            </ArtFrame>
            <ArtCross cx={138} cy={36} r={8} />
            <ArtArrow x1={150} y1={80} x2={178} y2={80} bend={8} />
            <ArtFrame uid={`${uid}-b`} x={188} y={30} w={100} h={100} r={6}>
                <rect width={100} height={100} fill={INK.hue} opacity={0.85} />
                <g data-move="tighten">
                    <rect x={10} y={38} width={80} height={8} rx={2} fill={INK.white} />
                    <rect x={10} y={50} width={74} height={8} rx={2} fill={INK.white} />
                    <rect x={10} y={62} width={52} height={8} rx={2} fill={INK.white} />
                </g>
            </ArtFrame>
            <ArtCheck cx={286} cy={36} r={8} />
            <ArtText x={164} y={150} size={9} fill={INK.ink}>
                Made smaller to fit
            </ArtText>
        </g>
    );
}

function SoftScene({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={34} y={44} w={56} h={56} r={5}>
                <ArtPicture uid={`${uid}-a`} w={56} h={56} />
            </ArtFrame>
            <ArtText x={62} y={116} size={8.5} fill={INK.ink}>
                600 px
            </ArtText>
            <ArtArrow x1={100} y1={72} x2={140} y2={72} bend={10} />
            <ArtPill cx={120} cy={50} text="2.0×" fill={INK.amber} />
            <g data-move="grow">
                <ArtFrame uid={`${uid}-f`} x={152} y={20} w={116} h={116} r={6}>
                    <ArtPicture uid={`${uid}-b`} w={116} h={116} blurBack />
                </ArtFrame>
            </g>
            <ArtText x={210} y={152} size={8.5} fill={INK.ink}>
                1080 px · may look soft
            </ArtText>
        </g>
    );
}

function RoundScene({ uid }: { uid: string }) {
    return (
        <g>
            <defs>
                <pattern id={`${uid}-check`} width="10" height="10" patternUnits="userSpaceOnUse">
                    <rect width="10" height="10" fill={INK.sheet} />
                    <rect width="5" height="5" fill={INK.mute} />
                    <rect x="5" y="5" width="5" height="5" fill={INK.mute} />
                </pattern>
                <clipPath id={`${uid}-round`}>
                    <circle cx={60} cy={60} r={58} />
                </clipPath>
            </defs>
            <rect x={40} y={22} width={120} height={120} rx={6} fill={`url(#${uid}-check)`} />
            <g transform="translate(40 22)">
                <g data-move="tighten" clipPath={`url(#${uid}-round)`}>
                    <ArtPicture uid={`${uid}-p`} w={120} h={120} person />
                </g>
            </g>
            <ArtPill cx={204} cy={58} text="PNG · WebP" fill={INK.green} />
            <ArtText x={204} y={76} size={8.5} fill={INK.ink}>
                see-through corners
            </ArtText>
            <ArtPill cx={204} cy={108} text="JPEG" fill={INK.mute} color={INK.ink} />
            <ArtText x={204} y={126} size={8.5} fill={INK.ink}>
                corners filled white
            </ArtText>
        </g>
    );
}

function SaveScene() {
    return (
        <g>
            <ArtSheet x={70} y={20} w={160} h={128} r={12} />
            <path d="M88 32 h14 v20 l-7 -5 l-7 5 Z" fill={INK.hue} />
            <ArtText x={110} y={42} size={9.5} anchor="start" weight={750}>
                Library
            </ArtText>
            <g data-move="deal">
                <g>
                    <ArtCheck cx={92} cy={72} r={7} />
                    <rect x={106} y={69} width={74} height={6} rx={3} fill={INK.line} />
                    <ArtText x={198} y={72} size={8} fill={INK.ink} anchor="start">
                        Text
                    </ArtText>
                </g>
                <g>
                    <ArtCheck cx={92} cy={96} r={7} />
                    <rect x={106} y={93} width={60} height={6} rx={3} fill={INK.line} />
                    <ArtText x={198} y={96} size={8} fill={INK.ink} anchor="start">
                        Settings
                    </ArtText>
                </g>
                <g>
                    <ArtCross cx={92} cy={122} r={7} fill={INK.mute} />
                    <rect
                        x={106}
                        y={112}
                        width={30}
                        height={22}
                        rx={4}
                        fill="none"
                        stroke={INK.line}
                        strokeDasharray="3 3"
                    />
                    <ArtText x={146} y={122} size={8} fill={INK.ink} anchor="start">
                        Photo stays here
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

const SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    size: SizeScene,
    privacy: PrivacyScene,
    photo: PhotoScene,
    text: TextScene,
    soft: SoftScene,
    round: RoundScene,
    save: SaveScene,
};

function FaqScene({ kind, uid }: { kind: string; uid: string }) {
    const Scene = SCENES[kind] ?? SizeScene;
    return (
        <svg
            viewBox={`0 -8 ${VIEW.w} ${VIEW.h + 16}`}
            style={{ '--travel': '20px' } as CSSProperties}
            className="h-[144px] w-auto max-w-full overflow-visible"
        >
            <Scene uid={`${uid}-${kind}`} />
        </svg>
    );
}

export { FaqScene };
