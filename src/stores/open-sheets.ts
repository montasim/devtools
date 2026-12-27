import { create } from 'zustand';

import type { SheetText } from '@/tools/data/excel-jobs';

type Failed = { toolId: string; message: string };

type OpenSheetsState = {
    books: Record<string, SheetText[]>;
    failed?: Failed;
    open: (spot: string, sheets: SheetText[]) => void;
    fail: (failed: Failed | undefined) => void;
};

export const useOpenSheets = create<OpenSheetsState>()((set) => ({
    books: {},
    open: (spot, sheets) => set((state) => ({ books: { ...state.books, [spot]: sheets } })),
    fail: (failed) => set({ failed }),
}));
