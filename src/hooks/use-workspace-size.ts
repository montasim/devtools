import { useLayoutEffect, useRef, useState } from 'react';

export type WorkspaceSize = 'phone' | 'tablet' | 'desktop';

export function workspaceSizeFor(width: number): WorkspaceSize {
    if (width < 640) return 'phone';
    if (width < 900) return 'tablet';
    return 'desktop';
}

export function shellSizeFor(width: number): WorkspaceSize {
    if (width < 640) return 'phone';
    if (width < 1024) return 'tablet';
    return 'desktop';
}

console.assert(
    workspaceSizeFor(390) === 'phone' &&
        workspaceSizeFor(820) === 'tablet' &&
        workspaceSizeFor(1192) === 'desktop' &&
        shellSizeFor(820) === 'tablet' &&
        shellSizeFor(1440) === 'desktop',
    'sizes must follow the mockup frames',
);

const SIZE_CHANGED = 'workspace-size-changed';

export function useWorkspaceSize<T extends HTMLElement>(sizeFor = workspaceSizeFor) {
    const ref = useRef<T>(null);
    const [size, setSize] = useState<WorkspaceSize>('desktop');
    const [measured, setMeasured] = useState(false);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        const measure = () => {
            setSize(sizeFor(element.getBoundingClientRect().width));
            setMeasured(true);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        window.addEventListener(SIZE_CHANGED, measure);
        return () => {
            observer.disconnect();
            window.removeEventListener(SIZE_CHANGED, measure);
        };
    }, [sizeFor]);
    useLayoutEffect(() => {
        window.dispatchEvent(new Event(SIZE_CHANGED));
    }, [size]);
    return [ref, size, measured] as const;
}
