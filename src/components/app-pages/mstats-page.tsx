import { RotateLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { KNOWN_MODELS } from '@/components/app-pages/known-models';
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
import { useModelRuns } from '@/hooks/use-model-runs';
import { useStoredModels } from '@/hooks/use-stored-models';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { findTool } from '@/lib/catalog';
import { t } from '@/lib/language';
import { resetRuns } from '@/lib/model-runs';
import {
    amountText,
    lengthText,
    modelStats,
    PERIODS,
    runsByDay,
    type Period,
} from '@/lib/model-stats';
import { describeModel, megabytes, usedAgo } from '@/lib/model-storage';
import { ART_HUES, toolArt } from '@/lib/tool-art';

const EMPTY_ART = toolArt({ id: 'model-stats', name: 'Statistics' }, 'ai', 'Models');
const HUES = [ART_HUES.green, ART_HUES.blue, ART_HUES.violet, ART_HUES.amber, ART_HUES.sky];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const TOKEN_NOTES: Record<string, string> = {
    'all-MiniLM-L6-v2': 'Pieces of text it read',
    m2m100_418M: 'Pieces of text it read',
    'moonshine-base-ONNX': 'Pieces of text it wrote',
    'whisper-tiny': 'Pieces of text it wrote',
};

type Stats = ReturnType<typeof modelStats>;

const placeName = (place: string) => t(findTool(place)?.tool.name ?? place);

const shade = (count: number, most: number) =>
    count ? Number((0.25 + (count / most) * 0.75).toFixed(2)) : 0.08;

function changeText({ before, change = 0, first }: Stats, period: Period) {
    const days = PERIODS[period];
    if (!days) {
        const since = new Date(first).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
        return t('Since {{a}}', { a: t(since) });
    }
    if (!before) return t('None in the {{a}} days before', { a: days });
    if (!change) return t('Same as the {{a}} days before', { a: days });
    return change > 0
        ? t('+{{a}}% on the {{b}} days before', { a: change.toLocaleString('en-GB'), b: days })
        : t('−{{a}}% on the {{b}} days before', { a: -change, b: days });
}

function tilesFor(stats: Stats, period: Period, tokenNote?: string) {
    const { trends } = stats;
    return [
        {
            label: 'Runs',
            value: amountText(stats.runs),
            detail: changeText(stats, period),
            colour: ART_HUES.green,
            points: trends.runs,
        },
        ...(tokenNote
            ? [
                  {
                      label: 'Tokens',
                      value: amountText(stats.tokens),
                      detail: t(tokenNote),
                      colour: ART_HUES.blue,
                      points: trends.tokens,
                  },
              ]
            : []),
        {
            label: 'Time working',
            value: lengthText(stats.ms),
            detail: t('Across every run'),
            colour: ART_HUES.violet,
            points: trends.ms,
        },
        {
            label: 'Average run',
            value: stats.runs ? lengthText(stats.average) : '—',
            detail: stats.runs
                ? t('Fastest {{a}} · slowest {{b}}', {
                      a: t(lengthText(stats.fastest)),
                      b: t(lengthText(stats.slowest)),
                  })
                : t('No runs in this period'),
            colour: ART_HUES.amber,
            points: trends.average,
        },
    ];
}

export default function ModelStatsPage({ model }: { model: string }) {
    const navigate = useNavigate();
    const { rows, at } = useModelRuns(model);
    const stored = useStoredModels();
    const [period, setPeriod] = useState<Period>('30 days');
    const known = KNOWN_MODELS.find((one) => one.id === model);
    const { name, use } = describeModel(model);
    const here = stored.models.find((one) => one.id === model);
    const size = here ? megabytes(here.bytes) : known && `About ${known.megabytes} MB`;
    const state = here ? usedAgo(stored.uses[model]) : 'Not downloaded';
    const summary = [
        known?.model ?? model,
        ...(stored.loaded && size ? [t(size)] : []),
        ...(stored.loaded ? [t(state)] : []),
    ].join(' · ');
    const counted = Boolean(rows?.length);
    const stats = modelStats(rows ?? [], period, at);
    const { week, most, busiest } = stats.hours;
    return (
        <SettingsFrame
            current="models"
            title={name}
            summary={summary}
            empty={
                rows && !counted ? (
                    <ResultEmpty
                        art={EMPTY_ART}
                        title="Nothing counted yet"
                        hint={t(
                            'Used by {{a}}. Each run is counted here, on this device only. What you typed is never kept.',
                            { a: t(use) },
                        )}
                    />
                ) : undefined
            }
            tools={(screen) => (
                <>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void navigate({ to: '/settings/models' })}
                    >
                        <HugeiconsIcon icon={ArrowLeft02Icon} />
                        {t('AI models')}
                    </Button>
                    {counted ? (
                        <>
                            <ToggleGroup
                                type="single"
                                value={period}
                                onValueChange={(next) =>
                                    next in PERIODS ? setPeriod(next as Period) : undefined
                                }
                                aria-label={t('Time shown')}
                            >
                                {Object.keys(PERIODS).map((one) => (
                                    <ToggleGroupItem key={one} value={one}>
                                        {t(one)}
                                    </ToggleGroupItem>
                                ))}
                            </ToggleGroup>
                            <ConfirmButton
                                confirmation={{
                                    title: t('Reset the counts for {{a}}?', { a: t(name) }),
                                    action: 'Reset counts',
                                }}
                                size="sm"
                                aria-label={t('Reset counts')}
                                onClick={() => void resetRuns(model)}
                            >
                                <HugeiconsIcon icon={RotateLeft01Icon} />
                                {screen === 'phone' ? null : t('Reset')}
                            </ConfirmButton>
                        </>
                    ) : null}
                </>
            )}
        >
            {(screen) => {
                if (!rows) return null;
                const calendar = runsByDay(rows, screen === 'phone' ? 18 : 40, at);
                const busiestDay = Math.max(...calendar);
                return (
                    <>
                        <PrefsLayout kind="block">
                            <KeepSectionLabel inset="group">{period}</KeepSectionLabel>
                            <ConnStatGrid
                                columns={
                                    screen !== 'desktop'
                                        ? 'two'
                                        : TOKEN_NOTES[model]
                                          ? 'four'
                                          : 'three'
                                }
                            >
                                {tilesFor(stats, period, TOKEN_NOTES[model]).map((tile) => (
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
                                    {stats.runs ? (
                                        <PrefsLayout kind="meters">
                                            {stats.places.map(({ place, share }, index) => (
                                                <PrefsMeter
                                                    key={place}
                                                    label={placeName(place)}
                                                    value={share}
                                                    detail={share ? `${share}%` : '<1%'}
                                                    colour={HUES[index] ?? ART_HUES.green}
                                                />
                                            ))}
                                        </PrefsLayout>
                                    ) : (
                                        <ConnText kind="note">
                                            {t('No runs in this period')}
                                        </ConnText>
                                    )}
                                </ConnCard>
                                <ConnCard gap={10}>
                                    <ConnCardHead title="When it works">
                                        {busiest
                                            ? t('Busiest: {{a}}', {
                                                  a: `${t(DAYS[busiest.day])} ${busiest.hour}:00`,
                                              })
                                            : t('No runs in this period')}
                                    </ConnCardHead>
                                    <ConnHeat
                                        label="Runs by weekday and hour"
                                        rows={week.map((hours, day) => ({
                                            label: DAYS[day] ?? '',
                                            cells: hours.map((count) => shade(count, most)),
                                        }))}
                                    />
                                    <ConnHeatAxis
                                        labels={['0:00', '6:00', '12:00', '18:00', '23:00']}
                                    />
                                </ConnCard>
                            </PrefsLayout>
                        </PrefsLayout>
                        <PrefsLayout kind="block" order={2}>
                            <ConnCard gap={10}>
                                <ConnCardHead title="All-time use">
                                    <ConnScale steps={[0.25, 0.5, 0.75, 1]} />
                                </ConnCardHead>
                                <ConnCalendar
                                    label="Runs by day"
                                    cells={calendar.map((count) => shade(count, busiestDay))}
                                />
                            </ConnCard>
                            <ConnText kind="note">
                                {t('Counted on this device only. What you typed is never kept.')}
                            </ConnText>
                        </PrefsLayout>
                    </>
                );
            }}
        </SettingsFrame>
    );
}
