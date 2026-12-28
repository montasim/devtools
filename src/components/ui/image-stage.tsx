import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    Cancel01Icon,
    PlusSignIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva } from 'class-variance-authority';
import {
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';

import { Button } from '@/components/ui/button';
import { useFit } from '@/hooks/use-fit';
import { useZoom } from '@/hooks/use-zoom';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type StageArea = { x: number; y: number; width: number; height: number };
type StageStroke = { size: number; points: [number, number][] };

const CHECKER: CSSProperties = {
    backgroundImage: 'repeating-conic-gradient(var(--border) 0 25%, transparent 0 50%)',
    backgroundSize: '16px 16px',
    backgroundColor: 'var(--card)',
};

const stagePicture = cva('block size-full select-none', {
    variants: { sharp: { true: '[image-rendering:pixelated]', false: '' } },
});

const within = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function ImageStage({
    url,
    name,
    width,
    height,
    onFit,
    children,
}: {
    url?: string;
    name: string;
    width: number;
    height: number;
    onFit?: (percent: number) => void;
    children?: ReactNode;
}) {
    const zoom = useZoom()?.zoom ?? 'fit';
    const { holder, room, fit } = useFit(width, height, onFit);
    const scale = zoom === 'fit' ? (fit ?? 0) : zoom / 100;
    return (
        <div
            ref={holder}
            data-slot="image-stage"
            className={cn(
                'relative flex min-h-0 min-w-0 flex-1 overflow-auto bg-canvas',
                !room && '[container-type:size]',
            )}
        >
            {scale ? (
                <div
                    className="relative m-auto flex-none shadow-sm"
                    style={{ width: width * scale, height: height * scale, ...CHECKER }}
                >
                    {url ? (
                        <img
                            src={url}
                            alt={name}
                            draggable={false}
                            className={stagePicture({ sharp: scale >= 2 })}
                        />
                    ) : null}
                    {children}
                </div>
            ) : room ? null : (
                <div
                    data-slot="skeleton"
                    className="m-auto flex-none bg-border"
                    style={{
                        aspectRatio: `${width} / ${height}`,
                        width: `min(${width}px, 100cqw - 40px, (100cqh - 40px) * ${width / height})`,
                    }}
                />
            )}
        </div>
    );
}

function CompareSlider({
    url,
    name,
    position,
    onPosition,
}: {
    url?: string;
    name: string;
    position: number;
    onPosition: (position: number) => void;
}) {
    const move = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        onPosition(Math.round(within((event.clientX - box.left) / box.width) * 100));
    };
    const keys: Record<string, number> = { ArrowLeft: -2, ArrowRight: 2, Home: -100, End: 100 };
    return (
        <div
            role="slider"
            tabIndex={0}
            aria-label={t('Divider position')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={position}
            className="absolute inset-0 cursor-ew-resize touch-none outline-none focus-visible:ring-3 focus-visible:ring-primary"
            onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                move(event);
            }}
            onPointerMove={(event) => {
                if (event.buttons) move(event);
            }}
            onKeyDown={(event) => {
                const by = keys[event.key];
                if (!by) return;
                event.preventDefault();
                onPosition(within(position + by, 0, 100));
            }}
        >
            <div
                className="absolute inset-0"
                style={{ clipPath: `inset(0 0 0 ${position}%)`, ...CHECKER }}
            >
                {url ? <img src={url} alt={name} draggable={false} className="size-full" /> : null}
            </div>
            <span
                className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-primary shadow-[0_0_0_1px_var(--card)]"
                style={{ left: `${position}%` }}
            >
                <span className="absolute top-1/2 left-1/2 size-7 -translate-1/2 rounded-full border-2 border-card bg-primary" />
            </span>
        </div>
    );
}

type Dragging = { index: number; from: [number, number]; start: StageArea; resize: boolean };

const SMALLEST = 0.005;

function movedArea({ start, from, resize }: Dragging, x: number, y: number): StageArea {
    const dx = x - from[0];
    const dy = y - from[1];
    if (resize)
        return {
            ...start,
            width: within(start.width + dx, SMALLEST, 1 - start.x),
            height: within(start.height + dy, SMALLEST, 1 - start.y),
        };
    return {
        ...start,
        x: within(start.x + dx, 0, 1 - start.width),
        y: within(start.y + dy, 0, 1 - start.height),
    };
}

function AreaMarker({
    areas,
    single,
    contents,
    chosen,
    onAreas,
    onTap,
    onChoose,
    onOpen,
}: {
    areas: StageArea[];
    single?: boolean;
    contents?: ReactNode[];
    chosen?: number;
    onAreas: (areas: StageArea[]) => void;
    onTap?: (x: number, y: number) => void;
    onChoose?: (index: number) => void;
    onOpen?: (index: number) => void;
}) {
    const [draft, setDraft] = useState<{ index: number; area: StageArea }>();
    const drag = useRef<Dragging | undefined>(undefined);
    const latest = useRef(draft);
    const show = (next: typeof draft) => {
        latest.current = next;
        setDraft(next);
    };
    const at = (event: PointerEvent<HTMLElement>): [number, number] => {
        const box = event.currentTarget.getBoundingClientRect();
        return [
            within((event.clientX - box.left) / box.width),
            within((event.clientY - box.top) / box.height),
        ];
    };
    const begin = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const from = at(event);
        const target = (event.target as HTMLElement).closest<HTMLElement>('[data-area]');
        const index = Number(target?.dataset.area ?? -1);
        const start = areas[index];
        if (start) onChoose?.(index);
        drag.current = start
            ? {
                  index,
                  from,
                  start,
                  resize: Boolean((event.target as HTMLElement).dataset.corner),
              }
            : {
                  index: single ? 0 : areas.length,
                  from,
                  start: { x: from[0], y: from[1], width: 0, height: 0 },
                  resize: false,
              };
    };
    const move = (event: PointerEvent<HTMLDivElement>) => {
        const now = drag.current;
        if (!now) return;
        const [x, y] = at(event);
        show({
            index: now.index,
            area: now.start.width
                ? movedArea(now, x, y)
                : {
                      x: Math.min(x, now.from[0]),
                      y: Math.min(y, now.from[1]),
                      width: Math.abs(x - now.from[0]),
                      height: Math.abs(y - now.from[1]),
                  },
        });
    };
    const finish = () => {
        const done = latest.current;
        const began = drag.current;
        drag.current = undefined;
        show(undefined);
        if (began?.start.width) onOpen?.(began.index);
        if (!done || done.area.width < SMALLEST || done.area.height < SMALLEST) {
            if (began && !began.start.width) onTap?.(...began.from);
            return;
        }
        const next = [...areas];
        next[done.index] = done.area;
        onAreas(next);
    };
    const press = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        const area = areas[index];
        if (!area) return;
        if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            onAreas(areas.filter((_, other) => other !== index));
            return;
        }
        const step = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
        }[event.key];
        if (!step) return;
        event.preventDefault();
        const [x = 0, y = 0] = step;
        const next = movedArea(
            { index, from: [0, 0], start: area, resize: event.shiftKey },
            x * 0.01,
            y * 0.01,
        );
        onAreas(areas.map((one, other) => (other === index ? next : one)));
    };
    const shown = [...areas];
    if (draft) shown[draft.index] = draft.area;
    return (
        <div
            data-slot="area-marker"
            className="absolute inset-0 cursor-crosshair touch-none overflow-hidden"
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={() => {
                drag.current = undefined;
                show(undefined);
            }}
        >
            {shown.map((area, index) => (
                <button
                    key={index}
                    type="button"
                    data-area={index}
                    aria-label={t(
                        'Area {{a}}. Arrow keys move it, Shift with arrow keys resize it, Delete removes it',
                        { a: index + 1 },
                    )}
                    onKeyDown={(event) => press(event, index)}
                    onFocus={() => onChoose?.(index)}
                    className={cn(
                        'absolute cursor-move border-dashed border-primary outline-none focus-visible:border-solid focus-visible:ring-3 focus-visible:ring-primary-soft',
                        contents
                            ? cn(
                                  '-m-px border',
                                  index !== chosen && 'border-transparent hover:border-primary',
                              )
                            : 'border-2 shadow-[0_0_0_1px_var(--card)]',
                        single && 'bg-transparent shadow-[0_0_0_9999px_rgb(0_0_0/0.45)]',
                    )}
                    style={{
                        left: `${area.x * 100}%`,
                        top: `${area.y * 100}%`,
                        width: `${area.width * 100}%`,
                        height: `${area.height * 100}%`,
                    }}
                >
                    {contents?.[index]}
                    <span
                        data-corner="true"
                        hidden={Boolean(contents) && index !== chosen}
                        className="absolute -right-[7px] -bottom-[7px] size-3.5 cursor-nwse-resize rounded-full border-2 border-card bg-primary"
                    />
                </button>
            ))}
        </div>
    );
}

function BrushMarker({
    strokes,
    size,
    ratio,
    ink,
    onStrokes,
}: {
    strokes: StageStroke[];
    size: number;
    ratio: number;
    ink?: string;
    onStrokes: (strokes: StageStroke[]) => void;
}) {
    const [drawing, setDrawing] = useState<StageStroke>();
    const latest = useRef<StageStroke | undefined>(undefined);
    const wide = ratio >= 1 ? ratio * 1000 : 1000;
    const tall = ratio >= 1 ? 1000 : 1000 / ratio;
    const point = (event: PointerEvent<SVGSVGElement>): [number, number] => {
        const box = event.currentTarget.getBoundingClientRect();
        return [
            within((event.clientX - box.left) / box.width),
            within((event.clientY - box.top) / box.height),
        ];
    };
    const show = (next: StageStroke | undefined) => {
        latest.current = next;
        setDrawing(next);
    };
    const finish = () => {
        const done = latest.current;
        show(undefined);
        if (done) onStrokes([...strokes, done]);
    };
    return (
        <svg
            role="img"
            aria-label={t('Painted marks')}
            viewBox={`0 0 ${wide} ${tall}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full cursor-crosshair touch-none"
            onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                show({ size, points: [point(event)] });
            }}
            onPointerMove={(event) => {
                const now = latest.current;
                if (now) show({ ...now, points: [...now.points, point(event)] });
            }}
            onPointerUp={finish}
            onPointerCancel={finish}
        >
            {(drawing ? [...strokes, drawing] : strokes).map((stroke, index) => (
                <polyline
                    key={index}
                    points={(stroke.points.length === 1
                        ? [...stroke.points, ...stroke.points]
                        : stroke.points
                    )
                        .map(([x, y]) => `${x * wide},${y * tall}`)
                        .join(' ')}
                    fill="none"
                    strokeWidth={stroke.size * 1000}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ stroke: ink }}
                    className={cn(
                        'stroke-destructive transition-opacity',
                        ink ? '' : stroke === drawing ? 'opacity-55' : 'opacity-0',
                    )}
                />
            ))}
        </svg>
    );
}

function DrawingPad({
    strokes,
    ink,
    onStrokes,
}: {
    strokes: StageStroke[];
    ink: string;
    onStrokes: (strokes: StageStroke[]) => void;
}) {
    return (
        <div className="relative aspect-[5/2] w-full overflow-hidden rounded-lg border border-border-strong bg-white">
            <BrushMarker
                strokes={strokes}
                size={0.012}
                ratio={2.5}
                ink={ink}
                onStrokes={onStrokes}
            />
        </div>
    );
}

function PixelPicker({ onPick }: { onPick: (x: number, y: number) => void }) {
    return (
        <button
            type="button"
            aria-label={t('Pick a color from the picture')}
            className="absolute inset-0 cursor-crosshair outline-none focus-visible:ring-3 focus-visible:ring-primary"
            onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                const keyed = event.detail === 0;
                onPick(
                    keyed ? 0.5 : within((event.clientX - box.left) / box.width, 0, 0.9999),
                    keyed ? 0.5 : within((event.clientY - box.top) / box.height, 0, 0.9999),
                );
            }}
        />
    );
}

function StageRow({ children }: { children: ReactNode }) {
    return <div className="flex min-h-0 flex-1 gap-px bg-border max-sm:flex-col">{children}</div>;
}

type ImageRow = { key: string; name: string; detail: string };

type StageThing = { name?: string; box: StageArea; shape?: [number, number][] };

const outline = cva('fill-none [vector-effect:non-scaling-stroke]', {
    variants: {
        strong: { true: 'stroke-primary stroke-2', false: 'stroke-white/80 stroke-1' },
    },
});

function FoundOutlines({ things, picked }: { things: StageThing[]; picked?: number[] }) {
    const share = (value: number) => `${value * 100}%`;
    return (
        <div className="pointer-events-none absolute inset-0" data-slot="found-outlines">
            <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 size-full"
            >
                {things.map(({ box, shape }, index) => {
                    const className = outline({ strong: picked?.includes(index) ?? true });
                    return shape ? (
                        <polygon
                            key={index}
                            points={shape.map((point) => point.join()).join(' ')}
                            className={className}
                        />
                    ) : (
                        <rect key={index} {...box} className={className} />
                    );
                })}
            </svg>
            {things.map(({ name, box }, index) =>
                name && (picked?.includes(index) ?? true) ? (
                    <span
                        key={index}
                        style={{ left: share(box.x), top: share(box.y) }}
                        className="absolute max-w-32 truncate rounded-sm bg-primary px-1 text-2xs leading-4 text-primary-foreground"
                    >
                        {name}
                    </span>
                ) : null,
            )}
        </div>
    );
}

function ImageRows({
    rows,
    ordered,
    onMove,
    onOpen,
    onRemove,
    onAdd,
}: {
    rows: ImageRow[];
    ordered?: boolean;
    onMove?: (from: number, to: number) => void;
    onOpen?: (index: number) => void;
    onRemove: (index: number) => void;
    onAdd?: () => void;
}) {
    return (
        <div className="grid gap-1.5">
            {rows.map((row, index) => (
                <div key={row.key} className="flex min-w-0 items-center gap-1 text-xs">
                    {onOpen ? (
                        <button
                            type="button"
                            onClick={() => onOpen(index)}
                            className="grid min-w-0 flex-1 cursor-pointer text-left hover:underline"
                        >
                            <span className="truncate text-foreground">{row.name}</span>
                            <span className="text-2xs text-muted-foreground">{t(row.detail)}</span>
                        </button>
                    ) : (
                        <span className="grid min-w-0 flex-1">
                            <span className="truncate text-foreground">{row.name}</span>
                            <span className="text-2xs text-muted-foreground">{t(row.detail)}</span>
                        </span>
                    )}
                    {ordered && rows.length > 1 ? (
                        <>
                            <Button
                                variant="ghost"
                                size="mini"
                                aria-label={t('Move {{a}} up', { a: row.name })}
                                disabled={index === 0}
                                onClick={() => onMove?.(index, index - 1)}
                            >
                                <HugeiconsIcon icon={ArrowUp01Icon} />
                            </Button>
                            <Button
                                variant="ghost"
                                size="mini"
                                aria-label={t('Move {{a}} down', { a: row.name })}
                                disabled={index === rows.length - 1}
                                onClick={() => onMove?.(index, index + 1)}
                            >
                                <HugeiconsIcon icon={ArrowDown01Icon} />
                            </Button>
                        </>
                    ) : null}
                    <Button
                        variant="ghost"
                        size="mini"
                        aria-label={t('Remove {{a}}', { a: row.name })}
                        onClick={() => onRemove(index)}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </Button>
                </div>
            ))}
            {onAdd ? (
                <Button variant="dashed" size="sm" onClick={onAdd}>
                    <HugeiconsIcon icon={PlusSignIcon} />
                    {t('Add')}
                </Button>
            ) : null}
        </div>
    );
}

export {
    AreaMarker,
    BrushMarker,
    CompareSlider,
    DrawingPad,
    FoundOutlines,
    ImageRows,
    ImageStage,
    PixelPicker,
    StageRow,
};
export type { StageArea, StageStroke };
