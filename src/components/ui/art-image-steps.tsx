import {
    ArtArrow,
    ArtCheck,
    ArtFrame,
    ArtPicture,
    ArtPill,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

function ResizeScene({ uid }: { uid: string }) {
    const frames = [
        { x: 168, y: 24, w: 70, h: 70, label: '1:1' },
        { x: 248, y: 24, w: 50, h: 88, label: '9:16' },
        { x: 168, y: 112, w: 120, h: 62, label: '1.91:1' },
    ];
    return (
        <g>
            <ArtFrame uid={uid} x={20} y={46} w={112} h={104} r={6}>
                <ArtPicture uid={`${uid}-p`} w={112} h={104} />
            </ArtFrame>
            <ArtArrow x1={138} y1={98} x2={160} y2={98} bend={-8} />
            <g data-move="deal">
                {frames.map((frame, index) => (
                    <g key={frame.label}>
                        <ArtFrame
                            uid={`${uid}-${index}`}
                            x={frame.x}
                            y={frame.y}
                            w={frame.w}
                            h={frame.h}
                            r={5}
                        >
                            <ArtPicture uid={`${uid}-p${index}`} w={frame.w} h={frame.h} />
                        </ArtFrame>
                        <ArtPill
                            cx={frame.x + frame.w / 2}
                            cy={frame.y + frame.h - 10}
                            text={frame.label}
                            size={7.5}
                            fill={INK.night}
                        />
                    </g>
                ))}
            </g>
        </g>
    );
}

function ProfileCropScene({ uid }: { uid: string }) {
    return (
        <g>
            <defs>
                <clipPath id={`${uid}-circle`}>
                    <circle cx={60} cy={60} r={60} />
                </clipPath>
            </defs>
            <ArtFrame uid={uid} x={22} y={38} w={120} h={120} r={6}>
                <ArtPicture uid={`${uid}-a`} w={120} h={120} person />
            </ArtFrame>
            <circle
                cx={82}
                cy={98}
                r={50}
                fill="none"
                stroke={INK.white}
                strokeWidth={2}
                strokeDasharray="5 4"
            />
            <ArtArrow x1={152} y1={98} x2={182} y2={98} bend={-10} />
            <g data-move="pop" transform="translate(190 38)">
                <circle cx={60} cy={63} r={60} fill={INK.hue} opacity={0.16} />
                <g clipPath={`url(#${uid}-circle)`}>
                    <ArtPicture uid={`${uid}-b`} w={120} h={120} person />
                </g>
                <circle cx={60} cy={60} r={60} fill="none" stroke={INK.edge} />
            </g>
            <ArtCheck cx={296} cy={150} r={9} />
        </g>
    );
}

function MemeTextScene({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={80} y={16} w={160} h={164} r={6}>
                <ArtPicture uid={`${uid}-p`} w={160} h={164} person />
            </ArtFrame>
            <g data-move="type">
                <ArtText x={161.5} y={37.5} size={17} weight={900} fill={INK.night}>
                    WHEN IT WORKS
                </ArtText>
                <ArtText x={160} y={36} size={17} weight={900} fill={INK.white}>
                    WHEN IT WORKS
                </ArtText>
            </g>
            <g data-move="pop">
                <ArtText x={161.5} y={161.5} size={17} weight={900} fill={INK.night}>
                    FIRST TIME
                </ArtText>
                <ArtText x={160} y={160} size={17} weight={900} fill={INK.white}>
                    FIRST TIME
                </ArtText>
            </g>
        </g>
    );
}

function CaptionStripScene({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={80} y={14} w={160} h={170} r={6}>
                <ArtPicture uid={`${uid}-p`} w={160} h={120} />
                <g data-move="lift">
                    <rect y={120} width={160} height={50} fill={INK.sheet} />
                    <rect
                        x={16}
                        y={136}
                        width={118}
                        height={7}
                        rx={3.5}
                        fill={INK.ink}
                        opacity={0.8}
                    />
                    <rect x={16} y={150} width={84} height={7} rx={3.5} fill={INK.line} />
                </g>
            </ArtFrame>
            <g data-move="pop">
                <ArtPill cx={276} cy={150} text="Caption" />
            </g>
        </g>
    );
}

export { CaptionStripScene, MemeTextScene, ProfileCropScene, ResizeScene };
