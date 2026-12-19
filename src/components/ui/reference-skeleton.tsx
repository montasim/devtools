import { ReferenceGrid } from '@/components/ui/code';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';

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

function ReferenceGridSkeleton({ label, shown }: { label: string; shown: boolean }) {
    return (
        <ReferenceGrid>
            {shown ? (
                <SkeletonRegion label={label}>
                    {TILES.map((index) => (
                        <ReferenceTileSkeleton key={index} index={index} />
                    ))}
                </SkeletonRegion>
            ) : null}
        </ReferenceGrid>
    );
}

function InspectorSectionSkeleton() {
    return (
        <div aria-hidden className="border-b border-border">
            <div className="flex h-[38px] items-center px-3.5">
                <Skeleton width="45%" />
            </div>
            <div className="grid gap-2 px-3.5 pb-3 text-sm">
                {['92%', '70%', '55%', '62%'].map((width) => (
                    <span key={width} className="flex h-5 items-center">
                        <Skeleton width={width} />
                    </span>
                ))}
            </div>
        </div>
    );
}

export { InspectorSectionSkeleton, ReferenceGridSkeleton, ReferenceTileSkeleton };
