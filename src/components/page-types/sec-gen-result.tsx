import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import type { SecGenTool } from '@/components/page-types/sec-gen-tools';
import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton } from '@/components/ui/code';
import { ColorValue } from '@/components/ui/design';
import { ControlRow, Meter, ResultCard, SecretValue } from '@/components/ui/figures';
import { Text } from '@/components/ui/typography';
import { Canvas, KeyValue } from '@/components/ui/workspace';
import { useKeyMaterial } from '@/hooks/use-key-pair';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { useTotp } from '@/hooks/use-totp';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { randomNumbers } from '@/lib/calc-results';
import { formatKeyPair, keyChoice } from '@/lib/key-pairs';
import { generate } from '@/lib/sec-gen';

const freshPool = () => crypto.getRandomValues(new Uint8Array(16384));

export function SecGenResult({ tool, size }: { tool: SecGenTool; size: WorkspaceSize }) {
    const [round, setRound] = useState(0);
    const hydrated = useHydrated();
    const [first] = useState(freshPool);
    const [fresh, setFresh] = useState<Uint8Array>();
    const pool = hydrated ? (fresh ?? first) : undefined;
    const ctx = useToolValues();
    const identity = useToolIdentity();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const id = identity?.id ?? '';
    const made = generate(id, values, round, pool);
    const keypair = tool.kind === 'keypair';
    const material = useKeyMaterial(keypair ? keyChoice(id, values) : '', round);
    const formatted = keypair ? formatKeyPair(id, values, material) : undefined;
    const pair = formatted && {
        ...formatted,
        lines: formatted.lines.length ? formatted.lines : undefined,
    };
    const digits = Number(values.digits ?? 6);
    const period = Math.max(1, Number(values.period ?? 30));
    const algorithm = String(values.algorithm ?? 'SHA1');
    const otp = useTotp(
        tool.kind === 'otp' ? String(values.secret ?? '') : '',
        digits,
        period,
        algorithm,
    );
    const otpLine = otp.code
        ? `${otp.code.slice(0, digits / 2)} ${otp.code.slice(digits / 2)}`
        : otp.valid
          ? '·'.repeat(digits)
          : '–'.repeat(digits);
    const lines = tool.numbers
        ? randomNumbers(values, round, pool)
        : tool.kind === 'otp'
          ? [otpLine]
          : (made?.lines ?? pair?.lines ?? tool.values[round % tool.values.length] ?? []);
    const label =
        tool.kind === 'otp' && !otp.valid
            ? 'Add the Base32 secret to see the code'
            : (made?.label ?? pair?.label ?? tool.label);
    const detail =
        tool.kind === 'otp'
            ? `${digits} digits · ${algorithm} · new code every ${period} s`
            : (made?.detail ?? pair?.detail ?? tool.detail);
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
                {tool.kind === 'list' || tool.kind === 'keypair' ? (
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
                        numbered={tool.kind === 'list' && id !== 'random-color-generator'}
                    />
                ) : (
                    <SecretValue size={phone || tool.kind !== 'otp' ? 'md' : 'lg'}>
                        {lines[0]}
                    </SecretValue>
                )}
                {tool.kind === 'keypair' ? (
                    <KeyValue label="Private key">Hidden · download it to keep it</KeyValue>
                ) : null}
                <ControlRow>
                    <CopyButton
                        label={tool.kind === 'keypair' ? 'Copy public key' : 'Copy'}
                        text={
                            tool.kind === 'list' || tool.kind === 'keypair'
                                ? lines.join('\n')
                                : lines[0]
                        }
                    />
                    {tool.kind === 'otp' ? null : (
                        <Button
                            size="sm"
                            onClick={() => {
                                setFresh(freshPool());
                                setRound(round + 1);
                            }}
                        >
                            <HugeiconsIcon icon={RefreshIcon} />
                            New
                        </Button>
                    )}
                </ControlRow>
                {tool.kind === 'otp' ? (
                    <Text tone="muted" size="xs">
                        {detail}
                    </Text>
                ) : null}
                {tool.kind === 'otp' ? (
                    <Meter
                        label="Valid for"
                        value={`${otp.left} s`}
                        percent={Math.round((otp.left / period) * 100)}
                    />
                ) : meter ? (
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
