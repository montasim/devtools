import {
    AreaMarker,
    BrushMarker,
    CompareSlider,
    FoundOutlines,
    ImageStage,
    PixelPicker,
} from '@/components/ui/image-stage';
import { useBlobUrls } from '@/hooks/use-blob-urls';
import type { ImageMarks } from '@/hooks/use-image-marks';
import type { FoundThing, MadeFile } from '@/tools/images/report';
import { useMemo } from 'react';

export function ImageToolStage({
    picture,
    under,
    slider,
    marks,
    things,
    picked,
    onFit,
}: {
    picture: MadeFile;
    under?: MadeFile;
    slider?: { position: number; onPosition: (position: number) => void };
    marks?: ImageMarks;
    things?: FoundThing[];
    picked?: number[];
    onFit?: (percent: number) => void;
}) {
    const blobs = useMemo(
        () => (under ? [under.blob, picture.blob] : [picture.blob]),
        [under, picture],
    );
    const [first, second] = useBlobUrls(blobs);
    return (
        <ImageStage
            url={first}
            name={under?.name ?? picture.name}
            width={picture.width}
            height={picture.height}
            onFit={onFit}
        >
            {slider ? (
                <CompareSlider
                    url={second}
                    name={picture.name}
                    position={slider.position}
                    onPosition={slider.onPosition}
                />
            ) : null}
            {marks?.kind === 'area' || marks?.kind === 'areas' ? (
                <AreaMarker
                    areas={marks.areas}
                    single={marks.kind === 'area'}
                    onAreas={marks.setAreas}
                />
            ) : null}
            {marks?.kind === 'strokes' ? (
                <BrushMarker
                    strokes={marks.strokes}
                    size={marks.brush}
                    ratio={picture.width / picture.height}
                    onStrokes={marks.setStrokes}
                />
            ) : null}
            {things?.length ? <FoundOutlines things={things} picked={picked} /> : null}
            {marks?.kind === 'pick' ? <PixelPicker onPick={marks.pick} /> : null}
        </ImageStage>
    );
}
