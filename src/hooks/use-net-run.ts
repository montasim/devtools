import { useEffect, useState } from 'react';

import { useToolRun } from '@/hooks/use-tool-run';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';

type Values = Record<string, unknown>;

export const NO_VALUES: Record<string, ToolValue> = {};

const NOTHING: Values = {};

const filled = (values: Values, needs: string[]) =>
    needs.every((key) => String(values[key] ?? '').trim());

const pressedRun = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing) return false;
    if (event.metaKey || event.ctrlKey) return true;
    return (
        event.target instanceof HTMLInputElement &&
        event.target.type !== 'checkbox' &&
        Boolean(event.target.closest('[data-setting]'))
    );
};

export function useEnterToRun(start: () => void) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!pressedRun(event)) return;
            event.preventDefault();
            start();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    });
}

export function useNetRun(
    id: string,
    values: Values,
    {
        needs,
        onLoad = false,
        asYouType = false,
        onStart,
    }: { needs: string[]; onLoad?: boolean; asYouType?: boolean; onStart?: () => void },
) {
    const ready = filled(values, needs);
    const [sent, setSent] = useState<Values>();
    const [ranAt, setRanAt] = useState<Date>();
    const used = asYouType ? values : sent;
    const run = useToolRun(used && ready ? toolDefinition(id) : undefined, null, used ?? NOTHING);
    const key = needs.join(' ');
    useEffect(() => {
        if (!onLoad) return;
        const timer = setTimeout(() => {
            const saved = useToolValuesStore.getState().tools[id] ?? NO_VALUES;
            if (!filled(saved, key.split(' '))) return;
            setSent((current) => current ?? saved);
            setRanAt((current) => current ?? new Date());
        }, 0);
        return () => clearTimeout(timer);
    }, [id, key, onLoad]);
    const changed = Boolean(sent) && JSON.stringify(sent) !== JSON.stringify(values);
    const start = () => {
        if (!ready || run.status === 'work') return;
        setRanAt(new Date());
        onStart?.();
        if (sent && !changed) run.retry();
        else setSent(values);
    };
    useEnterToRun(start);
    return { run, ready, start, ranAt, changed: changed && !asYouType && run.status !== 'work' };
}
