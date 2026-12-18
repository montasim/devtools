import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DevBuildOutput } from '@/components/page-types/dev-build-output';
import { DevBuildStatus } from '@/components/page-types/dev-build-status';
import { DEV_BUILD_TOOLS } from '@/components/page-types/dev-build-tools';
import { MockDataResult } from '@/components/page-types/mock-data-result';
import { MockDataStatus } from '@/components/page-types/mock-data-status';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { CodeText, CopyButton, Pane, PaneRow, StatusNote } from '@/components/ui/code';
import { ControlRow, FormPanel, ResultPanel, StackedPanels } from '@/components/ui/figures';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { BarSpacer, InspectorField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { MOCK_TOOLS } from '@/hooks/use-mock-data';
import { EXAMPLE_TOOLS } from '@/lib/tool-settings';
import { useHydrated } from '@/hooks/use-hydrated';
import { useToolRun } from '@/hooks/use-tool-run';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { cronSchedule, WEEK_DAYS, type CronSchedule } from '@/lib/cron-schedule';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    work: {
        title: 'Listing the next runs',
        steps: [
            { label: 'Read the schedule', seconds: 0.5 },
            { label: 'Check the dates', seconds: 2, total: 365, unit: 'days' },
        ],
    },
    error: {
        title: 'That day doesn’t exist in every month',
        detail: 'Day 31 never comes in February, April, June, September or November, so those months are skipped.',
        action: 'Use the last day',
    },
    warning: {
        title: 'Runs very often',
        detail: 'Every minute is 1,440 runs a day. Make sure that’s intended.',
    },
};

const PRESETS = ['Every hour', 'Weekdays 9:00', 'Every 15 min', 'Monthly'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type Preset = { fields: string[]; days: string[] };

const SCHEDULES: Record<string, Preset> = {
    'Every hour': { fields: ['0', 'Every hour', 'Every day', 'Every month'], days: WEEK_DAYS },
    'Weekdays 9:00': {
        fields: ['0', '9', 'Every day', 'Every month'],
        days: WEEK_DAYS.slice(0, 5),
    },
    'Every 15 min': {
        fields: ['Every 15', 'Every hour', 'Every day', 'Every month'],
        days: WEEK_DAYS,
    },
    Monthly: { fields: ['0', '0', '1', 'Every month'], days: WEEK_DAYS },
};

const FIELD_LABELS = ['Minute', 'Hour', 'Day of month', 'Month'];

function scheduleLines(schedule: CronSchedule, format: string) {
    if ('error' in schedule) return [];
    if (format === 'systemd') return ['[Timer]', schedule.systemd, 'Persistent=true'];
    if (format === 'github') return ['on:', '  schedule:', `    - cron: '${schedule.cron}'`];
    return [schedule.cron];
}

console.assert(
    scheduleLines(cronSchedule(['0', '0', '1', 'Every month'], WEEK_DAYS), 'github')[2] ===
        "    - cron: '0 0 1 * *'",
    'GitHub Actions wraps the cron line in a schedule',
);

function form(
    fields: string[],
    days: string[],
    onField: (index: number, value: string) => void,
    onDays: (next: string[]) => void,
) {
    return (
        <FormPanel>
            {FIELD_LABELS.map((label, index) => (
                <InspectorField key={label} label={label}>
                    <Input
                        width="full"
                        value={fields[index] ?? ''}
                        onChange={(event) => onField(index, event.target.value)}
                        aria-label={label}
                    />
                </InspectorField>
            ))}
            <InspectorField label="Day of week">
                <ToggleGroup
                    type="multiple"
                    value={days}
                    onValueChange={onDays}
                    aria-label="Day of week"
                >
                    {DAYS.map((day) => (
                        <ToggleGroupItem key={day} value={day.toLowerCase()}>
                            {day}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </InspectorField>
        </FormPanel>
    );
}

function output(schedule: CronSchedule, format: string, onFormat: (next: string) => void) {
    const lines = scheduleLines(schedule, format);
    const runs = 'runs' in schedule ? schedule.runs : [];
    return (
        <ResultPanel>
            {lines.map((line) => (
                <CodeText key={line} size={lines.length === 1 ? 'lg' : undefined}>
                    {line}
                </CodeText>
            ))}
            <Text size="lg">{'error' in schedule ? schedule.error : schedule.words}</Text>
            <InspectorField label="Next runs, your time zone">
                {runs.length ? (
                    runs.map((run) => <CodeText key={run}>{run}</CodeText>)
                ) : (
                    <Text tone="muted">
                        {'error' in schedule ? 'Fix the field above' : 'No run in the next 5 years'}
                    </Text>
                )}
            </InspectorField>
            <ControlRow>
                <ToggleGroup
                    type="single"
                    value={format}
                    aria-label="Format"
                    onValueChange={(next) => {
                        if (next) onFormat(next);
                    }}
                >
                    <ToggleGroupItem value="cron">Cron</ToggleGroupItem>
                    <ToggleGroupItem value="systemd">systemd</ToggleGroupItem>
                    <ToggleGroupItem value="github">GitHub Actions</ToggleGroupItem>
                </ToggleGroup>
                <CopyButton text={lines.join('\n')} />
            </ControlRow>
        </ResultPanel>
    );
}

const OWN_STATES: ToolStates = {
    work: { title: 'Building the result', steps: [{ label: 'Apply the settings', seconds: 1 }] },
    error: {
        title: 'Check the settings',
        detail: 'One of the values can’t be used. The result keeps the last valid one.',
    },
    warning: {
        title: 'Large result',
        detail: 'This makes a lot of output; the preview shows the start.',
    },
};

const MOCK_DOWNLOADS: Record<string, string[]> = {
    'mock-data-generator': ['JSON', 'CSV', 'SQL', 'TypeScript'],
    'mock-csv-generator': ['CSV'],
    'mock-json-generator': ['JSON'],
};

const NO_VALUES: Record<string, ToolValue> = {};

const HISTORY: HistorySeed[] = [
    { label: 'Every weekday', kind: 'setting', minutesAgo: 18 },
    { label: 'At 09:00', kind: 'setting', minutesAgo: 17 },
    { label: 'Day 31', kind: 'edit', minutesAgo: 9 },
    { label: 'Copy the cron line', kind: 'export', minutesAgo: 2 },
];

export function DevBuildPage({ title = 'Cron expression helper', tasks, state }: PageTypeProps) {
    const [preset, setPreset] = useState('Weekdays 9:00');
    const [format, setFormat] = useState('cron');
    const [fields, setFields] = useState(SCHEDULES['Weekdays 9:00']?.fields ?? []);
    const [days, setDays] = useState(SCHEDULES['Weekdays 9:00']?.days ?? []);
    const hydrated = useHydrated();
    const schedule = cronSchedule(fields, days, hydrated ? new Date() : undefined);
    const choose = (choice: string) => {
        setPreset(choice);
        setFields(SCHEDULES[choice]?.fields ?? fields);
        setDays(SCHEDULES[choice]?.days ?? days);
    };
    const shownForm = form(
        fields,
        days,
        (index, value) => {
            setPreset('');
            setFields(fields.map((field, at) => (at === index ? value : field)));
        },
        (next) => {
            setPreset('');
            setDays(next);
        },
    );
    const shownOutput = output(schedule, format, setFormat);
    const identity = useToolIdentity();
    const lines = identity ? DEV_BUILD_TOOLS[identity.id] : undefined;
    const example = !identity || identity.id === EXAMPLE_TOOLS['dev-build'];
    const mock = identity && MOCK_TOOLS.has(identity.id) ? identity.id : undefined;
    const definition = toolDefinition(identity?.id);
    const values = useToolValuesStore((store) =>
        definition ? (store.tools[definition.id] ?? NO_VALUES) : NO_VALUES,
    );
    const run = useToolRun(definition, null, values);
    return (
        <ToolWorkspace
            history={
                example
                    ? HISTORY
                    : [{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]
            }
            state={state}
            states={example ? STATES : OWN_STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            run={definition ? run : undefined}
            formResult={mock ? <MockDataResult /> : lines ? <DevBuildOutput /> : undefined}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (example
                    ? ['Crontab line', 'systemd timer']
                    : (MOCK_DOWNLOADS[mock ?? ''] ?? ['Result as text'])
                ).map((label) => ({ label })),
            }}
            options={
                <>
                    <StatusNote>Presets</StatusNote>
                    {PRESETS.map((choice) => (
                        <Button
                            key={choice}
                            size="field"
                            aria-pressed={choice === preset}
                            onClick={() => choose(choice)}
                        >
                            {choice}
                        </Button>
                    ))}
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <StackedPanels>
                        {shownOutput}
                        {shownForm}
                    </StackedPanels>
                ) : (
                    <PaneRow>
                        <Pane width="form-lg">{shownForm}</Pane>
                        {shownOutput}
                    </PaneRow>
                )
            }
            status={
                mock ? (
                    <MockDataStatus />
                ) : lines ? (
                    <DevBuildStatus />
                ) : (
                    <>
                        {'error' in schedule ? (
                            <StatusNote tone="danger" icon={AlertCircleIcon}>
                                Check the fields
                            </StatusNote>
                        ) : (
                            <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                                Valid
                            </StatusNote>
                        )}
                        {'nextIn' in schedule && schedule.nextIn ? (
                            <StatusNote>Next run in {schedule.nextIn}</StatusNote>
                        ) : null}
                        <BarSpacer />
                        <StatusNote>Updates as you change it</StatusNote>
                    </>
                )
            }
        />
    );
}
