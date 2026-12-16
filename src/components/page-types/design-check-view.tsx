import { SAMPLE_SVG, svgElements, svgSize } from '@/components/page-types/design-check-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { DataTable } from '@/components/ui/data-table';
import { SvgStage, TypeSample } from '@/components/ui/design';
import { Canvas } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';

export function DesignCheckView() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const text = (key: string, fallback: string) => {
        const value = settingOf(values, key);
        return typeof value === 'string' && value.trim() ? value : fallback;
    };
    const number = (key: string, fallback: number) => {
        const value = Number(settingOf(values, key));
        return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    const id = identity?.id;
    if (id === 'design-svg-inspector') {
        const svg = text('source', SAMPLE_SVG);
        return (
            <DataTable
                columns={['Element', 'Count']}
                rows={[...svgElements(svg), ['Size', svgSize(svg)]]}
            />
        );
    }
    if (id === 'svg-preview') {
        const background = text('bg', 'Checker');
        return (
            <Canvas>
                <SvgStage
                    svg={text('svg', SAMPLE_SVG)}
                    background={
                        background === 'Light' || background === 'Dark' ? background : 'Checker'
                    }
                />
            </Canvas>
        );
    }
    const sample = text('sample', 'The quick brown fox jumps over the lazy dog.');
    return (
        <Canvas>
            {id === 'design-font-pairing' ? (
                <TypeSample
                    heading={text('headingText', 'A better way to set type')}
                    headingFont={text('heading', 'Georgia')}
                    headingSize={number('headingSize', 42)}
                    body={sample}
                    bodyFont={text('body', 'system-ui')}
                    bodySize={number('bodySize', 17)}
                />
            ) : (
                <TypeSample
                    body={sample}
                    bodyFont="system-ui"
                    bodySize={number('size', 32)}
                    color={text('foreground', '#0f172a')}
                    background={text('background', '#ffffff')}
                />
            )}
        </Canvas>
    );
}
