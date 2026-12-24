import { createContext, useContext } from 'react';

export type Zoom = number | 'fit';

export const FIT_PERCENT = 38;

const STEPS = [10, 25, 50, 75, 100, 150, 200, 300, 400];

export const ZoomContext = createContext<{
    zoom: Zoom;
    setZoom: (zoom: Zoom) => void;
    fit: number;
} | null>(null);

export function useZoom() {
    return useContext(ZoomContext);
}

export function zoomPercent(zoom: Zoom, fit = FIT_PERCENT) {
    return zoom === 'fit' ? fit : zoom;
}

export function useZoomScale() {
    const ctx = useZoom();
    return ctx?.fit ? zoomPercent(ctx.zoom, ctx.fit) / ctx.fit : 1;
}

export function zoomStep(zoom: Zoom, direction: 1 | -1, fit = FIT_PERCENT) {
    const at = zoomPercent(zoom, fit);
    const next =
        direction === 1
            ? STEPS.find((step) => step > at)
            : [...STEPS].reverse().find((step) => step < at);
    return next ?? at;
}

console.assert(zoomStep('fit', 1) === 50, 'zoom in from fit');
console.assert(zoomStep('fit', -1) === 25, 'zoom out from fit');
console.assert(zoomStep(400, 1) === 400, 'zoom stops at 400%');
console.assert(zoomStep(10, -1) === 10, 'zoom stops at 10%');
console.assert(zoomStep('fit', 1, 75) === 100, 'a document zooms in from its own fit');
