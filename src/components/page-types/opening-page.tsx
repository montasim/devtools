import { createPortal } from 'react-dom';

import TOOL_SETTINGS from '@/data/tool-settings.json';
import { useWorkspaceSize } from '@/hooks/use-workspace-size';
import { useToolPageScrollHost } from '@/components/ui/about-section';
import { Button } from '@/components/ui/button';
import { LinesSkeleton, Skeleton } from '@/components/ui/skeleton';
import {
    BarActions,
    BarSpacer,
    Canvas,
    Inspector,
    InspectorSection,
    TaskBar,
    TaskTitle,
    WorkspaceBody,
    WorkspaceFrame,
    WorkspaceMain,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { t } from '@/lib/language';

const SETTINGS: Record<string, { f?: { key: string; l: string }[] }> = TOOL_SETTINGS;

export function OpeningPage({ title }: { title: string }) {
    const [ref, size, measured] = useWorkspaceSize<HTMLDivElement>();
    const host = useToolPageScrollHost();
    const identity = useToolIdentity();
    const fields = SETTINGS[identity?.id ?? '']?.f ?? [];
    const bar = (
        <TaskBar>
            <TaskTitle title={title} />
            <BarSpacer />
            {size === 'phone' ? null : (
                <BarActions>
                    <Button disabled>{t('Save')}</Button>
                    <Button disabled>{t('Share')}</Button>
                    <Button variant="primary" disabled>
                        {t('Download')}
                    </Button>
                </BarActions>
            )}
        </TaskBar>
    );
    return (
        <WorkspaceFrame ref={ref} measured={measured} restoring>
            {host ? createPortal(bar, host) : bar}
            <WorkspaceBody>
                <WorkspaceMain>
                    <Canvas>
                        <LinesSkeleton />
                    </Canvas>
                </WorkspaceMain>
                {size === 'phone' ? null : (
                    <Inspector label="Settings">
                        {fields.map((field) => (
                            <InspectorSection key={field.key} title={field.l}>
                                <Skeleton shape="line" />
                            </InspectorSection>
                        ))}
                    </Inspector>
                )}
            </WorkspaceBody>
        </WorkspaceFrame>
    );
}
