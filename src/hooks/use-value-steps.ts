import { useEffect, useRef } from 'react';

import type { SettingField } from '@/lib/tool-settings';
import { isRealStep, plainText } from '@/lib/value-steps';
import { dropSteps, NO_STEPS, noteStep, useToolSteps } from '@/stores/tool-steps';
import { isQuiet, quietly, useToolValuesStore, type ToolValue } from '@/stores/tool-values';

const PICKED = new Set(['choice', 'switch']);
const NO_VALUES: Record<string, ToolValue> = {};

export function useValueSteps(tool: string, fields: SettingField[]) {
    const kept = useToolSteps((store) => store.tools[tool] ?? NO_STEPS);
    const known = useRef(fields);
    useEffect(() => {
        known.current = fields;
    });
    useEffect(() => {
        const stop = useToolValuesStore.subscribe((state, before) => {
            const now = state.tools[tool] ?? NO_VALUES;
            const was = before.tools[tool] ?? NO_VALUES;
            if (now === was) return;
            const changed = Object.keys({ ...was, ...now }).filter((key) => was[key] !== now[key]);
            if (!useToolValuesStore.persist.hasHydrated()) {
                if (changed.length) dropSteps(tool);
                return;
            }
            if (isQuiet()) return;
            for (const key of changed) {
                const field = known.current.find((one) => one.key === key);
                const shown = plainText(was[key] ?? field?.i);
                const shows = plainText(now[key] ?? field?.i);
                if (shown !== shows)
                    noteStep(
                        tool,
                        key,
                        { from: was[key], to: now[key], shown, shows },
                        PICKED.has(field?.k ?? ''),
                    );
            }
        });
        return () => {
            stop();
            dropSteps(tool);
        };
    }, [tool]);
    const past = kept.past.filter(isRealStep);
    const { future } = kept;
    const goTo = (index: number) => {
        const isBack = index < past.length;
        const walked = (
            isBack
                ? past.slice(Math.max(0, index))
                : future.slice(future.length + past.length - index)
        ).reverse();
        if (!walked.length) return;
        useToolSteps
            .getState()
            .write(
                tool,
                isBack
                    ? { past: past.slice(0, -walked.length), future: [...future, ...walked] }
                    : { past: [...past, ...walked], future: future.slice(0, -walked.length) },
            );
        const side = isBack ? 'from' : 'to';
        const changes = walked.flatMap((step) => Object.entries(step));
        const values = changes.flatMap(([key, change]) =>
            change.restore ? [] : [[key, change[side] as ToolValue | undefined] as const],
        );
        quietly(() => {
            if (values.length) useToolValuesStore.getState().put(tool, Object.fromEntries(values));
            for (const [, change] of changes) change.restore?.(change[side]);
        });
    };
    return {
        canUndo: past.length > 0,
        canRedo: future.length > 0,
        onUndo: () => goTo(past.length - 1),
        onRedo: () => goTo(past.length + 1),
        history: {
            tool,
            fields,
            steps: [...past, ...[...future].reverse()],
            current: past.length,
            goTo,
        },
    };
}

export type ToolHistory = ReturnType<typeof useValueSteps>['history'];
