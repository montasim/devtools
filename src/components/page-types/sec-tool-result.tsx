import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { SecToolSkeleton } from '@/components/page-types/sec-tool-skeleton';
import type { SecToolSetup } from '@/components/page-types/sec-tool-setups';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/code';
import { ControlRow, Meter, ResultCard, SecretValue } from '@/components/ui/figures';
import { KeyBlock } from '@/components/ui/key-block';
import { SecretSkeleton } from '@/components/ui/secret-skeleton';
import { TextSkeleton } from '@/components/ui/skeleton';
import { ResultEmpty } from '@/components/ui/result-empty';
import { Text } from '@/components/ui/typography';
import { ValueList } from '@/components/ui/value-list';
import { Canvas, KeyValue } from '@/components/ui/workspace';
import type { ToolRun } from '@/hooks/use-tool-run';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { labelOf, strengthOf } from '@/lib/secret-summary';
import type { TotpResult } from '@/tools/security/totp';
import { t } from '@/lib/language';

const spaced = (code: string) =>
    code.length > 4 ? `${code.slice(0, code.length / 2)} ${code.slice(code.length / 2)}` : code;

export function SecToolResult({
    setup,
    run,
    size,
    now,
    missing,
}: {
    setup: SecToolSetup;
    run: ToolRun;
    size: WorkspaceSize;
    now: number;
    missing?: { title: string; hint: string };
}) {
    const card = size === 'phone' ? 'full' : 'md';
    if (missing) return <ResultEmpty title={missing.title} hint={missing.hint} />;
    const waitingFor = run.status === 'work' ? setup.lengthOf?.(run.options ?? {}) : undefined;
    const old = setup.lengthOf ? undefined : run.previous;
    const shown = run.status === 'ready' ? run.result : old;
    if (shown === undefined && !waitingFor)
        return run.status === 'error' ? (
            <ResultEmpty title="Nothing made yet" hint={run.error?.detail} />
        ) : (
            <SecToolSkeleton setup={setup} size={card} options={run.options} />
        );
    const summary =
        run.status === 'ready'
            ? run.summary
            : waitingFor && !setup.isCheck?.(run.options ?? {})
              ? (run.tool?.summary('', run.options, null) ?? [])
              : [];
    const fresh = (
        <Button size="sm" onClick={run.retry}>
            <HugeiconsIcon icon={RefreshIcon} />
            {t('New')}
        </Button>
    );
    if (setup.kind === 'totp') {
        const result = shown as TotpResult;
        const left = now ? result.period - (Math.floor(now / 1000) % result.period) : result.period;
        return (
            <Canvas align="column" gap="lg" pad="lg">
                <ResultCard size={card}>
                    <Text tone="muted" size="xs">
                        {result.account ?? t('Current code')}
                    </Text>
                    <SecretValue size="lg">{spaced(result.code)}</SecretValue>
                    <ControlRow>
                        <CopyButton text={result.code} />
                    </ControlRow>
                    <Meter
                        label="Valid for"
                        value={`${left} s`}
                        percent={Math.round((left / result.period) * 100)}
                    />
                    <KeyValue label="Previous">{spaced(result.previous)}</KeyValue>
                    <KeyValue label="Next">{spaced(result.next)}</KeyValue>
                    <Text tone="muted" size="xs">
                        {t('{{a}} digits · {{b}} · new code every {{c}} s', {
                            a: result.digits,
                            b: result.algorithm,
                            c: result.period,
                        })}
                    </Text>
                </ResultCard>
            </Canvas>
        );
    }
    if (setup.kind === 'keys') {
        const fingerprint = (shown as { fingerprint: string }).fingerprint;
        return (
            <Canvas align="column" gap="lg" pad="lg">
                <ResultCard size={card}>
                    <Text tone="muted" size="xs">
                        {summary[0] ?? setup.work}
                    </Text>
                    <KeyValue label="Fingerprint">{fingerprint}</KeyValue>
                    {(setup.parts?.(shown) ?? []).map((part) => (
                        <KeyBlock
                            key={part.label}
                            label={part.label}
                            text={part.text}
                            secret={part.secret}
                        />
                    ))}
                    <ControlRow>{fresh}</ControlRow>
                </ResultCard>
            </Canvas>
        );
    }
    if (setup.isCheck?.(run.options ?? {}))
        return (
            <Canvas align="column" gap="lg" pad="lg">
                <ResultCard size={card}>
                    <Text tone="muted" size="xs">
                        {summary[0] ?? setup.work}
                    </Text>
                    <Text size="lg">
                        {waitingFor ? <TextSkeleton width="32ch" /> : t(String(shown))}
                    </Text>
                </ResultCard>
            </Canvas>
        );
    const lines = String(shown ?? '').split('\n');
    const strength = strengthOf(summary);
    const detail = labelOf(summary);
    return (
        <Canvas align="column" gap="lg" pad="lg">
            <ResultCard size={card}>
                <Text tone="muted" size="xs">
                    {detail || setup.work}
                </Text>
                {waitingFor ? (
                    <SecretSkeleton look="value" lines={['x'.repeat(waitingFor)]} />
                ) : lines.length === 1 ? (
                    <SecretValue size="md">{lines[0]}</SecretValue>
                ) : (
                    <ValueList values={lines} />
                )}
                <ControlRow>
                    <CopyButton
                        label={lines.length === 1 ? 'Copy' : 'Copy all'}
                        text={String(shown ?? '')}
                    />
                    {fresh}
                </ControlRow>
                {strength ? (
                    <Meter label="Strength" value={strength.value} percent={strength.percent} />
                ) : null}
            </ResultCard>
        </Canvas>
    );
}
