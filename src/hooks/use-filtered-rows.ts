import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';
import { foundIn } from '@/lib/language';

export function useFilteredRows(rows: string[][]) {
    const query = String(settingOf(useToolValues(), 'query') ?? '')
        .trim()
        .toLowerCase();
    return {
        query,
        rows: query ? rows.filter((row) => foundIn(query, row.slice(1))) : rows,
    };
}
