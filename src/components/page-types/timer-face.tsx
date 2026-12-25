import { Flag01Icon, NextIcon, PauseIcon, PlayIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { ControlRow, TimerRing } from '@/components/ui/figures';
import { Canvas } from '@/components/ui/workspace';
import { useTimerView, type TimerClock } from '@/hooks/use-timer-view';
import { t } from '@/lib/language';

const ICONS = {
    play: PlayIcon,
    pause: PauseIcon,
    next: NextIcon,
    lap: Flag01Icon,
    restart: RefreshIcon,
};

export function TimerFace({ id, clock, phone }: { id: string; clock: TimerClock; phone: boolean }) {
    const view = useTimerView(id, clock, true);
    return (
        <Canvas align="column" gap="lg">
            <TimerRing
                progress={view.progress}
                time={view.time}
                label={view.label}
                size={phone ? 'sm' : 'lg'}
            />
            {view.controls.length ? (
                <ControlRow>
                    {view.controls.map((control) => (
                        <Button
                            key={control.label}
                            variant={
                                control.primary
                                    ? 'primary'
                                    : control.icon === 'restart'
                                      ? 'ghost'
                                      : undefined
                            }
                            onClick={control.onPress}
                        >
                            <HugeiconsIcon icon={ICONS[control.icon]} />
                            {t(control.label)}
                        </Button>
                    ))}
                </ControlRow>
            ) : null}
            {view.table?.rows.length ? (
                <DataTable worded fit columns={view.table.columns} rows={view.table.rows} />
            ) : null}
        </Canvas>
    );
}
