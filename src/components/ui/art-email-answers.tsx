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
    ArtCross,
    ArtLines,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

const NIGHT = '#64748b';

function OtherAppsAnswer() {
    return (
        <g>
            <MailWindow x={14} y={26} w={130} h={104} title="Gmail">
                <MailSignature x={24} y={68} />
            </MailWindow>
            <MailWindow x={156} y={26} w={130} h={104} title="Outlook">
                <MailSignature x={166} y={68} fill={NIGHT} square />
            </MailWindow>
            <ArtCheck cx={142} cy={28} r={9} />
            <ArtText x={79} y={148} size={10}>
                Round photo
            </ArtText>
            <ArtText x={221} y={148} size={10}>
                Square photo
            </ArtText>
        </g>
    );
}

function PhotoLinkAnswer() {
    return (
        <g>
            <circle cx={56} cy={72} r={32} fill={INK.sheet} stroke={INK.hue} strokeWidth={2} />
            <g fill="none" stroke={INK.hue} strokeWidth={1.6}>
                <ellipse cx={56} cy={72} rx={14} ry={32} />
                <path d="M24 72 H88 M29 56 H83 M29 88 H83" />
            </g>
            <MailAvatar cx={80} cy={98} r={14} />
            <ArtArrow x1={102} y1={72} x2={142} y2={72} />
            <MailWindow x={152} y={24} w={132} h={98} title="Your email">
                <MailSignature x={162} y={64} />
            </MailWindow>
            <ArtPill cx={150} cy={144} text="https://example.com/photo.jpg" size={8.5} />
        </g>
    );
}

function IconSourceAnswer() {
    return (
        <g>
            <ArtSheet x={26} y={36} w={92} h={76} r={11} />
            <ArtText x={72} y={56} size={11} weight={750}>
                DevTools
            </ArtText>
            <MailDots x={45} y={74} r={8} gap={19} />
            <ArtArrow x1={126} y1={74} x2={160} y2={74} dashed />
            <MailWindow x={170} y={22} w={106} h={104} title="Opened">
                <ArtLines x={182} y={58} w={82} rows={[1, 0.7]} gap={11} h={4} />
                <MailDots x={182} y={92} r={8} gap={20} />
            </MailWindow>
            <ArtText x={72} y={132} size={9.5} weight={600}>
                Loaded each time
            </ArtText>
        </g>
    );
}

function SignatureLimitAnswer() {
    return (
        <g>
            <ArtSheet x={46} y={14} w={208} h={82} r={11} />
            <MailSignature x={94} y={34} />
            <rect x={46} y={116} width={208} height={12} rx={6} fill={INK.mute} />
            <rect
                data-move="draw-x"
                x={46}
                y={116}
                width={96}
                height={12}
                rx={6}
                fill={INK.green}
            />
            <ArtText x={46} y={144} size={10} anchor="start">
                4,600
            </ArtText>
            <ArtText x={254} y={144} size={10} anchor="end">
                10,000 characters
            </ArtText>
        </g>
    );
}

function EightEmailsAnswer() {
    const groups: [string, number][] = [
        ['Job search', 6],
        ['Client work', 1],
        ['Meetings', 1],
    ];
    return (
        <g>
            {groups.map(([name, count], row) => (
                <g key={name}>
                    <ArtText x={22} y={34 + row * 50} size={10.5} anchor="start">
                        {name}
                    </ArtText>
                    <g data-move="deal">
                        {Array.from({ length: count }, (_, index) => (
                            <g key={index}>
                                <path
                                    d={`M${96 + index * 32} ${24 + row * 50} h25 v19 h-25 Z l12.5 10 l12.5 -10`}
                                    fill={INK.sheet}
                                    stroke={INK.hue}
                                    strokeWidth={1.8}
                                    strokeLinejoin="round"
                                />
                            </g>
                        ))}
                    </g>
                </g>
            ))}
        </g>
    );
}

function EditWordingAnswer() {
    return (
        <g>
            <MailWindow x={50} y={14} w={200} h={132} title="Your mail app">
                <ArtLines x={66} y={52} w={168} rows={[0.34, 1]} gap={14} h={5} />
                <rect x={64} y={80} width={106} height={14} rx={3} fill={INK.hue} opacity={0.22} />
                <ArtLines x={66} y={84.5} w={102} rows={[1]} h={5} fill={INK.hue} />
                <rect data-move="blink" x={172} y={79} width={2} height={16} fill={INK.ink} />
                <ArtLines x={66} y={106} w={168} rows={[0.9, 0.5]} gap={14} h={5} />
            </MailWindow>
            <g data-move="slide">
                <path
                    d="M186 124 l5 -15 l34 -34 l10 10 l-34 34 Z"
                    fill={INK.amber}
                    stroke={INK.ink}
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                />
                <path d="M219 81 l10 10" stroke={INK.ink} strokeWidth={1.8} />
            </g>
        </g>
    );
}

function BracketsAnswer() {
    return (
        <g>
            <ArtSheet x={20} y={34} w={106} h={86} r={11} />
            <ArtLines x={34} y={52} w={78} rows={[1]} h={4} />
            <MailBlank x={34} y={66} w={58} h={18} text="Topic" />
            <ArtLines x={34} y={98} w={78} rows={[0.7]} h={4} />
            <ArtArrow x1={134} y1={77} x2={164} y2={77} />
            <ArtSheet x={174} y={34} w={106} h={86} r={11} />
            <ArtLines x={188} y={52} w={78} rows={[1]} h={4} />
            <ArtText x={188} y={75.5} size={12} anchor="start" weight={700} move="pop">
                [Topic]
            </ArtText>
            <ArtLines x={188} y={98} w={78} rows={[0.7]} h={4} />
            <ArtText x={73} y={138} size={10}>
                Here
            </ArtText>
            <ArtText x={227} y={138} size={10}>
                After you copy
            </ArtText>
        </g>
    );
}

function YouSendAnswer() {
    return (
        <g>
            <ArtSheet x={16} y={46} w={88} h={62} r={11} />
            <ArtText x={60} y={68} size={11} weight={750}>
                DevTools
            </ArtText>
            <ArtText x={60} y={88} size={9} weight={550}>
                Never sends
            </ArtText>
            <ArtCross cx={102} cy={46} r={9} />
            <ArtArrow x1={112} y1={77} x2={142} y2={77} />
            <MailWindow x={152} y={20} w={132} h={116} title="Gmail draft">
                <ArtLines x={166} y={56} w={104} rows={[0.4, 1, 0.8]} gap={13} h={4} />
                <g data-move="click">
                    <ArtPill cx={191} cy={116} text="Send" size={11} />
                </g>
                <ArtText x={222} y={116.5} size={9} anchor="start" weight={600}>
                    You press it
                </ArtText>
            </MailWindow>
        </g>
    );
}

const EMAIL_FAQ_SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    'signature-apps': OtherAppsAnswer,
    'signature-photo': PhotoLinkAnswer,
    'signature-icons': IconSourceAnswer,
    'signature-limit': SignatureLimitAnswer,
    'email-eight': EightEmailsAnswer,
    'email-wording': EditWordingAnswer,
    'email-brackets': BracketsAnswer,
    'email-sender': YouSendAnswer,
};

export { EMAIL_FAQ_SCENES };
