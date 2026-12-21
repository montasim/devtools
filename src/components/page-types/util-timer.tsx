import { UTIL_TIMER_TOOLS } from '@/components/page-types/util-timer-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TimerDetails } from '@/components/page-types/timer-details';
import { TimerFace } from '@/components/page-types/timer-face';
import { TimerStatus } from '@/components/page-types/timer-status';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { useTimerClock } from '@/hooks/use-timer-view';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { EXAMPLE_TOOLS, ownFields } from '@/lib/tool-settings';
import { SettingControl } from '@/components/ui/tool-settings';

const STATES: ToolStates = {
    work: { title: 'Starting', steps: [{ label: 'Start the clock', seconds: 0.5 }] },
    error: {
        title: 'Sound is blocked',
        detail: 'The browser blocks sound until you tap the page once.',
        action: 'Allow sound',
    },
    warning: {
        title: 'Tab in background',
        detail: 'Some browsers slow timers in background tabs; the time shown stays right.',
    },
};

export function UtilTimerPage({ title = 'Pomodoro timer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'pomodoro-timer';
    const own = UTIL_TIMER_TOOLS[id];
    const clock = useTimerClock(id);
    const fields = id === EXAMPLE_TOOLS['util-timer'] ? ownFields(id) : undefined;
    return (
        <ToolWorkspace
            history={[
                { label: own?.history ?? 'Start a focus session', kind: 'run', minutesAgo: 3 },
            ]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            optionsRight
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (own?.downloads ?? ['Session log (.csv)']).map((label) => ({ label })),
            }}
            sheetTitle="Settings"
            fields={fields}
            options={fields?.map((field) => (
                <SettingControl key={field.key} field={field} place="panel" />
            ))}
            main={(size) => <TimerFace id={id} clock={clock} phone={size === 'phone'} />}
            status={<TimerStatus id={id} clock={clock} />}
            inspectorLabel="Details"
            keepInspector
            inspector={<TimerDetails id={id} clock={clock} />}
        />
    );
}
