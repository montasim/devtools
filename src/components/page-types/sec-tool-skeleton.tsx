import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { KeyPart, SecToolSetup } from '@/components/page-types/sec-tool-setups';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/code';
import { ControlRow, Meter, ResultCard } from '@/components/ui/figures';
import { KeyBlock } from '@/components/ui/key-block';
import { SecretSkeleton } from '@/components/ui/secret-skeleton';
import { TextSkeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/typography';
import { ValueList } from '@/components/ui/value-list';
import { Canvas, KeyValue } from '@/components/ui/workspace';
import { useOwnValues } from '@/hooks/use-own-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { labelOf, strengthOf } from '@/lib/secret-summary';
import { keyName, type KeyType } from '@/lib/ssh-keys';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const LENGTHS: Record<string, number> = {
    'password-generator': 16,
    'pin-generator': 6,
    'random-hex-generator': 32,
    'random-string-generator': 16,
    'random-base64-generator': 44,
    'secret-key-generator': 43,
    'nano-id-generator': 21,
};
const SHAPES: Record<string, string> = {
    'passphrase-generator': Array(4).fill('x'.repeat(7)).join('-'),
    'uuid-generator': [8, 4, 4, 4, 12].map((length) => 'x'.repeat(length)).join('-'),
};
const PEM = (lines: number) => [
    'x'.repeat(26),
    ...Array.from({ length: lines }, () => 'x'.repeat(64)),
    'x'.repeat(24),
];
const WRAPPED = ['x'.repeat(66), 'x'.repeat(14)];
const KEYS: Record<string, string[][]> = {
    'key-pair-generator': [PEM(1), WRAPPED],
    'ssh-key-generator': [WRAPPED],
    'rsa-key-generator': [PEM(7)],
};

const keyLabel = ({ algorithm, type, size }: Record<string, unknown>) =>
    size ? `RSA ${String(size)} bits` : keyName(String(algorithm ?? type) as KeyType);

export function SecToolSkeleton({
    setup,
    size,
    options,
}: {
    setup: SecToolSetup;
    size: 'full' | 'md';
    options: Record<string, unknown>;
}) {
    const id = useToolIdentity()?.id ?? '';
    const values = useOwnValues(id);
    const many = Math.min(Number(values.count) || 1, 20);
    const parts: KeyPart[] = setup.parts?.({}) ?? [];
    const line = SHAPES[id] ?? 'x'.repeat(LENGTHS[id] ?? 24);
    const summary =
        setup.kind === 'value'
            ? (toolDefinition(id)?.summary(Array(many).fill(line).join('\n'), options, null) ?? [])
            : [];
    const label = setup.kind === 'keys' ? keyLabel(options) : labelOf(summary) || setup.work;
    const strength = strengthOf(summary);
    const fresh = (
        <Button size="sm">
            <HugeiconsIcon icon={RefreshIcon} />
            {t('New')}
        </Button>
    );
    return (
        <SkeletonRegion label={setup.work}>
            <Canvas align="column" gap="lg" pad="lg">
                <ResultCard size={size}>
                    <Text tone="muted" size="xs">
                        {label}
                    </Text>
                    {setup.kind === 'keys' ? (
                        <>
                            <KeyValue label="Fingerprint">
                                <TextSkeleton width="24ch" />
                            </KeyValue>
                            {parts.map((part, index) => (
                                <KeyBlock
                                    key={part.label}
                                    label={part.label}
                                    secret={part.secret}
                                    waiting={KEYS[id]?.[index]}
                                />
                            ))}
                            <ControlRow>{fresh}</ControlRow>
                        </>
                    ) : (
                        <>
                            {many > 1 ? (
                                <ValueList
                                    values={Array.from({ length: many }, () => '')}
                                    like={line}
                                />
                            ) : (
                                <SecretSkeleton look="value" lines={[line]} />
                            )}
                            <ControlRow>
                                <CopyButton
                                    label={many > 1 ? 'Copy all' : 'Copy'}
                                    text=""
                                    disabled={false}
                                />
                                {setup.kind === 'value' ? fresh : null}
                            </ControlRow>
                            {strength ? (
                                <Meter
                                    label="Strength"
                                    value={strength.value}
                                    percent={strength.percent}
                                />
                            ) : null}
                        </>
                    )}
                </ResultCard>
            </Canvas>
        </SkeletonRegion>
    );
}
