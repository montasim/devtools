import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { TaskOptions } from '@/features/json/tasks/options';
import { TOOL_IDS, type TaskId, type ToolId } from '@/features/json/tasks/registry';
import { workspaceKeys } from '@/features/json/workspace-keys';
import { deviceStorage, legacyKeys, readLegacy, syncAcrossTabs } from '@/lib/storage';

type Next<T> = T | ((prev: T) => T);
const apply = <T>(next: Next<T>, prev: T) =>
    typeof next === 'function' ? (next as (p: T) => T)(prev) : next;

interface WorkspaceData {
    /** Editor text by document id (see workspace-keys: each tool's input, Compare A and B…). */
    docs: Record<string, string>;
    /** Each tool's task settings (missing fields fall back to the defaults). */
    options: Partial<Record<ToolId, Partial<TaskOptions>>>;
    /** The workspace task each tool returns to from Compare. */
    lastTask: Partial<Record<ToolId, TaskId>>;
    /** The result pane's Wrap lines. */
    outWrap: boolean;
}

interface WorkspaceActions {
    setDoc: (id: string, next: Next<string>) => void;
    setOptions: (tool: ToolId, next: Next<TaskOptions>, defaults: TaskOptions) => void;
    setLastTask: (tool: ToolId, task: TaskId) => void;
    setOutWrap: (wrap: boolean) => void;
}

/** Workspace state before this store existed lived under one key per value; bring it over once. */
function migrate() {
    const keys: string[] = [];
    const state: WorkspaceData = { docs: {}, options: {}, lastTask: {}, outWrap: false };
    for (const tool of TOOL_IDS) {
        const k = workspaceKeys(tool);
        for (const id of [
            k.compareA,
            k.compareB,
            ...legacyKeys(k.input).filter((id) => id === k.input || id.startsWith(`${k.input}:`)),
        ]) {
            const text = readLegacy<string>(id);
            if (typeof text === 'string') {
                state.docs[id] = text;
                keys.push(id);
            }
        }
        const options = readLegacy<TaskOptions>(k.options);
        if (options) state.options[tool] = options;
        const last = readLegacy<TaskId>(k.lastTask);
        if (last) state.lastTask[tool] = last;
        keys.push(k.options, k.lastTask);
    }
    const wrap = readLegacy<boolean>('workspace:out-wrap');
    if (wrap !== undefined) state.outWrap = wrap;
    keys.push('workspace:out-wrap');
    const found =
        Object.keys(state.docs).length ||
        Object.keys(state.options).length ||
        Object.keys(state.lastTask).length ||
        wrap !== undefined;
    return found ? { state, keys } : null;
}

/** Everything the workspace keeps on this device: editor text and settings for every tool. */
export const useWorkspaceStore = create<WorkspaceData & WorkspaceActions>()(
    persist(
        (set) => ({
            docs: {},
            options: {},
            lastTask: {},
            outWrap: false,
            setDoc: (id, next) =>
                set((s) => ({ docs: { ...s.docs, [id]: apply(next, s.docs[id] ?? '') } })),
            setOptions: (tool, next, defaults) =>
                set((s) => ({
                    options: {
                        ...s.options,
                        [tool]: apply(next, { ...defaults, ...s.options[tool] }),
                    },
                })),
            setLastTask: (tool, task) =>
                set((s) =>
                    s.lastTask[tool] === task ? s : { lastTask: { ...s.lastTask, [tool]: task } },
                ),
            setOutWrap: (outWrap) => set({ outWrap }),
        }),
        {
            name: 'workspace',
            storage: deviceStorage<WorkspaceData>(migrate),
            partialize: ({ docs, options, lastTask, outWrap }) => ({
                docs,
                options,
                lastTask,
                outWrap,
            }),
        },
    ),
);

syncAcrossTabs('workspace', () => useWorkspaceStore.persist.rehydrate());
