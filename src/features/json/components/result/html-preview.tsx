import { useMemo } from 'react';

import { cn } from '@/lib/utils';
import { useThemeStore } from '@/stores/theme-store';

import { markdownPage } from '../../engine';

/**
 * Rendered Markdown in a sandboxed frame: scripts can't run (pasted or shared Markdown may contain
 * HTML), links open in a new tab, and the page follows the app's light/dark theme.
 */
export function HtmlPreview({ html, className }: { html: string; className?: string }) {
    const dark = useThemeStore((s) => s.theme === 'dark');
    const page = useMemo(() => markdownPage(html, { dark }), [html, dark]);
    return (
        <iframe
            title="Rendered preview"
            srcDoc={page}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            className={cn('block h-full min-h-[320px] w-full border-0 bg-transparent', className)}
        />
    );
}
