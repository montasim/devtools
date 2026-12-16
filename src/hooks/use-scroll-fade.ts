import { useLayoutEffect, useRef } from 'react';

export const SCROLL_FADE =
    'data-[scrolls=true]:[mask-image:linear-gradient(to_bottom,#000_calc(100%-40px),transparent)]';

export function overflows(scrollHeight: number, clientHeight: number) {
    return scrollHeight > clientHeight + 2;
}

console.assert(
    overflows(300, 200) && !overflows(201, 200) && !overflows(200, 200),
    'only real overflow fades the bottom edge',
);

export function useScrollFade<T extends HTMLElement>(enabled = true) {
    const ref = useRef<T>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element || !enabled) return;
        const mark = () => {
            const tallest = [element, ...element.children].reduce<Element>(
                (best, child) =>
                    child.scrollHeight - child.clientHeight > best.scrollHeight - best.clientHeight
                        ? child
                        : best,
                element,
            );
            element.dataset.scrolls = String(
                overflows(element.scrollHeight, element.clientHeight) ||
                    overflows(tallest.scrollHeight, tallest.clientHeight),
            );
        };
        mark();
        const observer = new ResizeObserver(mark);
        observer.observe(element);
        for (const child of element.children) observer.observe(child);
        return () => observer.disconnect();
    }, [enabled]);
    return ref;
}
