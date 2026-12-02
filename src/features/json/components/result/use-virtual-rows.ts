import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useState } from 'react';

/** The nearest ancestor that scrolls (the result pane, a shared pane, or full screen). */
export function scrollParent(el: HTMLElement | null): HTMLElement | null {
    for (let p = el?.parentElement; p; p = p.parentElement) {
        const y = getComputedStyle(p).overflowY;
        if (y === 'auto' || y === 'scroll') return p;
    }
    return null;
}

/** Where the list starts inside the scroll area (what sits above it scrolls too). */
const offsetIn = (el: HTMLElement, scroller: HTMLElement) =>
    el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;

/**
 * Long result lists render only the rows in view (plus a few either side) and drop the rest as you
 * scroll, instead of keeping thousands of elements in the page. Rows can have any height: each one is
 * measured as it appears (`measureElement`). `width` is the list's width, for laying rows out as grids.
 */
export function useVirtualRows({
    count,
    estimateSize,
    getItemKey,
    overscan = 6,
}: {
    count: number;
    estimateSize: (index: number) => number;
    getItemKey?: (index: number) => string | number;
    overscan?: number;
}): {
    ref: (node: HTMLDivElement | null) => void;
    virtualizer: Virtualizer<HTMLElement, Element>;
    width: number;
} {
    const [el, setEl] = useState<HTMLDivElement | null>(null);
    const [scroller, setScroller] = useState<HTMLElement | null>(null);
    const [width, setWidth] = useState(0);
    const [margin, setMargin] = useState(0);

    const ref = useCallback((node: HTMLDivElement | null) => {
        setEl(node);
        const s = scrollParent(node);
        setScroller(s);
        if (node && s) {
            setMargin(offsetIn(node, s));
            setWidth(node.clientWidth);
        }
    }, []);

    // Width (grid columns) and start offset follow the pane as it resizes or goes full screen
    useEffect(() => {
        if (!el || !scroller) return;
        const ro = new ResizeObserver(() => {
            setWidth(el.clientWidth);
            setMargin(offsetIn(el, scroller));
        });
        ro.observe(el);
        ro.observe(scroller);
        return () => ro.disconnect();
    }, [el, scroller]);

    const virtualizer = useVirtualizer({
        count,
        getScrollElement: () => scroller,
        estimateSize,
        getItemKey,
        overscan,
        scrollMargin: margin,
        // Re-render with the browser's next frame, not synchronously inside every scroll event
        useFlushSync: false,
    });
    return { ref, virtualizer, width };
}
