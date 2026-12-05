import { Clock01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { parseInput, relativeTime } from '@legacy/timestamp/utils/timestamp-operations';
import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { timestampRows } from '../convert';
import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

/** Timestamp: a Unix time or a date in the bar, every way of writing that moment below. */
export default function Timestamp({ operation }: { operation: Operation }) {
    const [preferred, setPreferred] = usePreference('timestamp.input', '');
    const [pasted, setPasted] = useState(operation.initialInput?.trim());
    const input = pasted ?? preferred;
    const setInput = pasted === undefined ? setPreferred : setPasted;
    // "3 minutes ago" keeps up with the clock
    const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
    useEffect(() => {
        const id = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
        return () => window.clearInterval(id);
    }, []);

    const parsed = useMemo(() => (input.trim() ? parseInput(input) : null), [input]);
    const rows = useMemo<ValueRow[]>(() => {
        if (!parsed?.isValid) return [];
        return timestampRows(parsed, Intl.DateTimeFormat().resolvedOptions().timeZone);
    }, [parsed]);
    const relative = parsed?.isValid ? relativeTime(parsed.unix, now) : '';
    const shown: ValueRow[] = rows.length
        ? [
              rows[0],
              rows[1],
              { label: 'Relative', value: relative, plain: true, current: true, ticking: true },
              ...rows.slice(2),
          ]
        : [];

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? rowsReport(rows, `Timestamp ${input.trim()}`) : undefined);
    }, [input, publish, rows]);

    const nowAs = (kind: 's' | 'ms' | 'iso') => {
        const ms = Date.now();
        setInput(
            kind === 's'
                ? String(Math.floor(ms / 1000))
                : kind === 'ms'
                  ? String(ms)
                  : new Date(ms).toISOString(),
        );
    };
    return (
        <Card label="Timestamp converter">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => nowAs('s')}
                        >
                            Now
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => nowAs('ms')}
                        >
                            Now (ms)
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => nowAs('iso')}
                        >
                            Now (ISO)
                        </Button>
                        {rows.length > 0 && (
                            <>
                                <PaneDivider />
                                <ResultActions operation={operation} filename="timestamp.txt" />
                            </>
                        )}
                    </>
                }
            >
                <TextBox
                    label="Timestamp or date"
                    icon={Clock01Icon}
                    value={input}
                    onChange={setInput}
                    placeholder="1735689600, 1735689600000, 2025-01-01T00:00:00Z or any date"
                    mono
                    className="sm:max-w-xl"
                />
            </Bar>
            <Motion
                motionKey={parsed ? (parsed.isValid ? 'ok' : 'error') : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!parsed ? (
                    <Empty task="timestamp-convert" title="The converted time will appear here">
                        Type a Unix time (seconds or milliseconds) or any date in the bar above, or
                        use one of the Now buttons.
                    </Empty>
                ) : !parsed.isValid ? (
                    <div className="p-4">
                        <ToolError message="That isn’t a time we can read. Try seconds (1735689600), milliseconds (1735689600000) or a date like 2025-01-01 12:00." />
                    </div>
                ) : (
                    <ValueRows rows={shown} />
                )}
            </Motion>
        </Card>
    );
}
