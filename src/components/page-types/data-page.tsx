import { CombinePage } from '@/components/page-types/combine-page';
import { DatabasePage } from '@/components/page-types/database-page';
import { ExcelPage } from '@/components/page-types/excel-page';
import { HarPage } from '@/components/page-types/har-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ParquetPageView } from '@/components/page-types/parquet-page';
import { TableComparePage } from '@/components/page-types/table-compare-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function DataPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'json-viewer';
    if (id === 'parquet-viewer') return <ParquetPageView {...props} />;
    if (id === 'database-studio') return <DatabasePage {...props} />;
    if (id === 'excel-viewer') return <ExcelPage {...props} />;
    if (id === 'combine-tables') return <CombinePage {...props} />;
    if (id === 'compare-tables') return <TableComparePage {...props} />;
    const setup = LIVE_TEXT_PAGES[id];
    return setup ? <LiveTextPage key={id} setup={setup} {...props} /> : <HarPage {...props} />;
}
