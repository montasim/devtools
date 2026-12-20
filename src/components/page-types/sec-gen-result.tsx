import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import type { SecGenTool } from '@/components/page-types/sec-gen-tools';
import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton } from '@/components/ui/code';
import { ColorValue } from '@/components/ui/design';
import { ControlRow, Meter, ResultCard, SecretValue } from '@/components/ui/figures';
import { LinesSkeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/typography';
import { Canvas } from '@/components/ui/workspace';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { randomNumbers } from '@/lib/calc-results';
import { generate } from '@/lib/sec-gen';

const freshPool = () => crypto.getRandomValues(new Uint8Array(16384));

export function SecGenResult({ tool, size }: { tool: SecGenTool; size: WorkspaceSize }) {
    const hydrated = useHydrated();
    const [first] = useState(freshPool);
    const [fresh, setFresh] = useState<Uint8Array>();
    const pool = fresh ?? first;
    const ctx = useToolValues();
    const identity = useToolIdentity();
    if (!hydrated) return <LinesSkeleton />;
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const id = identity?.id ?? '';
    const made = tool.numbers ? undefined : generate(id, values, pool);
    const lines = tool.numbers ? randomNumbers(values, pool) : (made?.lines ?? []);
    const label = made?.label ?? tool.label;
    const detail = made?.detail ?? tool.detail;
    const meter = made ? made.meter : tool.meter;
    const phone = size === 'phone';
    return (
        <Canvas align="column" gap="lg" pad="lg">
            <ResultCard size={phone ? 'full' : 'md'}>
                <Text tone="muted" size="xs">
                    {tool.numbers
                        ? `${lines.length} numbers from ${String(values.min ?? 1)} to ${String(values.max ?? 100)}`
                        : label}
                </Text>
                {tool.kind === 'list' ? (
                    <CodeBlock
                        lines={
                            id === 'random-color-generator'
                                ? lines.map((color) => (
                                      <ColorValue key={color} color={color}>
                                          {color}
                                      </ColorValue>
                                  ))
                                : lines
                        }
                        boxed
                        wrap
                        numbered={id !== 'random-color-generator'}
                    />
                ) : (
                    <SecretValue size="md">{lines[0]}</SecretValue>
                )}
                <ControlRow>
                    <CopyButton text={tool.kind === 'list' ? lines.join('\n') : (lines[0] ?? '')} />
                    <Button size="sm" onClick={() => setFresh(freshPool())}>
                        <HugeiconsIcon icon={RefreshIcon} />
                        New
                    </Button>
                </ControlRow>
                {meter ? (
                    <Meter label="Strength" value={detail} percent={meter} />
                ) : (
                    <Text tone="muted" size="xs">
                        {tool.numbers
                            ? `${values.duplicates === 'Unique' ? 'No repeats' : 'Duplicates allowed'} · ${values.order === 'Ascending' ? 'low to high' : values.order === 'Descending' ? 'high to low' : 'in the order drawn'}`
                            : detail}
                    </Text>
                )}
            </ResultCard>
        </Canvas>
    );
}
