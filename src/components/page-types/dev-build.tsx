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
const FIELDS = [
    ['Minute', '0'],
    ['Hour', '9'],
    ['Day of month', 'Every day'],
    ['Month', 'Every month'],
];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const RUNS = ['Mon 14 Dec 2026 09:00', 'Tue 15 Dec 2026 09:00', 'Wed 16 Dec 2026 09:00'];

const FORM = (
    <FormPanel>
        {FIELDS.map(([label, value]) => (
            <InspectorField key={label} label={label ?? ''}>
                <Input width="full" defaultValue={value} aria-label={label} />
            </InspectorField>
        ))}
        <InspectorField label="Day of week">
            <ToggleGroup type="multiple" defaultValue={['mon']} aria-label="Day of week">
                {DAYS.map((day) => (
                    <ToggleGroupItem key={day} value={day.toLowerCase()}>
                        {day}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </InspectorField>
    </FormPanel>
);

const OUTPUT = (
    <ResultPanel>
        <CodeText size="lg">0 9 * * 1-5</CodeText>
        <Text size="lg">At 09:00, Monday to Friday</Text>
        <InspectorField label="Next runs, your time zone">
            {RUNS.map((run) => (
                <CodeText key={run}>{run}</CodeText>
            ))}
        </InspectorField>
        <ControlRow>
            <ToggleGroup type="single" defaultValue="cron" aria-label="Format">
                <ToggleGroupItem value="cron">Cron</ToggleGroupItem>
                <ToggleGroupItem value="systemd">systemd</ToggleGroupItem>
                <ToggleGroupItem value="github">GitHub Actions</ToggleGroupItem>
            </ToggleGroup>
            <CopyButton text="0 9 * * 1-5" />
        </ControlRow>
    </ResultPanel>
);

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
                        {OUTPUT}
                        {FORM}
                    </StackedPanels>
                ) : (
                    <PaneRow>
                        <Pane width="form-lg">{FORM}</Pane>
                        {OUTPUT}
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
