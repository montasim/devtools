import { create } from 'zustand';

/**
 * App-wide UI state that isn't saved: the global dialogs (⌘K search, keyboard shortcuts) and the
 * Tree view's Expand / Collapse all command.
 */
interface UiState {
    searchOpen: boolean;
    pasteMode: boolean;
    shortcutsOpen: boolean;
    setSearchOpen: (open: boolean, pasteMode?: boolean) => void;
    setShortcutsOpen: (open: boolean) => void;
    /** "Expand all" / "Collapse all": a version number plus the target state, applied once per version. */
    tree: { version: number; open: boolean };
    setTreeOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>()((set) => ({
    searchOpen: false,
    pasteMode: false,
    shortcutsOpen: false,
    setSearchOpen: (searchOpen, pasteMode = false) => set({ searchOpen, pasteMode }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
    tree: { version: 0, open: true },
    setTreeOpen: (open) => set((s) => ({ tree: { version: s.tree.version + 1, open } })),
}));

/** Open the global dialogs from anywhere (header, footer, hero…). */
export const openSearch = () => useUiStore.getState().setSearchOpen(true);
export const openPasteSearch = () => useUiStore.getState().setSearchOpen(true, true);
export const openShortcuts = () => useUiStore.getState().setShortcutsOpen(true);
