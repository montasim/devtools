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

function EmojiSearchAnswer() {
    return (
        <g>
            <ArtSheet x={24} y={34} w={272} h={122} r={12} />
            <rect x={40} y={48} width={94} height={24} rx={8} fill={INK.soft} />
            <circle cx={52} cy={60} r={5} fill="none" stroke={INK.hue} strokeWidth={2} />
            <path d="M56 64 l5 5" stroke={INK.hue} strokeWidth={2} strokeLinecap="round" />
            <ArtText x={72} y={60} size={8} anchor="start" opacity={0.7}>
                party
            </ArtText>
            <g data-move="deal">
                {['🥳', '🎉', '🎈', '✨', '😄'].map((emoji, index) => (
                    <text
                        key={emoji}
                        x={54 + index * 43}
                        y={112}
                        fontSize={22}
                        textAnchor="middle"
                        dominantBaseline="central"
                    >
                        {emoji}
                    </text>
                ))}
            </g>
            <ArtPill cx={238} cy={60} text="5 matches" size={7.5} fill={INK.hue} />
        </g>
    );
}

function EmojiCategoriesAnswer() {
    return (
        <g>
            <ArtSheet x={24} y={28} w={272} h={138} r={12} />
            <ArtText x={40} y={48} size={8} anchor="start" weight={700}>
                Category
            </ArtText>
            <ArtPill cx={88} cy={48} text="Smileys" size={7.5} />
            <ArtPill cx={154} cy={48} text="Animals" size={7.5} fill={INK.mute} color={INK.ink} />
            <ArtPill cx={224} cy={48} text="Food" size={7.5} fill={INK.mute} color={INK.ink} />
            <g data-move="deal">
                {[
                    ['😀', 'Smileys'],
                    ['🐼', 'Animals'],
                    ['🍕', 'Food'],
                    ['🚀', 'Travel'],
                ].map(([emoji, label], index) => (
                    <g key={label}>
                        <text
                            x={62 + index * 64}
                            y={94}
                            fontSize={24}
                            textAnchor="middle"
                            dominantBaseline="central"
                        >
                            {emoji}
                        </text>
                        <ArtText x={62 + index * 64} y={128} size={7.5} opacity={0.7}>
                            {label}
                        </ArtText>
                    </g>
                ))}
            </g>
        </g>
    );
}

function EmojiToneAnswer() {
    const tones = ['default', 'light', 'medium', 'dark'];
    const colors = ['#f5d0ad', '#efbd91', '#bd815c', '#6e412f'];
    return (
        <g>
            <ArtSheet x={32} y={34} w={256} h={126} r={12} />
            <ArtText x={52} y={54} size={8.5} anchor="start" weight={700}>
                Skin tone
            </ArtText>
            <g data-move="pop">
                {tones.map((tone, index) => (
                    <g key={tone}>
                        <circle
                            cx={70 + index * 46}
                            cy={82}
                            r={12}
                            fill={colors[index]}
                            stroke={index === 2 ? INK.hue : INK.edge}
                            strokeWidth={index === 2 ? 2.5 : 1}
                        />
                        <ArtText x={70 + index * 46} y={112} size={7}>
                            {tone}
                        </ArtText>
                    </g>
                ))}
            </g>
            <ArtArrow x1={88} y1={136} x2={232} y2={136} dashed />
            <ArtText x={160} y={150} size={8} fill={INK.hue} weight={700}>
                applied to people &amp; body
            </ArtText>
        </g>
    );
}

function EmojiCodeAnswer() {
    return (
        <g>
            <g data-move="pop">
                <ArtSheet x={28} y={32} w={108} h={128} r={12} />
                <text x={82} y={82} fontSize={42} textAnchor="middle" dominantBaseline="central">
                    🥳
                </text>
                <ArtText x={82} y={126} size={8} weight={700} fill={INK.hue}>
                    party face
                </ArtText>
            </g>
            <ArtArrow x1={152} y1={96} x2={182} y2={96} bend={-8} />
            <ArtSheet x={194} y={42} w={96} h={106} r={12} />
            <ArtText x={210} y={62} size={8} anchor="start" weight={700}>
                Reference
            </ArtText>
            <ArtPill cx={242} cy={88} text="U+1F973" size={7.5} mono />
            <ArtText x={242} y={116} size={8} opacity={0.7}>
                UTF-8 value
            </ArtText>
        </g>
    );
}

function EmojiLocalAnswer() {
    return (
        <g>
            <ArtSheet x={28} y={30} w={196} h={132} r={12} />
            <rect x={28} y={30} width={196} height={24} rx={12} fill={INK.soft} />
            <circle cx={44} cy={42} r={4} fill={INK.hue} />
            <rect x={56} y={39} width={52} height={6} rx={3} fill={INK.line} />
            <g data-move="pop">
                <circle cx={126} cy={94} r={20} fill={INK.hue} />
                <rect x={117} y={92} width={18} height={14} rx={3} fill={INK.white} />
                <path
                    d="M120 92 v-5 a6 6 0 0 1 12 0 v5"
                    fill="none"
                    stroke={INK.white}
                    strokeWidth={2.2}
                />
            </g>
            <ArtPill cx={126} cy={136} text="This device" size={7.5} fill={INK.hue} />
            <ArtArrow x1={236} y1={94} x2={274} y2={94} bend={-8} />
            <ArtCheck cx={286} cy={94} r={9} />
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
    'emoji-search-answer': EmojiSearchAnswer,
    'emoji-categories': EmojiCategoriesAnswer,
    'emoji-tone': EmojiToneAnswer,
    'emoji-code': EmojiCodeAnswer,
    'emoji-local': EmojiLocalAnswer,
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
