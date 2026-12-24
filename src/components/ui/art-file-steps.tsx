import {
    ArtArrow,
    ArtCheck,
    ArtFile,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

function Bar({ x, y, w, fill = INK.line }: { x: number; y: number; w: number; fill?: string }) {
    return <rect x={x} y={y} width={w} height={6} rx={3} fill={fill} />;
}

function Row({
    x,
    y,
    w,
    tone = INK.hue,
    ticked,
}: {
    x: number;
    y: number;
    w: number;
    tone?: string;
    ticked?: boolean;
}) {
    return (
        <g>
            {ticked === undefined ? null : (
                <rect
                    x={x}
                    y={y - 5}
                    width={10}
                    height={10}
                    rx={2.5}
                    fill={ticked ? INK.hue : INK.sheet}
                    stroke={ticked ? INK.hue : INK.edge}
                />
            )}
            <rect
                x={x + (ticked === undefined ? 0 : 16)}
                y={y - 5}
                width={10}
                height={10}
                rx={2}
                fill={tone}
                opacity={0.3}
            />
            <Bar x={x + (ticked === undefined ? 16 : 32)} y={y - 3} w={w} />
        </g>
    );
}

function DropFilesScene() {
    return (
        <g>
            <rect
                x={70}
                y={92}
                width={180}
                height={86}
                rx={14}
                fill={INK.soft}
                stroke={INK.hue}
                strokeDasharray="6 5"
            />
            <ArtText x={160} y={150} size={9} fill={INK.ink} opacity={0.6}>
                Drop files or a folder
            </ArtText>
            <g data-move="deal">
                <g>
                    <ArtFile x={92} y={18} label="PDF" />
                </g>
                <g>
                    <ArtFile x={138} y={30} label="JPG" tone={INK.green} />
                </g>
                <g>
                    <ArtFile x={184} y={14} label="ZIP" tone={INK.amber} />
                </g>
            </g>
        </g>
    );
}

function ArchiveOpenScene() {
    return (
        <g>
            <ArtFile x={28} y={56} w={62} h={78} label="ZIP" tone={INK.amber} />
            <ArtArrow x1={100} y1={96} x2={126} y2={96} bend={-10} />
            <ArtSheet x={134} y={28} w={160} h={136} r={12} />
            <g data-move="deal">
                {[54, 78, 102, 126, 150].map((y, index) => (
                    <g key={y}>
                        <Row
                            x={150}
                            y={y}
                            w={[96, 70, 84, 60, 78][index]}
                            tone={index % 2 ? INK.green : INK.hue}
                        />
                    </g>
                ))}
            </g>
        </g>
    );
}

function PickFilesScene() {
    return (
        <g>
            <ArtSheet x={60} y={24} w={200} h={146} r={12} />
            <g data-move="deal">
                {[48, 74, 100, 126, 152].map((y, index) => (
                    <g key={y}>
                        <Row
                            x={78}
                            y={y}
                            w={[110, 84, 120, 70, 96][index]}
                            ticked={index !== 1 && index !== 3}
                        />
                    </g>
                ))}
            </g>
            <g data-move="pop">
                <ArtPill cx={240} cy={24} text="3 selected" fill={INK.hue} />
            </g>
        </g>
    );
}

function Folder({ x, y, w = 70, h = 52 }: { x: number; y: number; w?: number; h?: number }) {
    return (
        <g>
            <path
                d={`M${x} ${y + 6} q0 -6 6 -6 h${w * 0.32} l8 8 h${w - w * 0.32 - 14} q6 0 6 6 v${h - 14} q0 6 -6 6 h${-(w - 12)} q-6 0 -6 -6 Z`}
                fill={INK.amber}
                opacity={0.85}
            />
            <rect x={x} y={y + 14} width={w} height={h - 14} rx={6} fill={INK.amber} />
        </g>
    );
}

function ExtractScene() {
    return (
        <g>
            <ArtFile x={24} y={60} w={62} h={78} label="ZIP" tone={INK.amber} />
            <g data-move="travel">
                <ArtFile x={112} y={70} w={34} h={42} label="TXT" />
            </g>
            <ArtArrow x1={150} y1={98} x2={196} y2={98} bend={-12} />
            <g data-move="pop">
                <Folder x={206} y={66} w={90} h={66} />
            </g>
            <ArtCheck cx={292} cy={140} r={9} />
        </g>
    );
}

function PackScene() {
    return (
        <g>
            <g data-move="deal">
                <g>
                    <ArtFile x={18} y={28} w={40} h={50} label="PDF" />
                </g>
                <g>
                    <ArtFile x={64} y={40} w={40} h={50} label="PNG" tone={INK.green} />
                </g>
                <g>
                    <ArtFile x={30} y={98} w={40} h={50} label="CSV" tone={INK.night} />
                </g>
                <g>
                    <ArtFile x={76} y={108} w={40} h={50} label="MP3" tone={INK.red} />
                </g>
            </g>
            <ArtArrow x1={128} y1={98} x2={180} y2={98} bend={-12} />
            <g data-move="pop">
                <ArtFile x={196} y={50} w={80} h={100} label="ZIP" tone={INK.amber} />
            </g>
        </g>
    );
}

function SizeBarsScene() {
    const rows: [string, number, string][] = [
        ['video.mp4', 1, INK.red],
        ['photos', 0.62, INK.hue],
        ['backup.zip', 0.4, INK.amber],
        ['notes', 0.14, INK.green],
    ];
    return (
        <g>
            <ArtSheet x={30} y={24} w={260} h={148} r={12} />
            <g data-move="bars">
                {rows.map(([name, share, tone], index) => (
                    <g key={name}>
                        <ArtText x={48} y={54 + index * 32} size={8.5} anchor="start" weight={650}>
                            {name}
                        </ArtText>
                        <rect
                            x={118}
                            y={49 + index * 32}
                            width={150 * share}
                            height={10}
                            rx={5}
                            fill={tone}
                        />
                    </g>
                ))}
            </g>
        </g>
    );
}

function RenameScene() {
    const names = ['IMG_2041.jpg', 'IMG_2042.jpg', 'IMG_2043.jpg'];
    return (
        <g>
            {names.map((name, index) => (
                <g key={name}>
                    <ArtSheet x={16} y={42 + index * 40} w={104} h={28} r={8} />
                    <ArtText x={68} y={56 + index * 40} size={8.5} mono>
                        {name}
                    </ArtText>
                </g>
            ))}
            <ArtArrow x1={128} y1={96} x2={168} y2={96} bend={-12} />
            <ArtPill cx={148} cy={30} text="{name}-{n}" mono fill={INK.mute} color={INK.ink} />
            <g data-move="deal">
                {['trip-1.jpg', 'trip-2.jpg', 'trip-3.jpg'].map((name, index) => (
                    <g key={name}>
                        <ArtSheet
                            x={178}
                            y={42 + index * 40}
                            w={112}
                            h={28}
                            r={8}
                            stroke={INK.hue}
                        />
                        <ArtText x={234} y={56 + index * 40} size={8.5} mono fill={INK.hue}>
                            {name}
                        </ArtText>
                    </g>
                ))}
            </g>
        </g>
    );
}

function DuplicatesScene() {
    return (
        <g>
            <ArtFile x={40} y={40} w={56} h={70} label="JPG" tone={INK.green} />
            <ArtFile x={226} y={40} w={56} h={70} label="JPG" tone={INK.green} />
            <ArtText x={68} y={128} size={8} mono>
                a/beach.jpg
            </ArtText>
            <ArtText x={254} y={128} size={8} mono>
                b/copy.jpg
            </ArtText>
            <path d="M104 76 h112" stroke={INK.hue} strokeWidth={1.6} strokeDasharray="4 4" />
            <g data-move="pop">
                <ArtPill cx={160} cy={76} text="same bytes" fill={INK.hue} />
            </g>
            <ArtPill cx={160} cy={160} text="2.4 MB twice" fill={INK.amber} color={INK.ink} />
        </g>
    );
}

function FolderTreeScene() {
    const rows: [number, string, string][] = [
        [0, 'project', '128'],
        [1, 'src', '96'],
        [2, 'components', '61'],
        [1, 'docs', '24'],
        [1, 'assets', '8'],
    ];
    return (
        <g>
            <ArtSheet x={50} y={20} w={220} h={156} r={12} />
            <g data-move="deal">
                {rows.map(([depth, name, count], index) => (
                    <g key={name}>
                        <rect
                            x={70 + depth * 18}
                            y={40 + index * 26}
                            width={12}
                            height={10}
                            rx={2}
                            fill={INK.amber}
                        />
                        <ArtText
                            x={88 + depth * 18}
                            y={45 + index * 26}
                            size={9}
                            anchor="start"
                            weight={600}
                        >
                            {name}
                        </ArtText>
                        <ArtText x={252} y={45 + index * 26} size={8.5} anchor="end" opacity={0.6}>
                            {count}
                        </ArtText>
                    </g>
                ))}
            </g>
        </g>
    );
}

const BYTES = [
    '89',
    '50',
    '4E',
    '47',
    '0D',
    '0A',
    '1A',
    '0A',
    '00',
    '00',
    '00',
    '0D',
    '49',
    '48',
    '44',
    '52',
];

function HexGridScene() {
    return (
        <g>
            <ArtSheet x={20} y={26} w={280} h={144} r={12} />
            {[0, 1, 2, 3].map((row) => (
                <g key={row}>
                    <ArtText x={54} y={56 + row * 30} size={8.5} mono opacity={0.5}>
                        {`000${row * 4}0`}
                    </ArtText>
                    {BYTES.slice(row * 4, row * 4 + 4).map((byte, col) => (
                        <ArtText
                            key={col}
                            x={104 + col * 28}
                            y={56 + row * 30}
                            size={10}
                            mono
                            weight={600}
                        >
                            {byte}
                        </ArtText>
                    ))}
                    <ArtText x={248} y={56 + row * 30} size={10} mono opacity={0.55}>
                        {['.PNG', '....', '....', 'IHDR'][row]}
                    </ArtText>
                </g>
            ))}
            <rect
                data-move="pulse"
                x={177}
                y={77}
                width={24}
                height={18}
                rx={4}
                fill={INK.hue}
                opacity={0.22}
            />
        </g>
    );
}

function MagicBytesScene() {
    return (
        <g>
            <ArtSheet x={20} y={62} w={176} h={48} r={10} />
            {BYTES.slice(0, 4).map((byte, index) => (
                <g key={byte}>
                    <rect
                        x={32 + index * 40}
                        y={74}
                        width={32}
                        height={24}
                        rx={5}
                        fill={INK.hue}
                        opacity={0.16}
                    />
                    <ArtText x={48 + index * 40} y={86} size={11} mono weight={700} fill={INK.hue}>
                        {byte}
                    </ArtText>
                </g>
            ))}
            <ArtArrow x1={204} y1={86} x2={232} y2={86} bend={-10} />
            <g data-move="pop">
                <ArtFile x={242} y={50} w={56} h={70} label="PNG" tone={INK.green} />
            </g>
        </g>
    );
}

function CompareScene() {
    return (
        <g>
            {[0, 1].map((side) => (
                <g key={side}>
                    <ArtSheet x={24 + side * 144} y={30} w={128} h={136} r={12} />
                    <ArtText x={88 + side * 144} y={48} size={9} weight={700}>
                        {side ? 'B' : 'A'}
                    </ArtText>
                    {[72, 96, 120, 144].map((y, index) => (
                        <g key={y}>
                            {index === 2 ? (
                                <rect
                                    data-move="pulse"
                                    x={34 + side * 144}
                                    y={y - 10}
                                    width={108}
                                    height={16}
                                    rx={4}
                                    fill={INK.red}
                                    opacity={0.18}
                                />
                            ) : null}
                            <ArtText x={88 + side * 144} y={y} size={9} mono>
                                {index === 2
                                    ? side
                                        ? '4E 41 0A'
                                        : '4E 47 0D'
                                    : ['89 50 4E', '0A 1A 0A', '', '49 48 44'][index]}
                            </ArtText>
                        </g>
                    ))}
                </g>
            ))}
        </g>
    );
}

function HashScene() {
    return (
        <g>
            <ArtFile x={26} y={56} w={62} h={78} label="ISO" tone={INK.night} />
            <ArtArrow x1={98} y1={96} x2={128} y2={96} bend={-10} />
            <g data-move="type">
                <ArtSheet x={136} y={72} w={158} h={48} r={10} />
                <ArtText x={215} y={90} size={9} mono weight={600}>
                    9f86d081884c7d65
                </ArtText>
                <ArtText x={215} y={104} size={9} mono weight={600} opacity={0.6}>
                    9a2feaa0c55ad015
                </ArtText>
            </g>
            <ArtPill cx={215} cy={56} text="SHA-256" fill={INK.hue} />
            <ArtCheck cx={290} cy={130} r={9} />
        </g>
    );
}

function Lock({ x, y, open }: { x: number; y: number; open?: boolean }) {
    return (
        <g>
            <path
                d={
                    open
                        ? `M${x + 6} ${y} v-10 a10 10 0 0 1 20 0`
                        : `M${x + 6} ${y} v-8 a10 10 0 0 1 20 0 v8`
                }
                fill="none"
                stroke={INK.ink}
                strokeWidth={3}
            />
            <rect x={x} y={y} width={32} height={26} rx={6} fill={INK.hue} />
            <circle cx={x + 16} cy={y + 12} r={3} fill={INK.white} />
        </g>
    );
}

function EncryptScene() {
    return (
        <g>
            <ArtFile x={24} y={58} w={58} h={74} label="PDF" />
            <ArtArrow x1={90} y1={96} x2={124} y2={96} bend={-10} />
            <g data-move="pop">
                <Lock x={134} y={86} />
            </g>
            <ArtArrow x1={176} y1={96} x2={210} y2={96} bend={-10} />
            <ArtFile x={222} y={58} w={62} h={78} label=".enc" tone={INK.night}>
                <g>
                    {[0, 1, 2].map((row) => (
                        <ArtText key={row} x={253} y={82 + row * 11} size={7} mono opacity={0.5}>
                            {['a9 f1 0c', '7e 22 d4', 'c0 5b 9e'][row]}
                        </ArtText>
                    ))}
                </g>
            </ArtFile>
        </g>
    );
}

function DecryptScene() {
    return (
        <g>
            <ArtFile x={22} y={58} w={62} h={78} label=".enc" tone={INK.night} />
            <g data-move="pop">
                <g transform="translate(100 82)">
                    <circle cx={10} cy={14} r={9} fill="none" stroke={INK.amber} strokeWidth={4} />
                    <path
                        d="M19 14 h26 v8 M36 14 v6"
                        fill="none"
                        stroke={INK.amber}
                        strokeWidth={4}
                        strokeLinecap="round"
                    />
                </g>
            </g>
            <ArtArrow x1={156} y1={96} x2={196} y2={96} bend={-10} />
            <ArtFile x={210} y={58} w={62} h={78} label="PDF" />
            <ArtCheck cx={282} cy={140} r={9} />
        </g>
    );
}

function InspectScene() {
    const fields = ['Type', 'Size', 'Modified', 'Entropy'];
    return (
        <g>
            <ArtFile x={30} y={46} w={70} h={88} label="DOCX" />
            <g data-move="drift">
                <circle
                    cx={90}
                    cy={78}
                    r={22}
                    fill={INK.white}
                    fillOpacity={0.35}
                    stroke={INK.ink}
                    strokeWidth={3}
                />
                <path d="M106 94 l18 18" stroke={INK.ink} strokeWidth={5} strokeLinecap="round" />
            </g>
            <ArtSheet x={150} y={30} w={144} h={136} r={12} />
            <g data-move="deal">
                {fields.map((field, index) => (
                    <g key={field}>
                        <ArtText
                            x={166}
                            y={56 + index * 28}
                            size={8.5}
                            anchor="start"
                            opacity={0.6}
                        >
                            {field}
                        </ArtText>
                        <Bar
                            x={222}
                            y={53 + index * 28}
                            w={[52, 38, 46, 30][index]}
                            fill={INK.hue}
                        />
                    </g>
                ))}
            </g>
        </g>
    );
}

function FileDownloadScene() {
    return (
        <g>
            <ArtFile x={128} y={18} w={64} h={80} label="FILE" />
            <g data-move="travel">
                <path
                    d="M160 108 v34 M148 130 l12 12 l12 -12"
                    fill="none"
                    stroke={INK.hue}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </g>
            <path
                d="M96 150 v18 q0 6 6 6 h116 q6 0 6 -6 v-18"
                fill="none"
                stroke={INK.ink}
                strokeWidth={3}
                strokeLinecap="round"
            />
            <ArtCheck cx={236} cy={150} r={9} />
        </g>
    );
}

function ReportScene() {
    return (
        <g>
            <ArtSheet x={30} y={30} w={140} h={136} r={12} />
            {[54, 74, 94, 114, 134].map((y, index) => (
                <Bar key={y} x={48} y={y} w={[90, 70, 100, 60, 84][index]} />
            ))}
            <ArtArrow x1={178} y1={98} x2={204} y2={98} bend={-10} />
            <g data-move="deal">
                <g>
                    <ArtFile x={214} y={30} w={40} h={50} label="TXT" />
                </g>
                <g>
                    <ArtFile x={250} y={72} w={40} h={50} label="JSON" tone={INK.green} />
                </g>
                <g>
                    <ArtFile x={214} y={114} w={40} h={50} label="CSV" tone={INK.night} />
                </g>
            </g>
        </g>
    );
}

export {
    ArchiveOpenScene,
    CompareScene,
    DecryptScene,
    DropFilesScene,
    DuplicatesScene,
    EncryptScene,
    ExtractScene,
    FileDownloadScene,
    Folder,
    FolderTreeScene,
    HashScene,
    HexGridScene,
    InspectScene,
    Lock,
    MagicBytesScene,
    PackScene,
    PickFilesScene,
    RenameScene,
    ReportScene,
    SizeBarsScene,
};
