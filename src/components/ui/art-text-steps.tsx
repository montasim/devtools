import { ArtArrow, ArtCheck, ArtPill, ArtSheet, ArtText, INK } from '@/components/ui/art-parts';

function TextCard({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
    return <ArtSheet x={x} y={y} w={w} h={h} r={12} />;
}

function Bar({ x, y, w, fill = INK.line }: { x: number; y: number; w: number; fill?: string }) {
    return <rect x={x} y={y} width={w} height={7} rx={3.5} fill={fill} />;
}

function PasteScene() {
    return (
        <g>
            <TextCard x={60} y={34} w={200} h={128} />
            <rect x={60} y={34} width={200} height={26} rx={12} fill={INK.soft} />
            <circle cx={76} cy={47} r={4} fill={INK.hue} />
            <rect x={86} y={44} width={44} height={6} rx={3} fill={INK.line} />
            <g data-move="type">
                <Bar x={78} y={76} w={150} />
                <Bar x={78} y={92} w={128} />
                <Bar x={78} y={108} w={140} />
                <Bar x={78} y={124} w={86} fill={INK.hue} />
            </g>
            <rect data-move="blink" x={168} y={121} width={2.5} height={13} rx={1} fill={INK.ink} />
            <g data-move="pop">
                <ArtPill cx={238} cy={34} text="Ctrl V" fill={INK.night} />
            </g>
        </g>
    );
}

function TransformScene() {
    return (
        <g>
            <TextCard x={22} y={56} w={104} h={84} />
            <ArtText x={74} y={98} size={30} weight={500}>
                Aa
            </ArtText>
            <ArtArrow x1={136} y1={98} x2={182} y2={98} bend={-14} />
            <g data-move="pop">
                <TextCard x={192} y={56} w={104} h={84} />
                <ArtText x={244} y={98} size={30} weight={900}>
                    𝐀𝐚
                </ArtText>
            </g>
            <g data-move="deal">
                <g>
                    <ArtPill
                        cx={208}
                        cy={162}
                        text="𝑨𝒂"
                        size={11}
                        fill={INK.mute}
                        color={INK.ink}
                    />
                </g>
                <g>
                    <ArtPill
                        cx={244}
                        cy={162}
                        text="𝓐𝓪"
                        size={11}
                        fill={INK.mute}
                        color={INK.ink}
                    />
                </g>
                <g>
                    <ArtPill
                        cx={280}
                        cy={162}
                        text="Ⓐⓐ"
                        size={11}
                        fill={INK.mute}
                        color={INK.ink}
                    />
                </g>
            </g>
        </g>
    );
}

function CopyScene() {
    return (
        <g>
            <TextCard x={30} y={48} w={140} h={100} />
            <Bar x={46} y={70} w={104} fill={INK.hue} />
            <Bar x={46} y={86} w={92} fill={INK.hue} />
            <Bar x={46} y={102} w={70} fill={INK.hue} />
            <ArtArrow x1={178} y1={98} x2={208} y2={98} bend={-10} />
            <g data-move="pop">
                <rect
                    x={218}
                    y={50}
                    width={80}
                    height={104}
                    rx={10}
                    fill={INK.sheet}
                    stroke={INK.edge}
                />
                <rect x={240} y={42} width={36} height={16} rx={5} fill={INK.hue} />
                <Bar x={232} y={76} w={52} />
                <Bar x={232} y={92} w={44} />
                <Bar x={232} y={108} w={34} />
            </g>
            <ArtCheck cx={292} cy={146} r={10} />
            <g data-move="click">
                <ArtPill cx={100} cy={168} text="Copy" fill={INK.hue} />
            </g>
        </g>
    );
}

function CountScene() {
    const rows: [string, number, string][] = [
        ['X', 0.9, INK.amber],
        ['Threads', 0.55, INK.green],
        ['LinkedIn', 0.22, INK.green],
    ];
    return (
        <g>
            <TextCard x={24} y={40} w={112} h={116} />
            <Bar x={38} y={60} w={84} />
            <Bar x={38} y={76} w={72} />
            <Bar x={38} y={92} w={80} />
            <Bar x={38} y={108} w={52} />
            <g data-move="pop">
                <ArtText x={80} y={138} size={14} weight={800} fill={INK.hue}>
                    248
                </ArtText>
            </g>
            <g data-move="bars">
                {rows.map(([name, share, tone], index) => (
                    <g key={name}>
                        <ArtText x={158} y={66 + index * 36} size={9} anchor="start" weight={650}>
                            {name}
                        </ArtText>
                        <rect
                            x={158}
                            y={74 + index * 36}
                            width={130}
                            height={8}
                            rx={4}
                            fill={INK.mute}
                        />
                        <rect
                            x={158}
                            y={74 + index * 36}
                            width={130 * share}
                            height={8}
                            rx={4}
                            fill={tone}
                        />
                    </g>
                ))}
            </g>
        </g>
    );
}

function SplitScene() {
    return (
        <g>
            <TextCard x={18} y={28} w={96} h={140} />
            {[48, 62, 76, 90, 104, 118, 132, 146].map((y, index) => (
                <Bar key={y} x={30} y={y} w={index % 3 === 2 ? 50 : 72} />
            ))}
            <ArtArrow x1={122} y1={98} x2={154} y2={98} bend={-10} />
            <g data-move="deal">
                {['1/3', '2/3', '3/3'].map((label, index) => (
                    <g key={label}>
                        <ArtSheet x={164} y={22 + index * 54} w={136} h={44} r={10} />
                        <Bar x={176} y={36 + index * 54} w={78} />
                        <Bar x={176} y={50 + index * 54} w={58} />
                        <ArtPill cx={280} cy={44 + index * 54} text={label} size={8} />
                    </g>
                ))}
            </g>
        </g>
    );
}

function HashtagsScene() {
    const tags = ['#design', '#travel', '#photo', '#summer'];
    return (
        <g>
            <TextCard x={22} y={50} w={120} h={96} />
            {['design', 'travel', 'photo', 'summer'].map((word, index) => (
                <ArtText
                    key={word}
                    x={40}
                    y={72 + index * 18}
                    size={10}
                    anchor="start"
                    opacity={0.7}
                >
                    {word}
                </ArtText>
            ))}
            <ArtArrow x1={150} y1={98} x2={178} y2={98} bend={-10} />
            <g data-move="deal">
                {tags.map((tag, index) => (
                    <g key={tag}>
                        <ArtPill
                            cx={index % 2 ? 268 : 216}
                            cy={74 + Math.floor(index / 2) * 30 + (index % 2) * 8}
                            text={tag}
                        />
                    </g>
                ))}
            </g>
            <g data-move="pop">
                <ArtCheck cx={292} cy={146} r={9} />
            </g>
        </g>
    );
}

function LineBreaksScene() {
    return (
        <g>
            <TextCard x={70} y={22} w={180} h={152} />
            <g data-move="type">
                <Bar x={90} y={40} w={136} />
                <Bar x={90} y={54} w={110} />
                <Bar x={90} y={96} w={140} />
                <Bar x={90} y={110} w={96} />
                <Bar x={90} y={152} w={120} />
            </g>
            <g data-move="pulse">
                <ArtText x={232} y={76} size={14} weight={700} fill={INK.hue}>
                    ¶
                </ArtText>
                <ArtText x={232} y={132} size={14} weight={700} fill={INK.hue}>
                    ¶
                </ArtText>
            </g>
            <rect x={90} y={73} width={140} height={6} rx={3} fill={INK.hue} opacity={0.14} />
            <rect x={90} y={129} width={140} height={6} rx={3} fill={INK.hue} opacity={0.14} />
        </g>
    );
}

function EmojiSearchScene() {
    const emojis = ['😀', '😄', '🥳', '😊', '🤗', '😍'];
    return (
        <g>
            <ArtSheet x={18} y={28} w={132} h={140} r={12} />
            <rect x={30} y={40} width={108} height={24} rx={8} fill={INK.soft} />
            <circle cx={43} cy={52} r={5} fill="none" stroke={INK.hue} strokeWidth={2} />
            <path d="M47 56 l5 5" stroke={INK.hue} strokeWidth={2} strokeLinecap="round" />
            <ArtText x={62} y={52} size={8.5} anchor="start" opacity={0.7}>
                smile
            </ArtText>
            <g data-move="deal">
                {emojis.map((emoji, index) => (
                    <text
                        key={emoji}
                        x={52 + (index % 3) * 34}
                        y={88 + Math.floor(index / 3) * 34}
                        fontSize={20}
                        textAnchor="middle"
                        dominantBaseline="central"
                    >
                        {emoji}
                    </text>
                ))}
            </g>
            <ArtArrow x1={162} y1={98} x2={194} y2={98} bend={-10} />
            <g data-move="pop">
                <ArtSheet x={202} y={44} w={98} h={108} r={12} />
                <text x={251} y={80} fontSize={34} textAnchor="middle" dominantBaseline="central">
                    😀
                </text>
                <ArtPill cx={251} cy={122} text="U+1F600" size={7.5} mono />
            </g>
        </g>
    );
}

function EmojiFilterScene() {
    const tones = ['#f3c29b', '#e6a477', '#c9825c', '#8f563f'];
    const results = ['😀', '🤩', '😎', '🥳', '😴', '🤔'];
    return (
        <g>
            <ArtSheet x={18} y={24} w={284} h={148} r={12} />
            <ArtText x={34} y={42} size={8.5} anchor="start" weight={700}>
                Category
            </ArtText>
            <ArtPill cx={82} cy={42} text="Smileys" size={7.5} />
            <ArtPill cx={145} cy={42} text="People" size={7.5} fill={INK.mute} color={INK.ink} />
            <ArtPill cx={214} cy={42} text="Nature" size={7.5} fill={INK.mute} color={INK.ink} />
            <ArtText x={34} y={72} size={8.5} anchor="start" weight={700}>
                Skin tone
            </ArtText>
            <g data-move="pop">
                {tones.map((tone, index) => (
                    <circle
                        key={tone}
                        cx={96 + index * 24}
                        cy={72}
                        r={8}
                        fill={tone}
                        stroke={index === 1 ? INK.hue : INK.edge}
                        strokeWidth={index === 1 ? 2.5 : 1}
                    />
                ))}
            </g>
            <g data-move="deal">
                {results.map((emoji, index) => (
                    <text
                        key={emoji}
                        x={58 + (index % 6) * 38}
                        y={120}
                        fontSize={22}
                        textAnchor="middle"
                        dominantBaseline="central"
                    >
                        {emoji}
                    </text>
                ))}
            </g>
            <rect x={32} y={146} width={246} height={7} rx={3.5} fill={INK.soft} />
            <rect x={32} y={146} width={126} height={7} rx={3.5} fill={INK.hue} />
        </g>
    );
}

function EmojiDetailsScene() {
    return (
        <g>
            <g data-move="pop">
                <ArtSheet x={22} y={32} w={112} h={128} r={12} />
                <text x={78} y={78} fontSize={42} textAnchor="middle" dominantBaseline="central">
                    🥳
                </text>
                <ArtPill cx={78} cy={126} text="party face" size={7.5} fill={INK.hue} />
            </g>
            <ArtArrow x1={148} y1={96} x2={180} y2={96} bend={-8} />
            <ArtSheet x={190} y={28} w={112} h={136} r={12} />
            <ArtText x={206} y={50} size={8} anchor="start" weight={700}>
                Details
            </ArtText>
            <rect x={206} y={64} width={80} height={6} rx={3} fill={INK.line} />
            <ArtText x={206} y={86} size={8} anchor="start" opacity={0.7}>
                U+1F973
            </ArtText>
            <ArtText x={206} y={108} size={8} anchor="start" opacity={0.7}>
                Smileys &amp; Emotion
            </ArtText>
            <ArtPill cx={246} cy={138} text="UTF-8" size={7.5} fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function EmojiCopyScene() {
    return (
        <g>
            <g data-move="pop">
                <ArtSheet x={20} y={38} w={112} h={112} r={12} />
                <text x={76} y={84} fontSize={38} textAnchor="middle" dominantBaseline="central">
                    🌿
                </text>
                <ArtText x={76} y={124} size={8} fill={INK.hue} weight={700}>
                    U+1F33F
                </ArtText>
            </g>
            <ArtArrow x1={148} y1={94} x2={182} y2={94} bend={-10} />
            <g data-move="click">
                <ArtSheet x={194} y={52} w={90} h={72} r={12} />
                <rect x={220} y={42} width={38} height={18} rx={5} fill={INK.hue} />
                <ArtText x={239} y={51} size={7} fill={INK.white} weight={700}>
                    COPY
                </ArtText>
                <ArtText x={239} y={88} size={9} weight={700}>
                    🌿
                </ArtText>
            </g>
            <ArtCheck cx={272} cy={146} r={10} />
        </g>
    );
}

export {
    CopyScene,
    CountScene,
    EmojiCopyScene,
    EmojiDetailsScene,
    EmojiFilterScene,
    EmojiSearchScene,
    HashtagsScene,
    LineBreaksScene,
    PasteScene,
    SplitScene,
    TransformScene,
};
