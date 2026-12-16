import {
    Bookmark02Icon,
    Download04Icon,
    HelpCircleIcon,
    Share08Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { CodeBlock, CodeSurface, PaneRow } from '@/components/ui/code';
import { BarSpacer, FileChip, TaskBar, TaskTitle, WorkspaceFrame } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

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
    return (
        <WorkspaceFrame>
            <TaskBar>
                <TaskTitle title="JSON formatter" />
                <FileChip name="orders.json" />
                <BarSpacer />
                {size === 'phone' ? null : (
                    <>
                        <Button variant="ghost">
                            <HugeiconsIcon icon={HelpCircleIcon} />
                            Guide
                        </Button>
                        <Button>
                            <HugeiconsIcon icon={Bookmark02Icon} />
                            Save
                        </Button>
                        <Button>
                            <HugeiconsIcon icon={Share08Icon} />
                            Share
                        </Button>
                    </>
                )}
                <Button variant="primary">
                    <HugeiconsIcon icon={Download04Icon} />
                    Download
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
