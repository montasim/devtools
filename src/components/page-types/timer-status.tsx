import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTimerView, type TimerClock } from '@/hooks/use-timer-view';

export function TimerStatus({ id, clock }: { id: string; clock: TimerClock }) {
    const { status } = useTimerView(id, clock);
    return (
        <>
            <StatusNote>{status[0]}</StatusNote>
            <BarSpacer />
            {status[1] ? <StatusNote>{status[1]}</StatusNote> : null}
        </>
    );
}
