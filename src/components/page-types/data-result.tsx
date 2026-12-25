import { Search01Icon } from '@hugeicons/core-free-icons';

import { Button } from '@/components/ui/button';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { ChartPicture, DataTable, MoreRows } from '@/components/ui/data-table';
import { SvgStage } from '@/components/ui/design';
import { StackedPanels } from '@/components/ui/figures';
import { JsonTree } from '@/components/ui/json-tree';
import { NoMatch } from '@/components/ui/launcher';
import { Canvas } from '@/components/ui/workspace';
import type { DataViewState } from '@/hooks/use-data-view';
import { t } from '@/lib/language';

export function DataResult({
    view,
    result,
    wrap,
    before,
}: {
    view: DataViewState;
    result: string;
    wrap: boolean;
    before?: string;
}) {
    if (view.kind === 'chart') return <ChartPicture svg={result} />;
    if (view.kind === 'svg')
        return (
            <StackedPanels>
                <Canvas>
                    <SvgStage svg={before ?? result} />
                </Canvas>
                <CodeSurface>
                    <CodeBlock lines={result.split('\n')} wrap />
                </CodeSurface>
            </StackedPanels>
        );
    if (view.find.trim() && !view.total)
        return (
            <CodeSurface>
                <NoMatch
                    icon={Search01Icon}
                    title={t('Nothing matches “{{a}}”', { a: view.find.trim() })}
                    detail="Try part of a word, a number or a date."
                />
            </CodeSurface>
        );
    const more = view.more ? (
        <MoreRows>
            {t('{{a}} more {{b}}; a download has them all', {
                a: view.more.toLocaleString('en'),
                b: view.more === 1 ? 'row' : 'rows',
            })}
            <Button size="sm" onClick={view.showMore}>
                {t('Show more')}
            </Button>
        </MoreRows>
    ) : null;
    if (view.kind === 'tree')
        return (
            <CodeSurface pad="none">
                <JsonTree
                    rows={view.tree}
                    selected={view.picked?.id}
                    showPath={Boolean(view.find.trim())}
                    wrap={wrap}
                    onSelect={view.pick}
                    onFold={view.fold}
                />
                {more}
            </CodeSurface>
        );
    return (
        <DataTable
            columns={view.columns}
            rows={view.rows}
            wrap={wrap}
            footer={more}
            report={view.report}
        />
    );
}
