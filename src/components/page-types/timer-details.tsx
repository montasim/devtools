import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useTimerView, type TimerClock } from '@/hooks/use-timer-view';

export function TimerDetails({ id, clock }: { id: string; clock: TimerClock }) {
    const { section } = useTimerView(id, clock);
    return (
        <InspectorSection title={section.title}>
            {section.facts.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSection>
    );
}
