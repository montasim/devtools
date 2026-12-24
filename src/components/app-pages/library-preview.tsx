import type { LibraryItem } from '@/components/app-pages/library-data';
import {
    RecentCode,
    RecentInvoice,
    RecentPages,
    RecentPalette,
    RecentPhoto,
} from '@/components/ui/launcher';
import { isDiffTool } from '@/lib/diff-look';

export function LibraryPreview({ item }: { item: LibraryItem }) {
    if (item.kind === 'invoice')
        return <RecentInvoice title="Invoice" total={item.detail.replace(/^.*total /i, '')} />;
    if (item.kind === 'photo') return <RecentPhoto />;
    if (item.kind === 'pages') return <RecentPages />;
    if (item.kind === 'palette') return <RecentPalette colors={item.preview} />;
    return <RecentCode lines={item.preview} diff={isDiffTool(item.reopen?.toolId)} />;
}
