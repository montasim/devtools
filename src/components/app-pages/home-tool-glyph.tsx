import { GroupGlyph } from '@/components/ui/launcher';
import type { ToolHit } from '@/lib/catalog';
import { toolLook } from '@/lib/tool-look';

export function HomeToolGlyph({ hit, size }: { hit: ToolHit; size: number }) {
    return <GroupGlyph {...toolLook(hit.tool, hit.group.id, hit.section.name)} size={size} />;
}
