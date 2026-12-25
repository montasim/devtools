import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { Text } from '@/components/ui/typography';
import { Canvas } from '@/components/ui/workspace';
import { t } from '@/lib/language';

export function PendingPage({ title = 'Tool', tasks }: PageTypeProps) {
    return (
        <ToolWorkspace
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{ label: 'Download', menuLabel: 'Download options', items: [] }}
            main={
                <Canvas>
                    <Text tone="muted">{t('This page type isn’t built yet.')}</Text>
                </Canvas>
            }
        />
    );
}
