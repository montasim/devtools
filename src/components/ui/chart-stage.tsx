import { useEffect, useRef, useState } from 'react';

import { ResultEmpty } from '@/components/ui/result-empty';
import { t } from '@/lib/language';
import type { LiveChart } from '@/lib/chart-engine';
import { cn } from '@/lib/utils';
import type { ChartConfig } from '@/tools/data/chart-generator';

const MOST_READ = 200;

function ChartStage({
    config,
    title,
    table,
    inPage,
}: {
    config: ChartConfig;
    title: string;
    table: { columns: string[]; rows: string[][] };
    inPage?: boolean;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const live = useRef<LiveChart>(undefined);
    const [state, setState] = useState<'work' | 'ready' | 'failed'>('work');
    useEffect(() => {
        let isWanted = true;
        import('@/lib/chart-engine')
            .then(({ showChart }) => {
                if (!isWanted || !canvas.current) return;
                live.current = showChart(canvas.current, config, live.current);
                setState('ready');
            })
            .catch(() => isWanted && setState('failed'));
        return () => {
            isWanted = false;
        };
    }, [config]);
    useEffect(
        () => () => {
            live.current?.chart.destroy();
            live.current = undefined;
        },
        [],
    );
    if (state === 'failed')
        return (
            <ResultEmpty
                title="The chart couldn’t be drawn"
                hint="Check your connection and reload the page. Your table is kept."
            />
        );
    return (
        <div className={inPage ? 'p-px' : 'min-h-0 flex-1 overflow-auto bg-card p-5'}>
            <div
                className={cn(
                    'grid place-items-center',
                    !inPage && '@container-size h-full min-h-[200px]',
                )}
            >
                <div
                    dir="ltr"
                    className={cn(
                        'relative overflow-hidden rounded-lg ring-1 ring-border',
                        state === 'work' && 'bg-muted motion-safe:animate-pulse',
                    )}
                    style={{
                        width: inPage
                            ? `min(100%, 540px * ${config.options.aspectRatio})`
                            : `min(100cqw, 960px, 100cqh * ${config.options.aspectRatio})`,
                        aspectRatio: config.options.aspectRatio,
                    }}
                >
                    <canvas ref={canvas} role="img" aria-label={title || t('Chart')} />
                </div>
            </div>
            <table className="sr-only">
                <caption>{title || t('Chart')}</caption>
                <thead>
                    <tr>
                        {table.columns.map((column, at) => (
                            <th key={at} scope="col">
                                {column}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {table.rows.slice(0, MOST_READ).map((row, at) => (
                        <tr key={at}>
                            {row.map((cell, column) => (
                                <td key={column}>{cell}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export { ChartStage };
