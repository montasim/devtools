import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';
import { schemaExport } from '@/lib/db-schema';

export function useSchemaExport() {
    const values = useToolValues();
    return schemaExport((key) => settingOf(values, key));
}
