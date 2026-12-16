import type { FilesBrowseTool } from '@/components/page-types/files-browse-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { browseView } from '@/lib/files-browse';

export function useFilesBrowse(tool: FilesBrowseTool) {
    const values = useToolValues();
    const identity = useToolIdentity();
    return browseView(identity?.id ?? '', tool, (key) => settingOf(values, key));
}
