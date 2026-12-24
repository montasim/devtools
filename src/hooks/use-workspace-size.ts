import { useLayoutEffect, useRef, useState } from 'react';

import { firstSizes, SIZE_COOKIE } from '@/lib/first-paint';

export type WorkspaceSize = 'phone' | 'tablet' | 'desktop';

export function workspaceSizeFor(width: number): WorkspaceSize {
    if (width < 740) return 'phone';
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
        workspaceSizeFor(700) === 'phone' &&
        workspaceSizeFor(744) === 'tablet' &&
        workspaceSizeFor(1192) === 'desktop' &&
        shellSizeFor(820) === 'tablet' &&
        shellSizeFor(1440) === 'desktop',
    'sizes must follow the mockup frames',
);

const SIZE_CHANGED = 'workspace-size-changed';

const PLACES: ((width: number) => WorkspaceSize)[] = [shellSizeFor, workspaceSizeFor];

const partsOf = () => (firstSizes() || 'desktop.desktop').split('.') as WorkspaceSize[];

const firstSize = (place: number): WorkspaceSize => {
    const parts = partsOf();
    return parts[place] ?? (parts[0] === 'phone' ? 'phone' : 'desktop');
};

function remember(place: number, size: WorkspaceSize) {
    const parts = partsOf();
    if (place < 0 || (parts[place] === size && document.cookie.includes(SIZE_COOKIE))) return;
    parts[place] = size;
    document.documentElement.dataset.device = parts.join('.');
    document.cookie = `${SIZE_COOKIE}=${parts.join('.')}; path=/; max-age=31536000; samesite=lax`;
}

export function useWorkspaceSize<T extends HTMLElement>(sizeFor = workspaceSizeFor) {
    const ref = useRef<T>(null);
    const place = PLACES.indexOf(sizeFor);
    const [size, setSize] = useState<WorkspaceSize>(() => firstSize(place));
    const [measured, setMeasured] = useState(() => firstSizes() !== '');
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        const measure = () => {
            const next = sizeFor(element.getBoundingClientRect().width);
            remember(place, next);
            setSize(next);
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
    }, [sizeFor, place]);
    useLayoutEffect(() => {
        window.dispatchEvent(new Event(SIZE_CHANGED));
    }, [size]);
    return [ref, size, measured] as const;
}
