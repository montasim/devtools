import { create } from 'zustand';

/**
 * App-wide UI state that isn't saved: the global dialogs (⌘K search, keyboard shortcuts) and the
 * Tree view's Expand / Collapse all command.
 */
interface UiState {
    searchOpen: boolean;
    /** What the search box starts with when it opens (Not found fills in the mistyped word). */
    searchQuery: string;
    shortcutsOpen: boolean;
    setSearchOpen: (open: boolean) => void;
    setShortcutsOpen: (open: boolean) => void;
    /** "Expand all" / "Collapse all": a version number plus the target state, applied once per version. */
    tree: { version: number; open: boolean };
    setTreeOpen: (open: boolean) => void;
    /** The tree explorer: Find text, Tree · Raw · Table, and the selected node's JSONPath. */
    treeFind: string;
    treeMode: 'tree' | 'raw' | 'table';
    treeSelected: string;
    setTreeFind: (find: string) => void;
    setTreeMode: (mode: 'tree' | 'raw' | 'table') => void;
    setTreeSelected: (path: string) => void;
    /** Markdown To HTML: the result as a rendered preview or as HTML code. */
    mdView: 'preview' | 'html';
    setMdView: (view: 'preview' | 'html') => void;
}

export const useUiStore = create<UiState>()((set) => ({
    searchOpen: false,
    searchQuery: '',
    shortcutsOpen: false,
    setSearchOpen: (searchOpen) => set({ searchOpen, ...(searchOpen ? {} : { searchQuery: '' }) }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
    tree: { version: 0, open: true },
    setTreeOpen: (open) => set((s) => ({ tree: { version: s.tree.version + 1, open } })),
    treeFind: '',
    treeMode: 'tree',
    treeSelected: '',
    setTreeFind: (treeFind) => set({ treeFind }),
    setTreeMode: (treeMode) => set({ treeMode }),
    setTreeSelected: (treeSelected) => set({ treeSelected }),
    mdView: 'preview',
    setMdView: (mdView) => set({ mdView }),
}));

/** Open the global dialogs from anywhere (header, footer, hero…). */
export const openSearch = () => useUiStore.getState().setSearchOpen(true);
/** Open search with its box already filled in. */
export const openSearchFor = (searchQuery: string) =>
    useUiStore.setState({ searchOpen: true, searchQuery });
export const openShortcuts = () => useUiStore.getState().setShortcutsOpen(true);
