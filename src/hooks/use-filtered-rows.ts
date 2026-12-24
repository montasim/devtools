import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';

export function useFilteredRows(rows: string[][]) {
    const query = String(settingOf(useToolValues(), 'query') ?? '')
        .trim()
        .toLowerCase();
    return {
        query,
        rows: query
            ? rows.filter((row) => row.slice(1).some((cell) => cell.toLowerCase().includes(query)))
            : rows,
    };
}
