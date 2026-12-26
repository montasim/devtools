import { RotateLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { SettingsFrame } from '@/components/app-pages/settings-frame';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    ConnCalendar,
    ConnCard,
    ConnCardHead,
    ConnHeat,
    ConnHeatAxis,
    ConnScale,
    ConnStatGrid,
    ConnStatTile,
    ConnText,
} from '@/components/ui/conn';
import { KeepSectionLabel } from '@/components/ui/keep';
import { PrefsLayout, PrefsMeter } from '@/components/ui/prefs';
import { ResultEmpty } from '@/components/ui/result-empty';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { ART_HUES, toolArt } from '@/lib/tool-art';
import { t } from '@/lib/language';

const EMPTY_ART = toolArt({ id: 'model-stats', name: 'Statistics' }, 'ai', 'Models');

const PERIODS = {
    '7 days': { scale: 0.24, change: '+6% on the week before' },
    '30 days': { scale: 1, change: '+18% on the 30 days before' },
    'All time': { scale: 3.1, change: 'Since 3 Nov' },
};

type Period = keyof typeof PERIODS;

const tilesFor = (period: Period) => {
    const { scale, change } = PERIODS[period];
    return [
        {
            label: 'Runs',
            value: Math.round(1284 * scale).toLocaleString('en-GB'),
            detail: change,
            colour: ART_HUES.green,
        },
        {
            label: 'Tokens',
            value: `${(9.6 * scale).toFixed(1)}k`,
            detail: 'Pieces of text it read',
            colour: ART_HUES.blue,
        },
        {
            label: 'Time working',
            value: `${Math.round(41 * scale)} s`,
            detail: 'Across every run',
            colour: ART_HUES.violet,
        },
        {
            label: 'Average run',
            value: '32 ms',
            detail: 'Fastest 9 ms · slowest 210 ms',
            colour: ART_HUES.amber,
        },
    ];
};

const WHERE = [
    { label: 'Search (⌘K)', value: 62, colour: ART_HUES.green },
    { label: 'AI workspace', value: 24, colour: ART_HUES.blue },
    { label: 'Library search', value: 9, colour: ART_HUES.violet },
    { label: 'Group text by meaning', value: 5, colour: ART_HUES.amber },
];

const level = (day: number, hour: number) => {
    const wave = Math.sin(day * 3.1 + hour * 0.7) * 0.5 + 0.5;
    const work = hour >= 9 && hour <= 18 && day < 5 ? 1 : 0.25;
    return Math.min(1, wave * work + (hour === 10 || hour === 15 ? 0.3 : 0));
};

const HEAT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, day) => ({
    label,
    cells: Array.from({ length: 24 }, (_, hour) => +(0.08 + level(day, hour) * 0.92).toFixed(2)),
}));

const calendar = (count: number) =>
    Array.from(
        { length: count },
        (_, k) =>
            +(
                (k % 7 > 4 ? 0.1 : 0.15) +
                Math.abs(Math.sin(k * 1.7)) * 0.8 * (k > 40 ? 1 : 0.2)
            ).toFixed(2),
    );

export default function ModelStatsPage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [empty, setEmpty] = useState(state === 'empty');
    const [period, setPeriod] = useState<Period>('30 days');
    return (
        <SettingsFrame
            current="models"
            title="Search by meaning"
            summary={
                empty
                    ? 'all-MiniLM-L6-v2 · 23 MB'
                    : 'all-MiniLM-L6-v2 · 23 MB · on this device since 3 Nov'
            }
            tools={(size) => (
                <>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void navigate({ to: '/settings/models' })}
                    >
                        <HugeiconsIcon icon={ArrowLeft02Icon} />
                        {t('AI models')}
                    </Button>
                    {empty ? null : (
                        <>
                            <ToggleGroup
                                type="single"
                                value={period}
                                onValueChange={(next) =>
                                    next in PERIODS ? setPeriod(next as Period) : undefined
                                }
                                aria-label={t('Period')}
                            >
                                {Object.keys(PERIODS).map((one) => (
                                    <ToggleGroupItem key={one} value={one}>
                                        {one}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                            <ConfirmButton
                                confirmation={{
                                    title: 'Reset the counts for Search by meaning?',
                                    action: 'Reset counts',
                                }}
                                size="sm"
                                aria-label={t('Reset counts')}
                                onClick={() => setEmpty(true)}
                            >
                                <HugeiconsIcon icon={RotateLeft01Icon} />
                                {size === 'phone' ? null : t('Reset')}
                            </ConfirmButton>
                        </>
                    )}
                </>
            )}
        >
            {(size) =>
                empty ? (
                    <ResultEmpty
                        art={EMPTY_ART}
                        title="Nothing counted yet"
                        hint="This version doesn’t count how often the model runs. When it does, the numbers stay on this device and what you typed is never kept."
                    />
                ) : (
                    <>
                        <PrefsLayout kind="block">
                            <KeepSectionLabel inset="group">{period}</KeepSectionLabel>
                            <ConnStatGrid two={size !== 'desktop'}>
                                {tilesFor(period).map((tile) => (
                                    <ConnStatTile key={tile.label} {...tile} />
                                ))}
                            </ConnStatGrid>
                        </PrefsLayout>
                        <PrefsLayout kind="block" order={1}>
                            <PrefsLayout kind="pair">
                                <ConnCard gap={12}>
                                    <ConnCardHead title="Where it’s used">
                                        {t('Share of runs')}
                                    </ConnCardHead>
                                    <PrefsLayout kind="meters">
                                        {WHERE.map((item) => (
                                            <PrefsMeter
                                                key={item.label}
                                                label={item.label}
                                                value={item.value}
                                                detail={`${item.value}%`}
                                                colour={item.colour}
                                            />
                                        ))}
                                    </PrefsLayout>
                                </ConnCard>
                                <ConnCard gap={10}>
                                    <ConnCardHead title="When it works">
                                        {t('Busiest: Tue 10:00')}
                                    </ConnCardHead>
                                    <ConnHeat rows={HEAT} />
                                    <ConnHeatAxis
                                        labels={['0:00', '6:00', '12:00', '18:00', '23:00']}
                                    />
                                </ConnCard>
                            </PrefsLayout>
                        </PrefsLayout>
                        <PrefsLayout kind="block" order={2}>
                            <ConnCard gap={10}>
                                <ConnCardHead title="All-time use">
                                    <ConnScale steps={[0.15, 0.45, 0.75, 1]} />
                                </ConnCardHead>
                                <ConnCalendar
                                    cells={calendar(size === 'phone' ? 18 * 7 : 40 * 7)}
                                />
                            </ConnCard>
                            <ConnText kind="note">
                                {t('Counted on this device only. What you typed is never kept.')}
                            </ConnText>
                        </PrefsLayout>
                    </>
                )
            }
        </SettingsFrame>
    );
}
