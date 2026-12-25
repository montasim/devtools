import { DataTable } from '@/components/ui/data-table';
import { SvgStage, TypeSample } from '@/components/ui/design';
import { ResultEmpty } from '@/components/ui/result-empty';
import { Canvas } from '@/components/ui/workspace';
import type { SvgFacts } from '@/lib/svg-facts';

export function DesignCheckView({
    id,
    values,
    facts,
}: {
    id: string;
    values: Record<string, unknown>;
    facts?: SvgFacts | { problem: string };
}) {
    const text = (key: string) => String(values[key] ?? '');
    const number = (key: string) => Number(values[key]) || 16;
    if (id === 'svg-inspector' || id === 'svg-viewer') {
        if (!facts)
            return (
                <ResultEmpty
                    title={
                        id === 'svg-viewer'
                            ? 'Your SVG will appear here'
                            : 'What the SVG holds will appear here'
                    }
                    hint="Paste the SVG code in the settings"
                />
            );
        if ('problem' in facts)
            return <ResultEmpty title="This SVG can’t be read" hint={facts.problem} />;
        if (id === 'svg-inspector')
            return (
                <DataTable
                    worded
                    columns={['What', 'Value']}
                    rows={[
                        ['Size', facts.size],
                        ['viewBox', facts.viewBox],
                        ['File', `${facts.bytes.toLocaleString('en')} bytes`],
                        ['Colors', facts.colors.join(', ') || 'None set'],
                        ...facts.elements.map(([tag, count]) => [`<${tag}>`, String(count)]),
                        ...facts.warnings.map((warning) => ['Worth knowing', warning]),
                    ]}
                />
            );
        const background = text('bg');
        return (
            <Canvas>
                <SvgStage
                    svg={text('svg')}
                    background={
                        background === 'Light' || background === 'Dark' ? background : 'Checker'
                    }
                />
            </Canvas>
        );
    }
    return (
        <Canvas>
            {id === 'font-pairing' ? (
                <TypeSample
                    heading={text('headingText')}
                    headingFont={text('heading')}
                    headingSize={number('headingSize')}
                    body={text('sample')}
                    bodyFont={text('body')}
                    bodySize={number('bodySize')}
                />
            ) : (
                <TypeSample
                    body={text('sample')}
                    bodyFont="system-ui"
                    bodySize={number('size')}
                    color={text('foreground')}
                    background={text('background')}
                />
            )}
        </Canvas>
    );
}
