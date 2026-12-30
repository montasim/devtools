import { ImageToolGrid } from '@/components/page-types/image-tool-grid';
import { ImageToolStage } from '@/components/page-types/image-tool-stage';
import { ImageToolText } from '@/components/page-types/image-tool-text';
import { ColorResultGrid } from '@/components/ui/color-result';
import { Pane, PaneRow } from '@/components/ui/code';
import { StageRow } from '@/components/ui/image-stage';
import { ResultSteps } from '@/components/ui/stage-steps';
import { Canvas } from '@/components/ui/workspace';
import type { ImageMarks } from '@/hooks/use-image-marks';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { pickedOf, pickKind } from '@/tools/images/object-edits';
import type { ImageResult, MadeFile } from '@/tools/images/report';

export function ImageToolMain({
    id,
    result,
    size,
    chosen,
    source,
    compare,
    marks,
    action,
    onOpen,
    onFit,
}: {
    id: string;
    result: ImageResult;
    size: WorkspaceSize;
    chosen?: number;
    source?: MadeFile;
    compare: { mode: string; position: number; onPosition: (position: number) => void };
    marks?: ImageMarks;
    action?: string;
    onOpen: (index: number) => void;
    onFit: (percent: number) => void;
}) {
    const [first, second, map] = result.files;
    const [text] = result.texts ?? [];
    if (result.shown && first) {
        const side = <ImageToolStage picture={first} marks={marks} onFit={onFit} />;
        const answer =
            result.shown === 'colors' ? (
                <Canvas align="top" surface="card">
                    <ColorResultGrid colors={(result.colors ?? []).map((color) => color.text)} />
                </Canvas>
            ) : text ? (
                <ImageToolText text={text} wrap={id !== 'image-to-ascii-art'} />
            ) : null;
        if (id === 'image-to-ascii-art') return answer;
        if (size === 'phone')
            return result.shown === 'colors' ? (
                <StageRow>
                    {side}
                    {answer}
                </StageRow>
            ) : (
                answer
            );
        return (
            <PaneRow>
                <Pane title={first.name} titleSize="xs">
                    {side}
                </Pane>
                {result.shown === 'colors' ? (
                    <Pane title="Colors" titleSize="xs">
                        {answer}
                    </Pane>
                ) : (
                    answer
                )}
            </PaneRow>
        );
    }
    if (result.pair && first && second) {
        if (compare.mode === 'Difference' && map)
            return <ImageToolStage picture={map} onFit={onFit} />;
        if (compare.mode === 'Side by side')
            return (
                <StageRow>
                    <ImageToolStage picture={first} onFit={onFit} />
                    <ImageToolStage picture={second} />
                </StageRow>
            );
        return (
            <ImageToolStage
                picture={{ ...second, width: first.width, height: first.height }}
                under={first}
                slider={compare}
                onFit={onFit}
            />
        );
    }
    if (source)
        return (
            <ImageToolStage
                picture={source}
                marks={marks}
                things={result.found?.[pickKind(action)]}
                picked={result.found && pickedOf(result.found, action, marks?.picks)}
                onFit={onFit}
            />
        );
    const one = result.files.length === 1 ? first : result.files[chosen ?? -1];
    if (one)
        return (
            <ResultSteps at={chosen} total={result.files.length} noun="image" onOpen={onOpen}>
                <ImageToolStage
                    picture={one}
                    marks={marks}
                    things={one.found?.objects}
                    onFit={onFit}
                />
            </ResultSteps>
        );
    return <ImageToolGrid files={result.files} size={size} onOpen={onOpen} />;
}
