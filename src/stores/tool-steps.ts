import { create } from 'zustand';

import { addChange, type ValueChange, type ValueStep } from '@/lib/value-steps';
import { isQuiet } from '@/stores/tool-values';

const TYPING_MS = 1000;
const LONGEST_MS = 5000;
const PRESSES = new Set(['click', 'pointerup', 'mouseup', 'paste', 'drop']);

export type KeptSteps = { past: ValueStep[]; future: ValueStep[] };

type ToolStepsState = {
    tools: Record<string, KeptSteps>;
    write: (tool: string, kept: KeptSteps) => void;
};

export const NO_STEPS: KeptSteps = { past: [], future: [] };

type Last = { tool: string; source?: EventTarget; at: number; since: number; isSameEvent: boolean };

const START: Last = { tool: '', at: 0, since: 0, isSameEvent: false };
let last = START;

export const useToolSteps = create<ToolStepsState>()((set) => ({
    tools: {},
    write: (tool, kept) => {
        last = START;
        set((state) => ({ tools: { ...state.tools, [tool]: kept } }));
    },
}));

export const endTyping = () => {
    last = START;
};

const isEmptied = (source: EventTarget) =>
    (source instanceof HTMLInputElement || source instanceof HTMLTextAreaElement) && !source.value;

const isPasted = (event: Event) =>
    event instanceof InputEvent && /^insertFrom(Paste|Drop)/.test(event.inputType);

function continues(event: Event | undefined, source: EventTarget | undefined, now: number) {
    if (!event || !source || source !== last.source || event.type === 'pointerdown') return false;
    if (event.type === 'pointermove') return true;
    return now - last.at < TYPING_MS && now - last.since < LONGEST_MS && !isEmptied(source);
}

export function noteStep(
    tool: string,
    key: string,
    change: Omit<ValueChange, 'at'>,
    isPicked = false,
) {
    if (isQuiet()) return;
    const kept = useToolSteps.getState().tools[tool] ?? NO_STEPS;
    const now = Date.now();
    const event = typeof window === 'undefined' ? undefined : window.event;
    const isPress = isPicked || !event || PRESSES.has(event.type) || isPasted(event);
    const source = isPress ? undefined : (event.target ?? undefined);
    const isTyping = change.to !== '' && last.tool === tool && continues(event, source, now);
    const isJoined = (last.isSameEvent && last.tool === tool) || isTyping;
    const next = {
        tool,
        source,
        at: now,
        since: isJoined ? last.since : now,
        isSameEvent: true,
    };
    useToolSteps.getState().write(tool, {
        past: addChange(kept.past, key, { ...change, at: now }, isJoined),
        future: [],
    });
    last = next;
    queueMicrotask(() => {
        last = { ...last, isSameEvent: false };
    });
}

const without = (steps: ValueStep[], key: string) =>
    steps
        .map((step) => Object.fromEntries(Object.entries(step).filter(([name]) => name !== key)))
        .filter((step) => Object.keys(step).length > 0);

export function dropSteps(tool: string, key?: string) {
    const { tools, write } = useToolSteps.getState();
    const kept = tools[tool];
    if (!kept || (!kept.past.length && !kept.future.length)) return;
    write(
        tool,
        key ? { past: without(kept.past, key), future: without(kept.future, key) } : NO_STEPS,
    );
}
