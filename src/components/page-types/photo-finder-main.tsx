import { UserSearch01Icon } from '@hugeicons/core-free-icons';
import { useMemo } from 'react';

import { FoundOutlines, ImageStage } from '@/components/ui/image-stage';
import { StageSteps } from '@/components/ui/stage-steps';
import { NoMatch } from '@/components/ui/launcher';
import { Canvas, Thumb, ThumbGrid, ThumbSkeletons } from '@/components/ui/workspace';
import { useBlobUrls } from '@/hooks/use-blob-urls';
import { useSourcePicture } from '@/hooks/use-source-picture';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import type { PersonMatch } from '@/tools/images/person-finder';

const MOST_WAITING = 12;
const COLUMNS: Record<WorkspaceSize, number> = { phone: 2, tablet: 3, desktop: 4 };

export function PhotoFinderMain({
    matches,
    waiting = 0,
    open,
    size,
    onOpen,
    onFit,
}: {
    matches: PersonMatch[];
    waiting?: number;
    open?: PersonMatch;
    size: WorkspaceSize;
    onOpen: (match: PersonMatch) => void;
    onFit: (percent: number) => void;
}) {
    const thumbs = useMemo(() => matches.map(({ thumb, file }) => thumb ?? file), [matches]);
    const urls = useBlobUrls(thumbs);
    const picture = useSourcePicture(open?.file, Boolean(open));
    const pictures = useMemo(() => (picture ? [picture.blob] : []), [picture]);
    const [url] = useBlobUrls(pictures);
    const at = open ? matches.indexOf(open) : -1;
    const [before, after] = [matches[at - 1], matches[at + 1]];
    if (open)
        return (
            <StageSteps
                previous="Previous photo"
                next="Next photo"
                onPrevious={before && (() => onOpen(before))}
                onNext={after && (() => onOpen(after))}
            >
                <ImageStage
                    url={(picture && url) ?? urls[at]}
                    name={open.path}
                    width={open.width}
                    height={open.height}
                    onFit={onFit}
                >
                    <FoundOutlines things={[{ box: open.box }]} />
                </ImageStage>
            </StageSteps>
        );
    if (waiting)
        return (
            <Canvas align="top">
                <ThumbGrid columns={COLUMNS[size]} gap="md">
                    <ThumbSkeletons count={Math.min(waiting, MOST_WAITING)} />
                </ThumbGrid>
            </Canvas>
        );
    if (!matches.length)
        return (
            <NoMatch
                icon={UserSearch01Icon}
                title="No photos of this person"
                detail="Lower the strictness, or use a clearer photo that shows their face from the front."
            />
        );
    return (
        <Canvas align="top">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {matches.map((match, index) => (
                    <Thumb
                        key={match.path}
                        index={index}
                        caption={match.path}
                        look={{
                            image: urls[index] ?? 'data:,',
                            mark: { ...match.box, ratio: match.width / match.height },
                        }}
                        onSelect={() => onOpen(match)}
                    />
                ))}
            </ThumbGrid>
        </Canvas>
    );
}
