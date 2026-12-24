import { Folder, Lock } from '@/components/ui/art-file-steps';
import {
    ArtArrow,
    ArtCheck,
    ArtCross,
    ArtFile,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

function FilePrivacyAnswer() {
    return (
        <g>
            <ArtSheet x={70} y={26} w={128} h={92} r={10} />
            <rect x={80} y={36} width={108} height={64} rx={5} fill={INK.soft} />
            <ArtFile x={96} y={42} w={36} h={46} label="ZIP" tone={INK.amber} />
            <ArtFile x={140} y={46} w={36} h={46} label="PDF" />
            <rect x={56} y={118} width={156} height={10} rx={5} fill={INK.edge} />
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
                Read on this device
            </ArtText>
        </g>
    );
}

function BigFileAnswer() {
    return (
        <g>
            <ArtFile x={40} y={40} w={64} h={82} label="10 GB" tone={INK.night} />
            <ArtSheet x={128} y={58} w={150} h={46} r={10} />
            <rect x={142} y={76} width={122} height={10} rx={5} fill={INK.mute} />
            <rect data-move="bars" x={142} y={76} width={96} height={10} rx={5} fill={INK.hue} />
            <ArtText x={142} y={96} size={7.5} anchor="start" opacity={0.6}>
                read in parts
            </ArtText>
            <ArtPill cx={232} cy={136} text="up to the limit" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function FormatsAnswer() {
    const formats: [string, string][] = [
        ['ZIP', INK.amber],
        ['TAR', INK.hue],
        ['TAR.GZ', INK.green],
        ['GZ', INK.night],
    ];
    return (
        <g data-move="deal">
            {formats.map(([label, tone], index) => (
                <g key={label}>
                    <ArtFile
                        x={30 + index * 64}
                        y={40 + (index % 2) * 16}
                        w={52}
                        h={66}
                        label={label}
                        tone={tone}
                    />
                </g>
            ))}
        </g>
    );
}

function WrongExtensionAnswer() {
    return (
        <g>
            <ArtFile x={36} y={36} w={64} h={82} label="JPG" tone={INK.amber} />
            <ArtText x={68} y={136} size={8.5} mono>
                photo.jpg
            </ArtText>
            <ArtArrow x1={110} y1={78} x2={146} y2={78} bend={-10} />
            <ArtSheet x={154} y={56} w={120} h={44} r={10} />
            <ArtText x={214} y={78} size={11} mono weight={700} fill={INK.hue}>
                89 50 4E 47
            </ArtText>
            <g data-move="pop">
                <ArtPill cx={214} cy={124} text="really a PNG" fill={INK.green} />
            </g>
        </g>
    );
}

function PasswordLostAnswer() {
    return (
        <g>
            <ArtFile x={44} y={40} w={64} h={82} label=".enc" tone={INK.night} />
            <g transform="translate(150 62)" opacity={0.75}>
                <circle cx={12} cy={16} r={11} fill="none" stroke={INK.amber} strokeWidth={5} />
                <path
                    d="M23 16 h40 v10 M50 16 v8"
                    fill="none"
                    stroke={INK.amber}
                    strokeWidth={5}
                    strokeLinecap="round"
                />
            </g>
            <g data-move="pop">
                <ArtCross cx={240} cy={60} r={11} />
            </g>
            <ArtPill cx={196} cy={126} text="no way back in" fill={INK.red} />
        </g>
    );
}

function MatchAnswer() {
    return (
        <g>
            {[0, 1].map((row) => (
                <g key={row}>
                    <ArtSheet x={40} y={36 + row * 48} w={200} h={36} r={9} />
                    <ArtText x={56} y={54 + row * 48} size={8.5} anchor="start" opacity={0.6}>
                        {row ? 'Expected' : 'File'}
                    </ArtText>
                    <ArtText x={196} y={54 + row * 48} size={9.5} mono weight={650}>
                        9f86d0…b0f00a08
                    </ArtText>
                </g>
            ))}
            <g data-move="pop">
                <ArtCheck cx={262} cy={78} r={12} />
            </g>
            <ArtPill cx={140} cy={150} text="Match" fill={INK.green} />
        </g>
    );
}

function FilterAnswer() {
    return (
        <g>
            <ArtSheet x={50} y={18} w={200} h={30} r={15} />
            <circle cx={70} cy={33} r={5} fill="none" stroke={INK.ink} strokeWidth={1.6} />
            <path d="M74 37 l4 4" stroke={INK.ink} strokeWidth={1.6} strokeLinecap="round" />
            <g data-move="type">
                <ArtText x={86} y={33} size={10} anchor="start" mono>
                    .png
                </ArtText>
            </g>
            <ArtSheet x={50} y={60} w={200} h={96} r={12} />
            {[80, 104, 128].map((y, index) => (
                <g key={y} opacity={index === 1 ? 1 : 0.3}>
                    <rect x={66} y={y - 5} width={10} height={10} rx={2} fill={INK.green} />
                    <rect
                        x={84}
                        y={y - 3}
                        width={[110, 90, 120][index]}
                        height={6}
                        rx={3}
                        fill={index === 1 ? INK.hue : INK.line}
                    />
                </g>
            ))}
        </g>
    );
}

function NestedAnswer() {
    return (
        <g>
            <Folder x={36} y={44} w={92} h={74} />
            <g data-move="pop">
                <ArtFile x={60} y={62} w={42} h={52} label="ZIP" tone={INK.hue} />
            </g>
            <ArtArrow x1={138} y1={82} x2={170} y2={82} bend={-10} />
            <ArtSheet x={178} y={34} w={96} h={100} r={10} />
            {['docs/', 'docs/a.txt', 'img/b.png'].map((name, index) => (
                <ArtText
                    key={name}
                    x={190 + (index ? 8 : 0)}
                    y={60 + index * 24}
                    size={8.5}
                    anchor="start"
                    mono
                >
                    {name}
                </ArtText>
            ))}
        </g>
    );
}

function OffsetAnswer() {
    return (
        <g>
            <ArtSheet x={30} y={30} w={240} h={110} r={12} />
            {[0, 1, 2].map((row) => (
                <g key={row}>
                    <ArtText
                        x={66}
                        y={60 + row * 30}
                        size={9}
                        mono
                        opacity={row === 1 ? 1 : 0.5}
                        fill={row === 1 ? INK.hue : INK.ink}
                    >
                        {`0x00${row}0`}
                    </ArtText>
                    {[0, 1, 2, 3, 4].map((col) => (
                        <ArtText
                            key={col}
                            x={120 + col * 30}
                            y={60 + row * 30}
                            size={9.5}
                            mono
                            opacity={0.7}
                        >
                            {['4D', '5A', '90', '00', '03'][(col + row) % 5]}
                        </ArtText>
                    ))}
                </g>
            ))}
            <rect
                data-move="pulse"
                x={164}
                y={80}
                width={32}
                height={20}
                rx={4}
                fill={INK.hue}
                opacity={0.22}
            />
            <ArtPill cx={180} cy={156} text="Go to 0x0012" fill={INK.hue} />
        </g>
    );
}

function MemoryAnswer() {
    return (
        <g>
            <ArtSheet x={40} y={24} w={220} h={120} r={12} />
            <rect x={40} y={24} width={220} height={22} rx={12} fill={INK.soft} />
            {[0, 1, 2].map((dot) => (
                <circle key={dot} cx={56 + dot * 12} cy={35} r={3.5} fill={INK.line} />
            ))}
            <g data-move="deal">
                {[0, 1, 2, 3, 4].map((part) => (
                    <g key={part}>
                        <rect
                            x={62 + part * 38}
                            y={74}
                            width={30}
                            height={40}
                            rx={6}
                            fill={INK.hue}
                            opacity={0.25 + part * 0.15}
                        />
                    </g>
                ))}
            </g>
            <ArtPill cx={150} cy={158} text="one part at a time" fill={INK.mute} color={INK.ink} />
        </g>
    );
}

function FileSaveAnswer() {
    return (
        <g>
            <ArtSheet x={70} y={20} w={160} h={128} r={12} />
            <path d="M88 32 h14 v20 l-7 -5 l-7 5 Z" fill={INK.hue} />
            <ArtText x={110} y={42} size={9.5} anchor="start" weight={750}>
                Library
            </ArtText>
            <g data-move="deal">
                <g>
                    <ArtCheck cx={92} cy={76} r={7} />
                    <rect x={106} y={73} width={66} height={6} rx={3} fill={INK.line} />
                    <ArtText x={184} y={76} size={8} anchor="start">
                        Settings
                    </ArtText>
                </g>
                <g>
                    <ArtCross cx={92} cy={110} r={7} fill={INK.mute} />
                    <Lock x={106} y={100} />
                    <ArtText x={146} y={112} size={8} anchor="start">
                        Files stay here
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

const FILE_FAQ_SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    'big-file': BigFileAnswer,
    formats: FormatsAnswer,
    'wrong-extension': WrongExtensionAnswer,
    'password-lost': PasswordLostAnswer,
    match: MatchAnswer,
    filter: FilterAnswer,
    nested: NestedAnswer,
    offset: OffsetAnswer,
    memory: MemoryAnswer,
    'save-files': FileSaveAnswer,
    'privacy-files': FilePrivacyAnswer,
};

export { FILE_FAQ_SCENES };
