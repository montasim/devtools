import { ReferenceGrid, ReferenceTile } from '@/components/ui/code';
import { Skeleton, SkeletonRegion, TextSkeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/language';

export type FirstTile = [code: string, title: string, detail: string];

const TILES = Array.from({ length: 32 }, (_, index) => index);
const TITLE_WIDTHS = ['55%', '70%', '45%', '62%'];
const DETAIL_WIDTHS = ['85%', '72%', '90%', '78%'];

function ReferenceTileSkeleton({ index }: { index: number }) {
    return (
        <span className="flex min-h-16 w-full min-w-0 items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
            <span className="flex h-8 min-w-[34px] items-center">
                <Skeleton shape="glyph" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex h-5 items-center">
                    <Skeleton width={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />
                </span>
                <span className="flex h-4 items-center">
                    <Skeleton width={DETAIL_WIDTHS[index % DETAIL_WIDTHS.length]} />
                </span>
            </span>
        </span>
    );
}

function ReferenceGridSkeleton({
    label,
    shown,
    tiles,
    glyph,
}: {
    label: string;
    shown: boolean;
    tiles?: FirstTile[];
    glyph?: boolean;
}) {
    return (
        <ReferenceGrid>
            {shown ? (
                <SkeletonRegion label={label}>
                    {tiles ? (
                        <Early>
                            {tiles.map(([code, title, detail], index) => (
                                <ReferenceTile
                                    key={index}
                                    code={code}
                                    title={title}
                                    detail={
                                        detail.trim() ||
                                        detail
                                            .split('\n')
                                            .map((_, line) => (
                                                <TextSkeleton
                                                    key={line}
                                                    width={
                                                        DETAIL_WIDTHS[
                                                            (index + line) % DETAIL_WIDTHS.length
                                                        ]
                                                    }
                                                />
                                            ))
                                    }
                                    index={Infinity}
                                    glyph={glyph}
                                    selected={index === 0}
                                />
                            ))}
                        </Early>
                    ) : (
                        TILES.map((index) => <ReferenceTileSkeleton key={index} index={index} />)
                    )}
                </SkeletonRegion>
            ) : null}
        </ReferenceGrid>
    );
}

function Early({ children }: { children: React.ReactNode }) {
    return (
        <div inert data-early className="contents">
            {t(children)}
        </div>
    );
}

function InspectorSectionSkeleton() {
    return (
        <div aria-hidden className="border-b border-border">
            <div className="flex h-[38px] items-center px-5">
                <Skeleton width="45%" />
            </div>
            <div className="grid gap-2 px-5 pb-3 text-sm">
                {['92%', '70%', '55%', '62%'].map((width) => (
                    <span key={width} className="flex h-5 items-center">
                        <Skeleton width={width} />
                    </span>
                ))}
            </div>
        </div>
    );
}

export { Early, InspectorSectionSkeleton, ReferenceGridSkeleton, ReferenceTileSkeleton };
