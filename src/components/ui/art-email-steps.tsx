import {
    MailAvatar,
    MailBlank,
    MailDots,
    MailSignature,
    MailWindow,
} from '@/components/ui/art-email';
import {
    ArtArrow,
    ArtCheck,
    ArtLines,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

const LATER = { animationDelay: '0.5s' };

function DetailsScene() {
    const rows = [
        ['Name', 'Ada Moreno'],
        ['Job title', 'Designer'],
        ['Email', 'ada@example.com'],
    ];
    return (
        <g>
            <ArtSheet x={50} y={24} w={220} h={146} r={12} />
            {rows.map(([label, value], index) => (
                <g key={label}>
                    <ArtText x={68} y={54 + index * 42} size={11} anchor="start" weight={600}>
                        {label}
                    </ArtText>
                    <rect
                        x={130}
                        y={40 + index * 42}
                        width={122}
                        height={28}
                        rx={6}
                        fill={INK.soft}
                        stroke={index === 2 ? INK.hue : INK.edge}
                        strokeWidth={index === 2 ? 1.6 : 1}
                    />
                    <ArtText
                        x={139}
                        y={54.5 + index * 42}
                        size={11}
                        anchor="start"
                        weight={600}
                        move="grow"
                    >
                        {value}
                    </ArtText>
                </g>
            ))}
            <rect data-move="blink" x={241} y={131} width={2} height={15} fill={INK.hue} />
        </g>
    );
}

function TemplatesScene() {
    const spots: [number, number][] = [
        [36, 20],
        [164, 20],
        [36, 104],
        [164, 104],
    ];
    return (
        <g>
            <g data-move="deal">
                {spots.map(([x, y]) => (
                    <g key={`${x}-${y}`}>
                        <ArtSheet x={x} y={y} w={120} h={72} r={9} />
                    </g>
                ))}
            </g>
            <MailAvatar cx={62} cy={54} r={16} />
            <ArtLines x={88} y={43} w={56} rows={[1, 0.7, 0.85]} gap={9} h={4} />
            <MailAvatar cx={224} cy={40} r={11} />
            <ArtLines x={198} y={60} w={52} rows={[1, 1]} gap={9} h={4} />
            <path
                d="M36 122 V113 q0 -9 9 -9 H147 q9 0 9 9 V122 Z"
                fill={INK.hue}
                data-move="draw-x"
            />
            <ArtLines x={50} y={134} w={88} rows={[0.8, 1, 0.5]} gap={10} h={4} />
            <rect x={176} y={116} width={4} height={48} rx={2} fill={INK.hue} />
            <ArtLines x={190} y={120} w={78} rows={[0.7, 1]} gap={10} h={4} />
            <MailDots x={190} y={146} r={6} gap={18} />
            <rect
                x={164}
                y={104}
                width={120}
                height={72}
                rx={9}
                fill="none"
                stroke={INK.hue}
                strokeWidth={2.4}
            />
            <ArtCheck cx={282} cy={106} r={10} />
        </g>
    );
}

function LookScene() {
    const colors = ['#2563eb', '#d6409f', '#ee6a1c', '#22a06b'];
    return (
        <g>
            <ArtSheet x={28} y={42} w={164} h={106} r={12} />
            <g transform="translate(42 60) scale(1.22)">
                <MailSignature x={0} y={6} fill="#d6409f" />
            </g>
            <ArtSheet x={210} y={24} w={84} h={146} r={12} />
            <g data-move="deal">
                {colors.map((color, index) => (
                    <g key={color}>
                        <circle
                            cx={236 + (index % 2) * 32}
                            cy={50 + Math.floor(index / 2) * 30}
                            r={10}
                            fill={color}
                        />
                    </g>
                ))}
            </g>
            <circle cx={268} cy={50} r={14} fill="none" stroke="#d6409f" strokeWidth={2} />
            <ArtText x={236} y={118} size={20} weight={750}>
                Aa
            </ArtText>
            <ArtText x={268} y={120} size={14} weight={500}>
                Aa
            </ArtText>
            <path d="M226 148 H278" stroke={INK.line} strokeWidth={4} strokeLinecap="round" />
            <g data-move="slide">
                <circle cx={250} cy={148} r={7} fill={INK.hue} />
            </g>
        </g>
    );
}

function PasteGmailScene() {
    return (
        <g>
            <MailWindow x={62} y={20} w={226} h={152} title="Gmail · Signature">
                <g transform="translate(80 54)">
                    <rect width={190} height={82} rx={7} fill="none" stroke={INK.edge} />
                    <g data-move="deal">
                        <g>
                            <g transform="translate(18 14) scale(1.25)">
                                <MailSignature x={0} y={0} />
                            </g>
                        </g>
                    </g>
                </g>
                <ArtText x={80} y={155} size={9} anchor="start" weight={550}>
                    Signature saved
                </ArtText>
                <ArtCheck cx={262} cy={154} r={9} />
            </MailWindow>
            <g data-move="click">
                <ArtPill cx={54} cy={76} text="Ctrl V" fill={INK.night} size={11} />
            </g>
            <ArtArrow x1={54} y1={92} x2={82} y2={112} bend={-10} />
        </g>
    );
}

function PickEmailScene() {
    const names = ['Applying', 'Thank you', 'Following up', 'Meeting'];
    return (
        <g>
            <g data-move="deal">
                {names.map((name, index) => {
                    const picked = index === 1;
                    return (
                        <g key={name}>
                            <ArtSheet
                                x={picked ? 58 : 70}
                                y={16 + index * 41}
                                w={picked ? 204 : 180}
                                h={33}
                                r={9}
                                stroke={picked ? INK.hue : INK.edge}
                            />
                            <path
                                d={`M${picked ? 74 : 84} ${26 + index * 41} h18 v13 h-18 Z l9 7 l9 -7`}
                                fill="none"
                                stroke={INK.hue}
                                strokeWidth={1.6}
                                strokeLinejoin="round"
                            />
                            <ArtText
                                x={picked ? 104 : 114}
                                y={33 + index * 41}
                                size={12}
                                anchor="start"
                                weight={picked ? 750 : 550}
                            >
                                {name}
                            </ArtText>
                        </g>
                    );
                })}
            </g>
            <ArtCheck cx={244} cy={73.5} r={9} />
        </g>
    );
}

function FillBlanksScene() {
    return (
        <g>
            <ArtSheet x={20} y={48} w={104} h={96} r={11} />
            <ArtText x={34} y={64} size={10} anchor="start" weight={600}>
                Recipient
            </ArtText>
            <rect x={34} y={73} width={76} height={22} rx={5} fill={INK.soft} stroke={INK.hue} />
            <ArtText x={42} y={84.5} size={11} anchor="start" weight={650} move="grow">
                Sam
            </ArtText>
            <rect data-move="blink" x={68} y={78} width={1.8} height={12} fill={INK.hue} />
            <ArtText x={34} y={107} size={10} anchor="start" weight={600}>
                Role
            </ArtText>
            <rect x={34} y={115} width={76} height={20} rx={5} fill={INK.soft} stroke={INK.edge} />
            <ArtArrow x1={130} y1={84} x2={158} y2={74} bend={6} />
            <ArtSheet x={166} y={28} w={134} h={138} r={11} />
            <ArtText x={182} y={63} size={12} anchor="start">
                Hi
            </ArtText>
            <g data-move="click">
                <MailBlank x={200} y={53} w={46} h={20} text="Sam" filled />
            </g>
            <ArtLines x={182} y={86} w={102} rows={[1, 0.8]} gap={11} h={4} />
            <MailBlank x={182} y={108} w={54} h={18} text="Role" />
            <ArtLines x={242} y={115} w={42} rows={[1]} h={4} />
            <ArtLines x={182} y={138} w={102} rows={[0.9, 0.5]} gap={11} h={4} />
        </g>
    );
}

function CheckTextScene() {
    return (
        <g>
            <MailWindow x={56} y={18} w={208} h={156} title="Subject: Designer at Northwind">
                <ArtLines x={74} y={56} w={172} rows={[0.3]} h={5} />
                <ArtLines x={74} y={74} w={172} rows={[1, 0.86]} gap={13} h={5} />
                <MailBlank x={74} y={102} w={92} h={19} text="First result" />
                <ArtLines x={174} y={109} w={72} rows={[1]} h={5} />
                <ArtLines x={74} y={134} w={172} rows={[0.92, 0.4]} gap={13} h={5} />
            </MailWindow>
            <g data-move="slide">
                <circle
                    cx={120}
                    cy={111}
                    r={36}
                    fill={INK.hue}
                    fillOpacity={0.1}
                    stroke={INK.ink}
                    strokeWidth={4}
                />
                <path
                    d="M147 137 L166 156"
                    stroke={INK.ink}
                    strokeWidth={7}
                    strokeLinecap="round"
                />
            </g>
        </g>
    );
}

function SendDraftScene() {
    return (
        <g>
            <MailWindow x={24} y={42} w={116} h={106} title="Thank you">
                <ArtLines x={38} y={78} w={88} rows={[0.4, 1, 0.8, 1, 0.5]} gap={12} h={4} />
            </MailWindow>
            <ArtArrow x1={148} y1={95} x2={180} y2={66} bend={8} />
            <ArtArrow x1={148} y1={101} x2={180} y2={132} bend={-8} />
            <g data-move="pop">
                <ArtSheet x={190} y={30} w={108} h={56} r={10} />
                <path
                    d="M204 46 h26 v20 h-26 Z M204 46 l13 11 l13 -11"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                />
                <ArtText x={240} y={56.5} size={11.5} anchor="start">
                    Draft
                </ArtText>
            </g>
            <g data-move="pop" style={LATER}>
                <ArtSheet x={190} y={108} w={108} h={56} r={10} />
                <rect
                    x={205}
                    y={124}
                    width={17}
                    height={21}
                    rx={3}
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={2.2}
                />
                <rect x={211} y={129} width={17} height={21} rx={3} fill={INK.hue} />
                <ArtText x={240} y={136.5} size={11.5} anchor="start">
                    Copy
                </ArtText>
            </g>
            <g data-move="click">
                <ArtCheck cx={296} cy={108} r={10} />
            </g>
        </g>
    );
}

const EMAIL_STEP_SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    'signature-details': DetailsScene,
    'signature-templates': TemplatesScene,
    'signature-look': LookScene,
    'signature-paste': PasteGmailScene,
    'email-pick': PickEmailScene,
    'email-fill': FillBlanksScene,
    'email-check': CheckTextScene,
    'email-send': SendDraftScene,
};

export { EMAIL_STEP_SCENES };
