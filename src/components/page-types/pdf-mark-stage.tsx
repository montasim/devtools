import { useMemo } from 'react';

import { PdfPages } from '@/components/ui/document-preview';
import { AreaMarker, BrushMarker } from '@/components/ui/image-stage';
import { EditableLines, MarkContent, TextCover } from '@/components/ui/pdf-marks';
import { useBlobUrls } from '@/hooks/use-blob-urls';
import { usePdfJob } from '@/hooks/use-pdf-job';
import { areaAt, penArea, placed, type PdfMarks } from '@/hooks/use-pdf-marks';
import type { Area } from '@/tools/images/options';
import type { PdfMark, PdfMarkKind, TextWas } from '@/tools/pdf/options';

const PEN = 0.003;
const NO_STROKES: { size: number; points: [number, number][] }[] = [];

export type PdfTouch =
    | { mode: 'mark'; kind: PdfMarkKind; more?: Partial<PdfMark> }
    | { mode: 'crop' }
    | { mode: 'none' };

type Line = { page: number; was: TextWas };

export const lineAt = (lines: Line[], page: number, { x, y, width, height }: Area) => {
    const [cx, cy] = [x + width / 2, y + height / 2];
    return lines.find(
        ({ page: own, was }) =>
            own === page &&
            cx >= was.x - 0.004 &&
            cx <= was.x + was.width + 0.004 &&
            cy >= was.y - 0.004 &&
            cy <= was.y + was.height + 0.004,
    )?.was;
};

const within = (mark: PdfMark) =>
    mark.path?.map(([x, y]): [number, number] => [
        (x - mark.x) / (mark.width || 1),
        (y - mark.y) / (mark.height || 1),
    ]);

export function PdfMarkStage({
    file,
    page,
    marks,
    touch,
    onPage,
    onOpen,
}: {
    file: File;
    page: number;
    marks: PdfMarks;
    touch: PdfTouch;
    onPage: (page: number) => void;
    onOpen?: (index: number) => void;
}) {
    const urls = useBlobUrls(useMemo(() => marks.pictures, [marks.pictures]));
    const typing = touch.mode === 'mark' && touch.kind === 'Edit text';
    const read = usePdfJob(typing ? 'text-lines' : '', file);
    const lines = useMemo(
        () => JSON.parse(read?.result?.table?.rows[0]?.[0] ?? '[]') as Line[],
        [read],
    );
    const retype = (page: number, area: Area) => {
        const was = lineAt(lines, page, area);
        if (!was) return marks.choose(undefined);
        const { x, y, width, height, text, color } = was;
        const at = marks.marks.findIndex(
            (mark) => mark.page === page && mark.was?.x === x && mark.was.y === y,
        );
        if (at >= 0) return marks.choose(at);
        marks.add('Edit text', page, { x, y, width, height }, { text, color, was });
    };
    const layer = (number: number) => {
        const index = number - 1;
        const crop = marks.crops[index];
        if (touch.mode === 'crop')
            return (
                <AreaMarker
                    single
                    areas={crop ? [crop] : []}
                    onAreas={([area]) => {
                        const others = Object.fromEntries(
                            Object.entries(marks.crops).filter(([key]) => key !== String(index)),
                        );
                        marks.change({ crops: area ? { ...others, [index]: area } : others });
                    }}
                />
            );
        const own = marks.marks.flatMap((mark, at) => (mark.page === index ? [{ mark, at }] : []));
        const marker = (
            <AreaMarker
                areas={own.map(({ mark }) => mark)}
                contents={own.map(({ mark }) => (
                    <MarkContent
                        key={mark.kind}
                        kind={mark.kind}
                        color={mark.color}
                        text={mark.text}
                        label={mark.label}
                        most={mark.size ? mark.size / mark.height : undefined}
                        points={within(mark)}
                        url={mark.asset === undefined ? undefined : urls[mark.asset]}
                        font={mark.was?.font}
                    />
                ))}
                chosen={own.findIndex(({ at }) => at === marks.chosen)}
                onChoose={(at) => marks.choose(own[at]?.at)}
                onOpen={(place) => {
                    const at = own[place]?.at;
                    if (at !== undefined) onOpen?.(at);
                }}
                onTap={(x, y) =>
                    typing
                        ? retype(index, { x, y, width: 0, height: 0 })
                        : touch.mode === 'mark'
                          ? marks.add(touch.kind, index, areaAt(touch.kind, x, y), touch.more)
                          : marks.choose(undefined)
                }
                onAreas={(areas) => {
                    const fresh = areas[own.length];
                    if (fresh) {
                        if (typing) retype(index, fresh);
                        else if (touch.mode === 'mark')
                            marks.add(touch.kind, index, fresh, touch.more);
                        return;
                    }
                    if (areas.length < own.length) {
                        const gone = own.find(({ mark }) => !areas.some((area) => area === mark));
                        if (gone) marks.remove(gone.at);
                        return;
                    }
                    marks.change({
                        marks: marks.marks.map((mark, at) => {
                            const place = own.findIndex((one) => one.at === at);
                            const area = areas[place];
                            return area && area !== mark
                                ? placed(mark, {
                                      x: area.x,
                                      y: area.y,
                                      width: area.width,
                                      height: area.height,
                                  })
                                : mark;
                        }),
                    });
                }}
            />
        );
        const retyped = own.flatMap(({ mark }) => (mark.was ? [mark.was] : []));
        if (typing || retyped.length)
            return (
                <>
                    {typing ? (
                        <EditableLines
                            lines={lines.flatMap(({ page: at, was }) =>
                                at === index ? [was] : [],
                            )}
                        />
                    ) : null}
                    <TextCover areas={retyped} />
                    {marker}
                </>
            );
        if (touch.mode !== 'mark' || touch.kind !== 'Pen') return marker;
        return (
            <>
                {marker}
                <BrushMarker
                    strokes={NO_STROKES}
                    size={PEN}
                    ratio={0.7}
                    onStrokes={([stroke]) => {
                        if (stroke && stroke.points.length > 1)
                            marks.add('Pen', index, penArea(stroke.points), {
                                path: stroke.points,
                            });
                    }}
                />
            </>
        );
    };
    return <PdfPages file={file} page={page} onPage={onPage} layer={layer} />;
}
