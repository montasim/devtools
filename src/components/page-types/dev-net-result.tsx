import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { DevNetTool } from '@/components/page-types/dev-net-tools';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pane, PaneToolbar, Placeholder, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { BarSpacer } from '@/components/ui/workspace';
import { useNetTool } from '@/hooks/use-net-tool';

export function DevNetResult({ tool: base, onRun }: { tool: DevNetTool; onRun: () => void }) {
    const tool = useNetTool(base);
    return (
        <Pane>
            <PaneToolbar>
                <Badge tone={tool.tone}>{tool.verdict}</Badge>
                <StatusNote>{tool.note}</StatusNote>
                <BarSpacer />
                <Button variant="primary" size="sm" onClick={onRun}>
                    <HugeiconsIcon icon={RefreshIcon} />
                    {tool.action}
                </Button>
            </PaneToolbar>
            {tool.rows.length ? (
                <DataTable columns={tool.columns} rows={tool.rows} />
            ) : (
                <Placeholder tone="muted">{tool.note}</Placeholder>
            )}
        </Pane>
    );
}
