import { create } from 'zustand';

export type SavedReport = { title: string; lines: string[] };

type SavedReportsState = {
    reports: Record<string, SavedReport>;
    show: (tool: string, report: SavedReport) => void;
    close: (tool: string) => void;
};

export const useSavedReports = create<SavedReportsState>()((set) => ({
    reports: {},
    show: (tool, report) => set((state) => ({ reports: { ...state.reports, [tool]: report } })),
    close: (tool) =>
        set((state) => ({
            reports: Object.fromEntries(
                Object.entries(state.reports).filter(([key]) => key !== tool),
            ),
        })),
}));
