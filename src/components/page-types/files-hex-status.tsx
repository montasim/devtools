import type { FilesHexTool } from '@/components/page-types/files-hex-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { Badge } from '@/components/ui/badge';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { cipherVerdict } from '@/lib/files-hex';

export function FilesHexStatus({ tool }: { tool: FilesHexTool }) {
    const identity = useToolIdentity();
    const password = String(settingOf(useToolValues(), 'password') ?? '');
    const verdict = cipherVerdict(identity?.id ?? '', password, tool.verdict);
    return (
        <>
            <Badge tone={verdict.tone}>{verdict.text}</Badge>
            <BarSpacer />
            <StatusNote>{tool.note}</StatusNote>
        </>
    );
}
