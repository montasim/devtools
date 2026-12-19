import {
    gridPlan,
    interleavedPage,
    paperAspect,
    type PdfOrganiseTool,
} from '@/components/page-types/pdf-organise-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { PdfThumb } from '@/components/ui/document-preview';
import { PageThumb } from '@/components/ui/pages';
import { Canvas, Thumb, ThumbGrid } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

const COLOURS = ['#378add', '#1d9e75', '#d85a30', '#7f77dd'];

const COLUMNS = { phone: 3, tablet: 5, desktop: 7 };

function pageNumber(tool: PdfOrganiseTool, index: number, reversed: boolean) {
    if (tool.order === 'reverse') return tool.pages - index;
    if (tool.order === 'interleave') return interleavedPage(index, tool.pages, reversed);
    return index + 1;
}

export function PdfPageGrid({
    size,
    tool,
    picks,
    onPick,
    files,
}: {
    files?: File[];
    size: WorkspaceSize;
    tool: PdfOrganiseTool;
    picks: Record<string, number[]>;
    onPick: (key: string, pick: number[]) => void;
}) {
    const values = useToolValues();
    const setting = (key: string) => settingOf(values, key);
    const plan = gridPlan(tool, setting);
    const margin = Number(setting('margin')) || 0;
    const selected = picks[plan.key] ?? plan.pick;
    const toggle = (index: number) =>
        onPick(
            plan.key,
            selected.includes(index)
                ? selected.filter((item) => item !== index)
                : [...selected, index],
        );
    const reversed = setting('backs') === 'Reverse';
    const shownFile = (index: number) =>
        tool.order === 'interleave' && files?.[1] ? files[index % 2] : files?.[0];
    const accent = (index: number) => {
        if (tool.order === 'interleave') return COLOURS[index % 2];
        const part = plan.parts?.findIndex((pages) => pages.includes(index)) ?? -1;
        if (part >= 0) return COLOURS[part % COLOURS.length];
        return undefined;
    };
    return (
        <Canvas align="document">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {Array.from({ length: tool.pages }, (_, index) => index).map((index) =>
                    tool.source === 'images' ? (
                        <Thumb
                            key={index}
                            index={index}
                            caption={`photo-${index + 1}.jpg`}
                            look={{
                                aspect: String(paperAspect(setting) ?? 4 / 3),
                                pad: margin ? Math.min(margin / 6, 24) : undefined,
                                padColor: '#ffffff',
                            }}
                            selected={selected.includes(index)}
                            onSelect={() => toggle(index)}
                        />
                    ) : (
                        <PageThumb
                            key={index}
                            number={pageNumber(tool, index, reversed)}
                            size="fill"
                            lines={5}
                            accent={accent(index)}
                            selected={selected.includes(index)}
                            onSelect={() => toggle(index)}
                            preview={
                                files ? (
                                    <PdfThumb
                                        file={shownFile(index) ?? files[0]}
                                        number={pageNumber(tool, index, reversed)}
                                    />
                                ) : undefined
                            }
                        />
                    ),
                )}
            </ThumbGrid>
        </Canvas>
    );
}
