import {
    Bookmark02Icon,
    BracesIcon,
    ClipboardIcon,
    CodeIcon,
    HelpCircleIcon,
    Image01Icon,
} from '@hugeicons/core-free-icons';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import { SearchDialog } from '@/components/shell/search-dialog';
import type { SearchRow } from '@/components/shell/search-results';

type SearchPageState = 'ready' | 'empty' | 'err';

const TOOLS: SearchRow[] = [
    {
        id: 'json-format',
        icon: BracesIcon,
        title: 'JSON formatter',
        detail: 'Data · Format and validate',
        shortcut: '↵',
    },
    { id: 'json-csv', icon: BracesIcon, title: 'JSON to CSV', detail: 'Data · Convert' },
    { id: 'json-schema', icon: CodeIcon, title: 'JSON Schema validator', detail: 'Developer' },
];

const EXTRAS = {
    saved: [
        {
            id: 'orders-api-response',
            icon: Bookmark02Icon,
            title: 'orders-api-response',
            detail: 'JSON formatter · 10:42',
        },
    ],
    answer: {
        id: 'answer',
        icon: HelpCircleIcon,
        title: 'Can it fix trailing commas?',
        detail: 'Yes. Turn on Repair in the JSON formatter’s options; it removes trailing commas and adds missing quotes.',
    },
    pasted: {
        id: 'pasted',
        icon: ClipboardIcon,
        title: 'Open the pasted JSON in the JSON formatter',
        detail: '312 characters',
        shortcut: '↵',
    },
    recent: [
        { id: 'recent-json', icon: BracesIcon, title: 'JSON formatter', detail: 'orders.json' },
        { id: 'recent-photo', icon: Image01Icon, title: 'Photo editor', detail: 'IMG_0160.png' },
    ],
};

const QUERY: Record<SearchPageState, string> = { ready: 'json', empty: '', err: 'qwzx' };

export default function SearchPage({ state }: { state: string }) {
    return (
        <AppShell
            toolName="Search (⌘K)"
            page=""

            overlay={(size) => (
                <SearchDialog
                    open
                    phone={size === 'phone'}
                    onOpenChange={() => undefined}
                    onTool={() => undefined}
                    initialQuery={QUERY[state as SearchPageState] ?? QUERY.ready}
                    tools={state === 'err' ? [] : TOOLS}
                    extras={EXTRAS}
                    meaning
                />
            )}
        >
            {(size) => <ToolBackdrop size={size} />}
        </AppShell>
    );
}
