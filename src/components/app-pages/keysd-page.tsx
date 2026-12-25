import { Search01Icon } from '@hugeicons/core-free-icons';
import { Fragment } from 'react';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import {
    OverlayDialog,
    OverlayInput,
    OverlayText,
    ShortcutGroup,
    ShortcutRow,
} from '@/components/ui/overlays';
import { t } from '@/lib/language';

const GROUPS: [string, [string, string][]][] = [
    [
        'Everywhere',
        [
            ['Search everything', '⌘ K'],
            ['Show this list', '?'],
            ['Switch theme', '⌘ ⇧ L'],
            ['Show or hide the sidebar', '['],
        ],
    ],
    [
        'On a tool',
        [
            ['Copy result', '⌘ ⇧ C'],
            ['Save to Library', '⌘ S'],
            ['Import a file or URL', '⌘ O'],
            ['Next / previous task', 'Alt ↓ / ↑'],
            ['Show or hide the side panel', ']'],
            ['Open the guide', 'H'],
            ['Download', 'D'],
            ['Copy a share link', 'L'],
        ],
    ],
    [
        'In editors',
        [
            ['Undo · Redo', '⌘ Z · ⌘ ⇧ Z'],
            ['Command palette', '⌘ ⇧ P'],
            ['Go to line', '⌘ G'],
        ],
    ],
];

export default function KeysdPage() {
    return (
        <AppShell
            toolName="Keyboard shortcuts"
            page=""

            overlay={(size) => (
                <OverlayDialog
                    placement={size === 'phone' ? 'sheet' : 'center'}
                    width={560}
                    title="Keyboard shortcuts"
                    action={<OverlayText kind="link-xs">{t('Change in Settings')}</OverlayText>}
                >
                    <OverlayInput
                        label="Search shortcuts"
                        placeholder={t('Search shortcuts')}
                        kind="search"
                        icon={Search01Icon}
                    />
                    {GROUPS.map(([group, rows]) => (
                        <Fragment key={group}>
                            <ShortcutGroup label={group} />
                            {rows.map(([label, keys]) => (
                                <ShortcutRow key={label} label={label} keys={keys} />
                            ))}
                        </Fragment>
                    ))}
                </OverlayDialog>
            )}
        >
            {(size) => <ToolBackdrop size={size} />}
        </AppShell>
    );
}
