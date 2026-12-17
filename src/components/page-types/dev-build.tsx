import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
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
const WEEK = DAYS.map((day) => day.toLowerCase());

type Schedule = {
    cron: string;
    systemd: string;
    words: string;
    fields: string[];
    days: string[];
    runs: string[];
};

const SCHEDULES: Record<string, Schedule> = {
    'Every hour': {
        cron: '0 * * * *',
        systemd: 'OnCalendar=*-*-* *:00:00',
        words: 'At minute 0 of every hour',
        fields: ['0', 'Every hour', 'Every day', 'Every month'],
        days: WEEK,
        runs: ['Mon 14 Dec 2026 10:00', 'Mon 14 Dec 2026 11:00', 'Mon 14 Dec 2026 12:00'],
    },
    'Weekdays 9:00': {
        cron: '0 9 * * 1-5',
        systemd: 'OnCalendar=Mon..Fri *-*-* 09:00:00',
        words: 'At 09:00, Monday to Friday',
        fields: ['0', '9', 'Every day', 'Every month'],
        days: WEEK.slice(0, 5),
        runs: ['Mon 14 Dec 2026 09:00', 'Tue 15 Dec 2026 09:00', 'Wed 16 Dec 2026 09:00'],
    },
    'Every 15 min': {
        cron: '*/15 * * * *',
        systemd: 'OnCalendar=*:0/15',
        words: 'Every 15 minutes',
        fields: ['Every 15', 'Every hour', 'Every day', 'Every month'],
        days: WEEK,
        runs: ['Mon 14 Dec 2026 09:15', 'Mon 14 Dec 2026 09:30', 'Mon 14 Dec 2026 09:45'],
    },
    Monthly: {
        cron: '0 0 1 * *',
        systemd: 'OnCalendar=*-*-01 00:00:00',
        words: 'At 00:00 on day 1 of every month',
        fields: ['0', '0', '1', 'Every month'],
        days: WEEK,
        runs: ['Fri 1 Jan 2027 00:00', 'Mon 1 Feb 2027 00:00', 'Mon 1 Mar 2027 00:00'],
    },
};

const FIELD_LABELS = ['Minute', 'Hour', 'Day of month', 'Month'];

function scheduleLines(schedule: Schedule, format: string) {
    if (format === 'systemd') return ['[Timer]', schedule.systemd, 'Persistent=true'];
    if (format === 'github') return ['on:', '  schedule:', `    - cron: '${schedule.cron}'`];
    return [schedule.cron];
}

console.assert(
    scheduleLines(SCHEDULES['Monthly'] as Schedule, 'github')[2] === "    - cron: '0 0 1 * *'",
    'GitHub Actions wraps the cron line in a schedule',
);

function form(schedule: Schedule, key: string) {
    return (
        <FormPanel key={key}>
            {FIELD_LABELS.map((label, index) => (
                <InspectorField key={label} label={label}>
                    <Input width="full" defaultValue={schedule.fields[index]} aria-label={label} />
                </InspectorField>
            ))}
            <InspectorField label="Day of week">
                <ToggleGroup type="multiple" defaultValue={schedule.days} aria-label="Day of week">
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

function output(schedule: Schedule, format: string, onFormat: (next: string) => void) {
    const lines = scheduleLines(schedule, format);
    return (
        <ResultPanel>
            {lines.map((line) => (
                <CodeText key={line} size={lines.length === 1 ? 'lg' : undefined}>
                    {line}
                </CodeText>
            ))}
            <Text size="lg">{schedule.words}</Text>
            <InspectorField label="Next runs, your time zone">
                {schedule.runs.map((run) => (
                    <CodeText key={run}>{run}</CodeText>
                ))}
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
    'sample-generate': ['JSON', 'CSV', 'SQL', 'TypeScript'],
    'sample-mock-csv': ['CSV'],
    'developer-mock-json': ['JSON'],
};

const HISTORY: HistorySeed[] = [
    { label: 'Every weekday', kind: 'setting', minutesAgo: 18 },
    { label: 'At 09:00', kind: 'setting', minutesAgo: 17 },
    { label: 'Day 31', kind: 'edit', minutesAgo: 9 },
    { label: 'Copy the cron line', kind: 'export', minutesAgo: 2 },
];

export function DevBuildPage({ title = 'Cron expression helper', tasks, state }: PageTypeProps) {
    const [preset, setPreset] = useState('Weekdays 9:00');
    const [format, setFormat] = useState('cron');
    const schedule = SCHEDULES[preset] ?? (SCHEDULES['Weekdays 9:00'] as Schedule);
    const shownForm = form(schedule, preset);
    const shownOutput = output(schedule, format, setFormat);
    const identity = useToolIdentity();
    const lines = identity ? DEV_BUILD_TOOLS[identity.id] : undefined;
    const example = !identity || identity.id === EXAMPLE_TOOLS['dev-build'];
    const mock = identity && MOCK_TOOLS.has(identity.id) ? identity.id : undefined;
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
                            onClick={() => setPreset(choice)}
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
                        <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                            Valid
                        </StatusNote>
                        <StatusNote>Next run in 14 h</StatusNote>
                        <BarSpacer />
                        <StatusNote>Updates as you change it</StatusNote>
                    </>
                )
            }
        />
    );
}
