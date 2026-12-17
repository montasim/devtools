import { groupIcon, type CatalogTool } from '@/lib/catalog';
import { toolArt } from '@/lib/tool-art';
import { TOOL_ICONS } from '@/lib/tool-icons';

export function toolLook(tool: CatalogTool, groupId: string, section: string) {
    return {
        icon: TOOL_ICONS[tool.id] ?? groupIcon(groupId),
        hue: toolArt(tool, groupId, section).hue,
    };
}
