import { create } from 'zustand';

import type { TaskId } from '@/features/json/tasks/registry';

interface Snapshot {
    task: TaskId;
    content: string;
}

export const useSecuritySnapshot = create<{
    item: Snapshot | null;
    open: (item: Snapshot) => void;
    clear: () => void;
}>((set) => ({
    item: null,
    open: (item) => set({ item }),
    clear: () => set({ item: null }),
}));
