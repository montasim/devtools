import {
    ArtArrow,
    ArtCheck,
    ArtFile,
    ArtFrame,
    ArtPicture,
    ArtPill,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';
import {
    ArchiveOpenScene,
    CompareScene,
    DecryptScene,
    DropFilesScene,
    DuplicatesScene,
    EncryptScene,
    ExtractScene,
    FileDownloadScene,
    FolderTreeScene,
    HashScene,
    HexGridScene,
    InspectScene,
    MagicBytesScene,
    PackScene,
    PickFilesScene,
    RenameScene,
    ReportScene,
    SizeBarsScene,
} from '@/components/ui/art-file-steps';
import {
    CaptionStripScene,
    MemeTextScene,
    ProfileCropScene,
    ResizeScene,
} from '@/components/ui/art-image-steps';
import {
    CopyScene,
    CountScene,
    HashtagsScene,
    LineBreaksScene,
    PasteScene,
    SplitScene,
    TransformScene,
} from '@/components/ui/art-text-steps';

const VIEW = { w: 320, h: 196 };
const POST = { x: 118, y: 22, s: 150 };

function PostCard({ uid, children }: { uid: string; children: React.ReactNode }) {
    return (
        <g>
            <ArtSheet x={POST.x - 8} y={POST.y - 8} w={POST.s + 16} h={POST.s + 28} r={12} />
            <circle cx={POST.x + 4} cy={POST.y + POST.s + 9} r={3.5} fill={INK.hue} />
            <rect
                x={POST.x + 12}
                y={POST.y + POST.s + 7}
                width={40}
                height={4}
                rx={2}
                fill={INK.line}
            />
            <ArtFrame uid={uid} x={POST.x} y={POST.y} w={POST.s} h={POST.s} r={6} lift={false}>
                {children}
            </ArtFrame>
        </g>
    );
}

function Headline({ dark }: { dark?: boolean }) {
    const fill = dark ? INK.night : INK.white;
    return (
        <g data-move="type">
            <rect x={14} y={70} width={104} height={13} rx={3} fill={fill} />
            <rect x={14} y={89} width={78} height={13} rx={3} fill={fill} />
            <rect x={14} y={112} width={92} height={6} rx={3} fill={fill} opacity={0.75} />
        </g>
    );
}

function AddPhoto({ uid }: { uid: string }) {
    return (
        <g>
            <g data-move="deal">
                <g>
                    <ArtFile x={22} y={60} w={52} h={66} label="JPG">
                        <rect x={30} y={74} width={36} height={24} rx={3} fill={INK.soft} />
                        <circle cx={58} cy={81} r={3.5} fill={INK.amber} />
                    </ArtFile>
                </g>
            </g>
            <ArtArrow x1={80} y1={94} x2={108} y2={94} bend={10} />
            <PostCard uid={uid}>
                <rect width={POST.s} height={POST.s} fill={INK.mute} />
                <g data-move="resolve">
                    <ArtPicture uid={`${uid}-p`} w={POST.s} h={POST.s} />
                </g>
            </PostCard>
            <g data-move="travel" style={{ '--travel': '34px' } as React.CSSProperties}>
                <circle cx={78} cy={94} r={3} fill={INK.hue} />
            </g>
        </g>
    );
}

function WriteText({ uid }: { uid: string }) {
    return (
        <g>
            <PostCard uid={uid}>
                <ArtPicture uid={`${uid}-p`} w={POST.s} h={POST.s} />
                <rect width={POST.s} height={POST.s} fill={INK.night} opacity={0.38} />
                <Headline />
                <rect
                    data-move="blink"
                    x={96}
                    y={89}
                    width={2.5}
                    height={13}
                    rx={1}
                    fill={INK.white}
                />
            </PostCard>
            <g data-move="pop">
                <ArtPill cx={POST.x + POST.s - 26} cy={POST.y + 16} text="NEW" fill={INK.red} />
            </g>
            <g data-move="deal">
                <g>
                    <ArtSheet x={18} y={52} w={84} h={24} r={7} />
                    <ArtText x={28} y={64} size={9} anchor="start">
                        Headline
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={18} y={84} w={84} h={24} r={7} />
                    <ArtText x={28} y={96} size={9} anchor="start" opacity={0.55}>
                        Subtitle
                    </ArtText>
                </g>
                <g>
                    <ArtSheet x={18} y={116} w={84} h={24} r={7} />
                    <ArtText x={28} y={128} size={9} anchor="start">
                        Badge
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

function StyleIt({ uid }: { uid: string }) {
    const swatches = ['#5b5bd6', '#e5484d', '#22a06b', '#f5b83d'];
    return (
        <g>
            <defs>
                <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#5b5bd6" />
                    <stop offset="1" stopColor="#e5484d" />
                </linearGradient>
                <pattern id={`${uid}-dots`} width="12" height="12" patternUnits="userSpaceOnUse">
                    <circle cx="6" cy="6" r="1.6" fill="#ffffff" opacity="0.35" />
                </pattern>
            </defs>
            <PostCard uid={uid}>
                <rect width={POST.s} height={POST.s} fill={`url(#${uid}-g)`} />
                <rect
                    data-move="resolve"
                    width={POST.s}
                    height={POST.s}
                    fill={`url(#${uid}-dots)`}
                />
                <rect
                    data-move="pop"
                    x={8}
                    y={62}
                    width={118}
                    height={62}
                    rx={8}
                    fill={INK.white}
                    opacity={0.9}
                />
                <Headline dark />
            </PostCard>
            <g data-move="deal">
                {swatches.map((color, index) => (
                    <g key={color}>
                        <circle
                            cx={34 + (index % 2) * 30}
                            cy={58 + Math.floor(index / 2) * 30}
                            r={11}
                            fill={color}
                            stroke={INK.sheet}
                            strokeWidth={3}
                        />
                    </g>
                ))}
                <g>
                    <ArtSheet x={20} y={120} w={58} h={26} r={8} />
                    <ArtText x={49} y={133} size={12} weight={750}>
                        Aa
                    </ArtText>
                </g>
            </g>
        </g>
    );
}

function Download({ uid }: { uid: string }) {
    const files = [
        { label: 'PNG', tone: INK.hue },
        { label: 'JPEG', tone: INK.amber },
        { label: 'WEBP', tone: INK.green },
    ];
    return (
        <g>
            <g data-move="tighten">
                <ArtFrame uid={uid} x={20} y={42} w={104} h={104} r={6}>
                    <ArtPicture uid={`${uid}-p`} w={104} h={104} />
                    <rect width={104} height={104} fill={INK.night} opacity={0.3} />
                    <rect x={10} y={46} width={70} height={9} rx={2} fill={INK.white} />
                    <rect x={10} y={60} width={52} height={9} rx={2} fill={INK.white} />
                </ArtFrame>
            </g>
            <ArtArrow x1={132} y1={94} x2={160} y2={94} bend={-10} />
            <g data-move="deal">
                {files.map((file, index) => (
                    <g key={file.label}>
                        <ArtFile
                            x={170 + index * 46}
                            y={58 + (index % 2) * 10}
                            w={40}
                            h={52}
                            label={file.label}
                            tone={file.tone}
                        />
                    </g>
                ))}
            </g>
            <ArtCheck cx={292} cy={140} r={9} />
            <ArtText x={232} y={150} size={8.5} fill={INK.ink}>
                1080 × 1080
            </ArtText>
        </g>
    );
}

const SCENES: Record<string, (props: { uid: string }) => React.JSX.Element> = {
    'add-photo': AddPhoto,
    'write-text': WriteText,
    style: StyleIt,
    download: Download,
    paste: PasteScene,
    transform: TransformScene,
    copy: CopyScene,
    count: CountScene,
    split: SplitScene,
    hashtags: HashtagsScene,
    'line-breaks': LineBreaksScene,
    resize: ResizeScene,
    'profile-crop': ProfileCropScene,
    'meme-text': MemeTextScene,
    'caption-strip': CaptionStripScene,
    'drop-files': DropFilesScene,
    'archive-open': ArchiveOpenScene,
    'pick-files': PickFilesScene,
    extract: ExtractScene,
    pack: PackScene,
    'size-bars': SizeBarsScene,
    rename: RenameScene,
    duplicates: DuplicatesScene,
    'folder-tree': FolderTreeScene,
    'hex-grid': HexGridScene,
    'magic-bytes': MagicBytesScene,
    compare: CompareScene,
    hash: HashScene,
    encrypt: EncryptScene,
    decrypt: DecryptScene,
    inspect: InspectScene,
    report: ReportScene,
    'file-download': FileDownloadScene,
};

const STEP_SCENES = Object.keys(SCENES);

function StepArt({ kind, uid }: { kind: string; uid: string }) {
    const Scene = SCENES[kind] ?? PasteScene;
    return (
        <svg
            viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
            className="h-[144px] w-auto max-w-full overflow-visible"
        >
            <Scene uid={`${uid}-${kind}`} />
        </svg>
    );
}

export { STEP_SCENES, StepArt };
