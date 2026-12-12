import { useState, type PointerEvent } from 'react';

import { regionBetween, type Region } from '../file-redaction';

export function RegionPicker({
    source,
    regions,
    add,
    blur = false,
    outline = false,
    alt = 'Preview for marking redactions',
    width,
}: {
    source: string;
    regions: Region[];
    add: (region: Region) => void;
    blur?: boolean;
    outline?: boolean;
    alt?: string;
    /** Display width in px (zoom); fits the space when left out. */
    width?: number;
}) {
    const [drag, setDrag] = useState<{ x: number; y: number; endX: number; endY: number }>();
    function point(event: PointerEvent<HTMLDivElement>) {
        const rect = event.currentTarget.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
        };
    }
    return (
        <div
            className={
                'relative touch-none select-none cursor-crosshair' +
                (width ? ' shrink-0' : ' max-w-full')
            }
            onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                const { x, y } = point(event);
                setDrag({ x, y, endX: x, endY: y });
            }}
            onPointerMove={(event) => {
                if (!drag || !event.isPrimary) return;
                const { x, y } = point(event);
                setDrag({ ...drag, endX: x, endY: y });
            }}
            onPointerUp={(event) => {
                if (!drag || !event.isPrimary) return;
                const { x, y } = point(event);
                const region = regionBetween(drag.x, drag.y, x, y);
                if (region.width >= 0.005 && region.height >= 0.005) add(region);
                setDrag(undefined);
            }}
            onPointerCancel={() => setDrag(undefined)}
        >
            <img
                src={source}
                alt={alt}
                draggable={false}
                className={'block' + (width ? '' : ' max-h-[64vh] max-w-full object-contain')}
                style={width ? { width } : undefined}
            />
            {[
                ...regions,
                ...(drag ? [regionBetween(drag.x, drag.y, drag.endX, drag.endY)] : []),
            ].map((region, index) => (
                <span
                    key={index}
                    aria-hidden
                    className={
                        'pointer-events-none absolute border border-white/30 ' +
                        (outline
                            ? 'border-2 border-sky-400 bg-sky-400/10'
                            : blur
                              ? 'backdrop-blur-md'
                              : 'bg-black')
                    }
                    style={{
                        left: region.x * 100 + '%',
                        top: region.y * 100 + '%',
                        width: region.width * 100 + '%',
                        height: region.height * 100 + '%',
                    }}
                />
            ))}
        </div>
    );
}
