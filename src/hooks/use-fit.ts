import { useEffect, useRef, useState } from 'react';

const PADDING = 40;

export function useFit(width: number, height: number, onFit?: (percent: number) => void) {
    const holder = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState<{ width: number; height: number }>();
    useEffect(() => {
        const node = holder.current;
        if (!node) return;
        const measure = () => setRoom({ width: node.clientWidth, height: node.clientHeight });
        measure();
        const watcher = new ResizeObserver(measure);
        watcher.observe(node);
        return () => watcher.disconnect();
    }, []);
    const fit =
        room &&
        Math.max(0, Math.min(1, (room.width - PADDING) / width, (room.height - PADDING) / height));
    const percent = fit && Math.max(1, Math.round(fit * 100));
    useEffect(() => {
        if (percent) onFit?.(percent);
    }, [percent, onFit]);
    return { holder, room, fit };
}
