import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton } from '@/components/ui/code';
import { ColorResultGrid } from '@/components/ui/color-result';
import { ControlRow, Meter, ResultCard, SecretValue } from '@/components/ui/figures';
import { ResultEmpty } from '@/components/ui/result-empty';
import { SecretSkeleton } from '@/components/ui/secret-skeleton';
import { Text } from '@/components/ui/typography';
import { Canvas } from '@/components/ui/workspace';
import { useHydrated } from '@/hooks/use-hydrated';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { t } from '@/lib/language';

export type SecGenMade = { lines: string[]; label: string; detail: string; meter?: number };

export function SecGenResult({
    made,
    look,
    size,
    onNew,
}: {
    made: SecGenMade;
    look: 'value' | 'list' | 'colors';
    size: WorkspaceSize;
    onNew: () => void;
}) {
    const hydrated = useHydrated();
    const { lines, label, detail, meter } = made;
    if (!lines.length) return <ResultEmpty title={label} hint={detail} />;
    return (
        <Canvas align="column" gap="lg" pad="lg">
            <ResultCard size={size === 'phone' ? 'full' : look === 'colors' ? 'sm' : 'md'}>
                <Text tone="muted" size="xs">
                    {label}
                </Text>
                {!hydrated ? (
                    <SecretSkeleton look={look} lines={lines} />
                ) : look === 'colors' ? (
                    <ColorResultGrid colors={lines} />
                ) : look === 'list' ? (
                    <CodeBlock lines={lines} boxed wrap />
                ) : (
                    <SecretValue size="md">{lines[0]}</SecretValue>
                )}
                <ControlRow>
                    <CopyButton
                        label={look === 'colors' ? 'Copy all' : undefined}
                        text={lines.join('\n')}
                    />
                    <Button size="sm" onClick={onNew}>
                        <HugeiconsIcon icon={RefreshIcon} />
                        {t('New')}
                    </Button>
                </ControlRow>
                {meter ? (
                    <Meter label="Strength" value={detail} percent={meter} />
                ) : (
                    <Text tone="muted" size="xs">
                        {hydrated ? detail : detail.replace(/\d+(\.\d+)?/g, '–')}
                    </Text>
                )}
            </ResultCard>
        </Canvas>
    );
}
