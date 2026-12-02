import { CheckmarkCircle02Icon, RefreshIcon, SearchList01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';
import { v1 as uuidV1, v4 as uuidV4, v7 as uuidV7, validate, version as uuidVersion } from 'uuid';

import {
    generateNanoids,
    NANO_ALPHABET_PRESETS,
    NANO_SIZE_OPTIONS,
    validateNanoid,
    validateUlid,
} from '@legacy/id/utils/id-operations';
import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import type { TaskId } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

type Kind = 'uuid' | 'ulid' | 'nanoid';
const KIND: Partial<Record<TaskId, Kind>> = {
    'id-uuid': 'uuid',
    'id-ulid': 'ulid',
    'id-nanoid': 'nanoid',
};
const COUNTS = ['1', '5', '10', '25', '50'].map((value) => ({ value, label: value }));
const VERSIONS = [
    { value: 'v4', label: 'v4 · random' },
    { value: 'v7', label: 'v7 · time-ordered' },
    { value: 'v1', label: 'v1 · time + node' },
] as const;
type Version = (typeof VERSIONS)[number]['value'];

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** The moment inside a ULID: its first 10 characters are milliseconds since 1970, in base 32. */
function ulidTime(id: string): Date | null {
    let ms = 0;
    for (const ch of id.slice(0, 10).toUpperCase()) {
        const v = CROCKFORD.indexOf(ch);
        if (v < 0) return null;
        ms = ms * 32 + v;
    }
    return new Date(ms);
}
/**
 * A ULID to the spec: 10 characters of milliseconds since 1970, then 16 random characters, all
 * Crockford base 32. (The old tool encoded the bytes left-aligned, which put the time 2 bits off.)
 */
function makeUlid(now = Date.now()): string {
    let time = '';
    for (let t = now, i = 0; i < 10; i++, t = Math.floor(t / 32)) time = CROCKFORD[t % 32] + time;
    const random = crypto.getRandomValues(new Uint8Array(16));
    return time + Array.from(random, (b) => CROCKFORD[b & 31]).join('');
}

/** The moment inside a UUID v7: its first 48 bits are milliseconds since 1970. */
const uuidV7Time = (id: string) => new Date(parseInt(id.replace(/-/g, '').slice(0, 12), 16));
const when = (d: Date | null) =>
    d && !Number.isNaN(+d) ? d.toISOString().replace('.000Z', 'Z') : undefined;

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

    // The IDs: new on arrival, on Generate, and whenever a setting changes
    const ids = useMemo(() => {
        void round;
        const n = Number(count);
        if (kind === 'ulid') return Array.from({ length: n }, () => makeUlid());
        if (kind === 'nanoid') return generateNanoids(Number(size), alphabet, n);
        const make = (): string =>
            version === 'v7' ? uuidV7() : version === 'v1' ? uuidV1() : uuidV4();
        return Array.from({ length: n }, make);
    }, [alphabet, count, kind, round, size, version]);

    const rows = useMemo<ValueRow[]>(
        () =>
            ids.map((id, i) => ({
                label: `${kind === 'nanoid' ? 'Nano ID' : kind.toUpperCase()} ${i + 1}`,
                value: id,
                detail:
                    kind === 'ulid'
                        ? when(ulidTime(id))
                        : kind === 'uuid' && version === 'v7'
                          ? when(uuidV7Time(id))
                          : undefined,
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
        if (kind === 'uuid')
            return validate(v)
                ? { ok: true, text: `Valid UUID v${uuidVersion(v)}` }
                : { ok: false, text: 'Not a UUID' };
        if (kind === 'ulid')
            return validateUlid(v)
                ? { ok: true, text: `Valid ULID · ${when(ulidTime(v)) ?? ''}` }
                : { ok: false, text: '26 characters of Crockford base 32' };
        const r = validateNanoid(v, alphabet, Number(size));
        return r.valid
            ? { ok: true, text: 'Valid for these settings' }
            : { ok: false, text: r.reason ?? 'Invalid' };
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
