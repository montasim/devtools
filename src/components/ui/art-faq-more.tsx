import {
    ArtArrow,
    ArtCheck,
    ArtCross,
    ArtFrame,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

function Bar({ x, y, w, fill = INK.line }: { x: number; y: number; w: number; fill?: string }) {
    return <rect x={x} y={y} width={w} height={7} rx={3.5} fill={fill} />;
}

function CopyAnswer() {
    return (
        <g>
            <ArtSheet x={30} y={34} w={120} h={96} r={10} />
            <ArtText x={90} y={82} size={22} weight={900}>
                𝐇𝐢
            </ArtText>
            <ArtArrow x1={158} y1={82} x2={186} y2={82} bend={-10} />
            <g data-move="deal">
                <g>
                    <ArtSheet x={194} y={30} w={84} h={30} r={8} />
                    <ArtText x={236} y={45} size={12} weight={900}>
                        𝐇𝐢
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={194} y={68} w={84} h={30} r={8} />
                    <ArtText x={236} y={83} size={12} weight={900}>
                        𝐇𝐢
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={194} y={106} w={84} h={30} r={8} />
                    <ArtText x={236} y={121} size={12} weight={900}>
                        𝐇𝐢
                    </ArtText>
                </g>
            </g>
            <ArtCheck cx={280} cy={146} r={8} />
        </g>
    );
}

function UnicodeAnswer() {
    return (
        <g>
            <ArtSheet x={34} y={36} w={104} h={92} r={10} />
            <ArtText x={86} y={74} size={22} weight={900}>
                𝐀𝐁𝐂
            </ArtText>
            <ArtPill cx={86} cy={108} text="U+1D400" mono fill={INK.mute} color={INK.ink} />
            <ArtArrow x1={146} y1={82} x2={174} y2={82} bend={-10} />
            <ArtSheet x={182} y={36} w={104} h={92} r={10} />
            <g data-move="pop">
                {[0, 1, 2].map((index) => (
                    <rect
                        key={index}
                        x={200 + index * 24}
                        y={62}
                        width={18}
                        height={24}
                        rx={2}
                        fill="none"
                        stroke={INK.ink}
                        strokeWidth={1.5}
                    />
                ))}
            </g>
            <ArtCross cx={284} cy={38} r={8} />
            <ArtText x={234} y={110} size={8.5} fill={INK.ink}>
                no font for it
            </ArtText>
        </g>
    );
}

function LimitsAnswer() {
    return (
        <g>
            <ArtSheet x={40} y={30} w={220} h={110} r={12} />
            <Bar x={60} y={50} w={176} />
            <Bar x={60} y={66} w={160} />
            <Bar x={60} y={82} w={180} />
            <rect x={60} y={98} width={120} height={7} rx={3.5} fill={INK.red} opacity={0.35} />
            <g data-move="bars">
                <rect x={60} y={118} width={180} height={8} rx={4} fill={INK.mute} />
                <rect x={60} y={118} width={168} height={8} rx={4} fill={INK.amber} />
            </g>
            <g data-move="pop">
                <ArtPill cx={238} cy={30} text="−12" fill={INK.red} />
            </g>
        </g>
    );
}

function EmojiAnswer() {
    return (
        <g>
            <ArtSheet x={50} y={40} w={200} h={90} r={12} />
            <ArtText x={96} y={86} size={30}>
                👋
            </ArtText>
            <ArtText x={150} y={86} size={14} weight={700}>
                =
            </ArtText>
            <g data-move="pop">
                <ArtPill cx={200} cy={86} text="counted too" fill={INK.hue} />
            </g>
        </g>
    );
}

function ThreadNumbersAnswer() {
    return (
        <g data-move="deal">
            {['1/3', '2/3', '3/3'].map((label, index) => (
                <g key={label}>
                    <ArtSheet x={40 + index * 76} y={40 + index * 14} w={68} h={86} r={10} />
                    <Bar x={50 + index * 76} y={58 + index * 14} w={46} />
                    <Bar x={50 + index * 76} y={72 + index * 14} w={36} />
                    <ArtPill
                        cx={74 + index * 76}
                        cy={108 + index * 14}
                        text={label}
                        fill={INK.hue}
                    />
                </g>
            ))}
        </g>
    );
}

function HashtagRulesAnswer() {
    return (
        <g>
            <g data-move="deal">
                <g>
                    <ArtPill cx={90} cy={50} text="#summer" fill={INK.green} />
                </g>
                <g>
                    <ArtPill cx={90} cy={84} text="#road trip" fill={INK.red} />
                </g>
                <g>
                    <ArtPill cx={90} cy={118} text="#summer" fill={INK.mute} color={INK.ink} />
                </g>
            </g>
            <ArtArrow x1={140} y1={84} x2={170} y2={84} bend={-10} />
            <g data-move="pop">
                <ArtPill cx={216} cy={66} text="#summer" fill={INK.green} />
                <ArtPill cx={216} cy={100} text="#roadtrip" fill={INK.green} />
            </g>
            <ArtCheck cx={268} cy={134} r={9} />
        </g>
    );
}

function LineBreakAnswer() {
    return (
        <g>
            <ArtSheet x={36} y={30} w={108} h={110} r={10} />
            <Bar x={50} y={48} w={80} />
            <Bar x={50} y={84} w={70} />
            <Bar x={50} y={120} w={76} />
            <ArtCross cx={142} cy={32} r={8} />
            <ArtArrow x1={152} y1={84} x2={176} y2={84} bend={-10} />
            <ArtSheet x={184} y={30} w={108} h={110} r={10} />
            <g data-move="type">
                <Bar x={198} y={48} w={80} />
                <Bar x={198} y={84} w={70} />
                <Bar x={198} y={120} w={76} />
            </g>
            <ArtText x={282} y={68} size={12} weight={700} fill={INK.hue}>
                ¶
            </ArtText>
            <ArtText x={282} y={104} size={12} weight={700} fill={INK.hue}>
                ¶
            </ArtText>
            <ArtCheck cx={290} cy={32} r={8} />
        </g>
    );
}

function PlatformsAnswer() {
    const rows: [string, string][] = [
        ['X', INK.night],
        ['Instagram', '#d6409f'],
        ['LinkedIn', '#0a66c2'],
        ['Threads', INK.night],
    ];
    return (
        <g data-move="deal">
            {rows.map(([name, tone], index) => (
                <g key={name}>
                    <ArtSheet x={70} y={22 + index * 32} w={160} h={26} r={8} />
                    <circle cx={86} cy={35 + index * 32} r={6} fill={tone} />
                    <ArtText x={98} y={35 + index * 32} size={9} anchor="start" weight={650}>
                        {name}
                    </ArtText>
                    <rect
                        x={170}
                        y={32 + index * 32}
                        width={46}
                        height={6}
                        rx={3}
                        fill={INK.line}
                    />
                </g>
            ))}
        </g>
    );
}

function TransparencyAnswer({ uid }: { uid: string }) {
    return (
        <g>
            <defs>
                <pattern id={`${uid}-check`} width="10" height="10" patternUnits="userSpaceOnUse">
                    <rect width="10" height="10" fill={INK.sheet} />
                    <rect width="5" height="5" fill={INK.mute} />
                    <rect x="5" y="5" width="5" height="5" fill={INK.mute} />
                </pattern>
            </defs>
            <rect x={46} y={24} width={100} height={110} rx={6} fill={`url(#${uid}-check)`} />
            <circle data-move="pop" cx={96} cy={79} r={38} fill={INK.hue} />
            <ArtPill cx={96} cy={150} text="PNG · WebP" fill={INK.green} />
            <rect
                x={170}
                y={24}
                width={100}
                height={110}
                rx={6}
                fill={INK.white}
                stroke={INK.edge}
            />
            <circle cx={220} cy={79} r={38} fill={INK.hue} />
            <ArtPill cx={220} cy={150} text="JPEG" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function SafeAreaAnswer({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={40} y={14} w={220} h={124} r={6}>
                <ArtPicture uid={`${uid}-p`} w={220} h={124} />
                <rect x={0} y={0} width={220} height={124} fill={INK.night} opacity={0.3} />
            </ArtFrame>
            <rect
                data-move="resolve"
                x={86}
                y={44}
                width={128}
                height={62}
                rx={4}
                fill="none"
                stroke={INK.white}
                strokeWidth={1.8}
                strokeDasharray="5 4"
            />
            <rect x={106} y={64} width={88} height={9} rx={4.5} fill={INK.white} />
            <rect x={118} y={80} width={64} height={6} rx={3} fill={INK.white} opacity={0.7} />
            <ArtPill cx={150} cy={156} text="Safe area" fill={INK.hue} />
        </g>
    );
}

function AvatarAnswer({ uid }: { uid: string }) {
    return (
        <g>
            <ArtFrame uid={uid} x={30} y={22} w={240} h={84} r={6}>
                <ArtPicture uid={`${uid}-p`} w={240} h={84} />
            </ArtFrame>
            <rect x={130} y={48} width={110} height={9} rx={4.5} fill={INK.white} />
            <g data-move="pop">
                <circle cx={82} cy={108} r={32} fill={INK.sheet} stroke={INK.edge} />
                <circle cx={82} cy={100} r={11} fill={INK.mute} />
                <path d="M62 128a20 16 0 0 1 40 0" fill={INK.mute} />
            </g>
            <circle
                cx={82}
                cy={108}
                r={38}
                fill="none"
                stroke={INK.hue}
                strokeWidth={1.6}
                strokeDasharray="4 4"
            />
            <ArtCheck cx={256} cy={124} r={9} />
        </g>
    );
}

function NumbersAnswer() {
    return (
        <g>
            <ArtSheet x={50} y={40} w={200} h={80} r={12} />
            <ArtText x={112} y={82} size={28} weight={900}>
                𝐀𝐁
            </ArtText>
            <g data-move="pulse">
                <ArtText x={192} y={82} size={28} weight={400} fill={INK.hue}>
                    12
                </ArtText>
            </g>
            <rect
                x={168}
                y={60}
                width={48}
                height={44}
                rx={8}
                fill="none"
                stroke={INK.hue}
                strokeDasharray="4 3"
            />
            <ArtPill cx={192} cy={140} text="stays as typed" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function ScreenReaderAnswer() {
    return (
        <g>
            <ArtSheet x={30} y={44} w={110} h={72} r={12} />
            <ArtText x={85} y={82} size={22} weight={900}>
                𝐇𝐞𝐲
            </ArtText>
            <g transform="translate(160 62)">
                <path d="M0 10h10l14-12v44L10 30H0z" fill={INK.hue} />
                <g data-move="pulse">
                    <path
                        d="M32 6a16 16 0 0 1 0 28"
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                    />
                </g>
            </g>
            <g data-move="deal">
                <g>
                    <ArtPill cx={244} cy={58} text="bold H" fill={INK.mute} color={INK.ink} />
                </g>
                <g>
                    <ArtPill cx={244} cy={82} text="bold e" fill={INK.mute} color={INK.ink} />
                </g>
                <g>
                    <ArtPill cx={244} cy={106} text="bold y" fill={INK.mute} color={INK.ink} />
                </g>
            </g>
        </g>
    );
}

function PlainBackAnswer() {
    return (
        <g>
            <ArtSheet x={28} y={44} w={104} h={76} r={12} />
            <ArtText x={80} y={83} size={26} weight={900}>
                𝓗𝓲
            </ArtText>
            <ArtArrow x1={140} y1={82} x2={168} y2={82} bend={-10} />
            <g data-move="pop">
                <ArtSheet x={176} y={44} w={104} h={76} r={12} />
                <ArtText x={228} y={83} size={26} weight={500}>
                    Hi
                </ArtText>
            </g>
            <ArtCheck cx={278} cy={120} r={9} />
        </g>
    );
}

function DedupeAnswer() {
    return (
        <g>
            <g data-move="deal">
                <g>
                    <ArtPill cx={86} cy={50} text="#Food" fill={INK.hue} />
                </g>
                <g>
                    <ArtPill cx={86} cy={82} text="#food" fill={INK.mute} color={INK.ink} />
                </g>
                <g>
                    <ArtPill cx={86} cy={114} text="#FOOD" fill={INK.mute} color={INK.ink} />
                </g>
            </g>
            <ArtArrow x1={130} y1={82} x2={170} y2={82} bend={-10} />
            <g data-move="pop">
                <ArtPill cx={214} cy={82} text="#Food" fill={INK.hue} />
            </g>
            <ArtCheck cx={256} cy={104} r={9} />
        </g>
    );
}

const MORE_FAQ_SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    copy: CopyAnswer,
    unicode: UnicodeAnswer,
    limits: LimitsAnswer,
    emoji: EmojiAnswer,
    'thread-numbers': ThreadNumbersAnswer,
    'hashtag-rules': HashtagRulesAnswer,
    'line-break': LineBreakAnswer,
    platforms: PlatformsAnswer,
    transparency: TransparencyAnswer,
    'safe-area': SafeAreaAnswer,
    avatar: AvatarAnswer,
    numbers: NumbersAnswer,
    'screen-reader': ScreenReaderAnswer,
    'plain-back': PlainBackAnswer,
    dedupe: DedupeAnswer,
};

export { MORE_FAQ_SCENES };
