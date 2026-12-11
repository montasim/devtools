import { CheckmarkCircle02Icon, RefreshIcon, SearchList01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { NANO_ALPHABET_PRESETS, NANO_SIZE_OPTIONS } from '@legacy/id/utils/id-operations';
import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import type { TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import {
    checkId,
    idTime,
    makeIds,
    VERSIONS,
    type IdKind as Kind,
    type Version,
} from '../ids-engine';
import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

const KIND: Partial<Record<TaskId, Kind>> = {
    'id-uuid': 'uuid',
    'id-ulid': 'ulid',
    'id-nanoid': 'nanoid',
};
const COUNTS = ['1', '5', '10', '25', '50'].map((value) => ({ value, label: value }));
/** UUID, ULID and Nano ID: settings in the bar, fresh IDs on arrival and whenever a setting changes. */
export default function Ids({ task, operation }: { task: TaskId; operation: Operation }) {
    const kind = KIND[task] ?? 'uuid';
    const [version, setVersion] = usePreference<Version>('ids.version', 'v4');
    const [count, setCount] = usePreference('ids.count', '5');
    const [size, setSize] = usePreference('ids.nano.size', '21');
    const [preset, setPreset] = usePreference('ids.nano.alphabet', NANO_ALPHABET_PRESETS[0].value);
    const alphabet =
        NANO_ALPHABET_PRESETS.find((p) => p.value === preset)?.alphabet ??
        NANO_ALPHABET_PRESETS[0].alphabet;
    const [round, setRound] = useState(0);
    const [check, setCheck] = useState('');
    useHandedInput(operation.initialInput, check, setCheck);

    // The IDs: new on arrival, on Generate, and whenever a setting changes
    const ids = useMemo(() => {
        void round;
        return makeIds(kind, { count: Number(count), version, size: Number(size), alphabet });
    }, [alphabet, count, kind, round, size, version]);

    const rows = useMemo<ValueRow[]>(
        () =>
            ids.map((id, i) => ({
                label: `${kind === 'nanoid' ? 'Nano ID' : kind.toUpperCase()} ${i + 1}`,
                value: id,
                detail: idTime(kind, version, id),
            })),
        [ids, kind, version],
    );

    const { publish } = operation;
    useEffect(() => {
        publish({ ...rowsReport(rows), text: ids.join('\n') });
    }, [ids, publish, rows]);

    // Checking an ID someone gave you
    const verdict = (() => {
        const v = check.trim();
        if (!v) return null;
        return checkId(kind, v, { size: Number(size), alphabet });
    })();

    const noun = kind === 'nanoid' ? 'Nano IDs' : `${kind.toUpperCase()}s`;
    return (
        <Card label={`${noun} generator`}>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <ResultActions
                            operation={operation}
                            copyLabel={`all ${noun}`}
                            filename={`${kind}s.txt`}
                        />
                        <PaneDivider />
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => setRound(round + 1)}
                        >
                            <HugeiconsIcon
                                key={ids[0]}
                                icon={RefreshIcon}
                                size={14}
                                className="sec-turn"
                            />
                            Generate
                        </Button>
                    </>
                }
            >
                {kind === 'uuid' && (
                    <BarSelect
                        label="Version"
                        value={version}
                        onChange={setVersion}
                        options={VERSIONS}
                    />
                )}
                {kind === 'nanoid' && (
                    <>
                        <BarSelect
                            label="Length"
                            value={size}
                            onChange={setSize}
                            options={NANO_SIZE_OPTIONS.map((n) => ({
                                value: String(n),
                                label: `${n} chars`,
                            }))}
                        />
                        <BarSelect
                            label="Alphabet"
                            value={preset}
                            onChange={setPreset}
                            options={NANO_ALPHABET_PRESETS.map((p) => ({
                                value: p.value,
                                label: p.label,
                            }))}
                        />
                    </>
                )}
                <BarSelect label="How many" value={count} onChange={setCount} options={COUNTS} />
                <TextBox
                    label={`Check a ${kind === 'nanoid' ? 'Nano ID' : kind.toUpperCase()}`}
                    icon={SearchList01Icon}
                    value={check}
                    onChange={setCheck}
                    placeholder={`Paste a ${kind === 'nanoid' ? 'Nano ID' : kind.toUpperCase()} to check it`}
                    mono
                    className="sm:max-w-sm"
                    invalid={verdict && !verdict.ok ? verdict.text : undefined}
                />
                {verdict?.ok && (
                    <span className="sec-pop flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
                        {verdict.text}
                    </span>
                )}
            </Bar>
            <Motion
                motionKey={ids.join()}
                className={cn('ws-scroll min-h-0 flex-1 overflow-y-auto')}
            >
                <ValueRows rows={rows} />
            </Motion>
        </Card>
    );
}
