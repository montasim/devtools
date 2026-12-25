import {
    Bookmark02Icon,
    Download04Icon,
    HelpCircleIcon,
    Share08Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';
import { CodeBlock, CodeSurface, PaneRow } from '@/components/ui/code';
import { BarSpacer, FileChip, TaskBar, TaskTitle, WorkspaceFrame } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { downloadText } from '@/lib/download';
import { t } from '@/lib/language';

const INPUT = ['{"orders":[{"id":"A1","total":120},', '{"id":"A2","total":85.5}]}'];
const OUTPUT = [
    '{',
    '  "orders": [',
    '    { "id": "A1", "total": 120 },',
    '    { "id": "A2", "total": 85.5 }',
    '  ]',
    '}',
];

export function ToolBackdrop({ size }: { size: WorkspaceSize }) {
    const navigate = useNavigate();
    const open = (pageId: string, state: string) =>
        void navigate({ to: '/design/pages/$pageId', params: { pageId }, search: { state } });
    return (
        <WorkspaceFrame>
            <TaskBar>
                <TaskTitle title="JSON formatter" />
                <FileChip name="orders.json" />
                <BarSpacer />
                {size === 'phone' ? null : (
                    <>
                        <Button variant="ghost" onClick={() => open('guide', 'ready')}>
                            <HugeiconsIcon icon={HelpCircleIcon} />
                            {t('Guide')}
                        </Button>
                        <Button onClick={() => open('save', 'empty')}>
                            <HugeiconsIcon icon={Bookmark02Icon} />
                            {t('Save')}
                        </Button>
                        <Button onClick={() => open('save', 'ready')}>
                            <HugeiconsIcon icon={Share08Icon} />
                            {t('Share')}
                        </Button>
                    </>
                )}
                <Button
                    variant="primary"
                    onClick={() =>
                        downloadText('orders.json', OUTPUT.join('\n'), 'application/json')
                    }
                >
                    <HugeiconsIcon icon={Download04Icon} />
                    {t('Download')}
                </Button>
            </TaskBar>
            <PaneRow>
                <CodeSurface overflow="clip">
                    <CodeBlock lines={INPUT} />
                </CodeSurface>
                <CodeSurface overflow="clip">
                    <CodeBlock lines={OUTPUT} />
                </CodeSurface>
            </PaneRow>
        </WorkspaceFrame>
    );
}
