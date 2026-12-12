import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    TextPane,
} from '@/features/security/components/security-ui';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { StatusNote } from '@/features/security/components/split-mode';
import { Segmented } from '@/components/ui/segmented';
import { InspectorSection, KeyValue, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';
import { HugeiconsIcon } from '@hugeicons/react';
import { MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';

import { DiagramCanvas } from './diagram-canvas';
import { diagramFormat, DiagramDownload } from './diagram-download';
import {
    nextNodeId,
    parseFlowchart,
    placeNodes,
    SHAPES,
    toMermaid,
    type Direction,
    type Flowchart,
    type FlowEdge,
    type Point,
    type Shape,
} from './mermaid-flowchart';
import {
    errorSummary,
    renderMermaid,
    svgDataUrl,
    svgToPng,
    type MermaidDiagram,
} from './mermaid-render';

const directions = [
    { value: 'TD', label: 'Top to bottom' },
    { value: 'TB', label: 'Top to bottom (TB)' },
    { value: 'BT', label: 'Bottom to top' },
    { value: 'LR', label: 'Left to right' },
    { value: 'RL', label: 'Right to left' },
] as const;

export default function MermaidPage({ operation }: { operation: Operation }) {
    const [source, setSource] = useState(operation.initialInput ?? '');
    const input = useDeferredValue(source);
    const [mode, setMode] = useState<'preview' | 'draw'>('preview');
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [zoom, setZoom] = useState(100);
    const [preview, setPreview] = useState<{ source: string; diagram: MermaidDiagram }>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [selected, select] = useState('');
    const [selectedEdge, selectEdge] = useState<number>();
    const [positions, setPositions] = useState<Record<string, Point>>({});
    const parsed = useMemo(() => parseFlowchart(input), [input]);
    const [lastFlowchart, setLastFlowchart] = useState<Flowchart>();
    const editable = 'chart' in parsed && source === input;
    const chart = source.trim() ? ('chart' in parsed ? parsed.chart : lastFlowchart) : undefined;
    const { publish } = operation;

    useEffect(() => {
        if (!input.trim()) return;
        let stale = false;
        const timeout = window.setTimeout(() => {
            setBusy(true);
            if ('chart' in parsed) setLastFlowchart(parsed.chart);
            renderMermaid(input, theme === 'dark').then(
                (diagram) => {
                    if (stale) return;
                    setPreview({ source: input, diagram });
                    setError('');
                    setBusy(false);
                },
                (cause) => {
                    if (stale) return;
                    setError(errorSummary(cause));
                    setBusy(false);
                },
            );
        }, 180);
        return () => {
            stale = true;
            window.clearTimeout(timeout);
        };
    }, [input, parsed, theme]);
    useEffect(() => {
        publish(
            preview && preview.source === source && !error
                ? {
                      title: 'Mermaid diagram',
                      text: source,
                      file: 'diagram.mmd',
                      cards: [{ label: 'Mermaid source', text: source }],
                  }
                : undefined,
        );
    }, [source, error, preview, publish]);

    const update = (next: Flowchart) => setSource(toMermaid(next));
    const layout = chart ? placeNodes(chart, positions) : {};
    const current = chart?.nodes.find(({ id }) => id === selected);
    const activeLink = selectedEdge === undefined ? undefined : chart?.edges[selectedEdge];
    const changeNode = (patch: { label?: string; shape?: Shape }) => {
        if (chart && editable)
            update({
                ...chart,
                nodes: chart.nodes.map((node) =>
                    node.id === selected ? { ...node, ...patch } : node,
                ),
            });
    };

    const changeLink = (patch: Partial<Pick<FlowEdge, 'label' | 'line' | 'head'>>) => {
        if (chart && editable)
            update({
                ...chart,
                edges: chart.edges.map((edge, index) =>
                    index === selectedEdge ? { ...edge, ...patch } : edge,
                ),
            });
    };

    const diagram = source.trim() ? preview?.diagram : undefined;
    const formats = diagram
        ? [
              diagramFormat('svg', 'SVG', 'diagram.svg', 'image/svg+xml', () => diagram.svg),
              diagramFormat('png', 'PNG', 'diagram.png', 'image/png', () =>
                  svgToPng(diagram, 2, theme === 'dark' ? '#111827' : '#ffffff'),
              ),
              diagramFormat('source', 'Mermaid', 'diagram.mmd', 'text/plain', () => source),
          ]
        : [];
    const setZoomIn = (step: number) => setZoom((z) => Math.min(300, Math.max(25, z + step)));
    const strip = (
        <>
            <Segmented
                variant="spec"
                ariaLabel="Mode"
                value={mode}
                onChange={setMode}
                items={[
                    { value: 'preview', label: 'Preview' },
                    { value: 'draw', label: 'Draw flowchart' },
                ]}
            />
            {mode === 'preview' && (
                <>
                    <BarSelect
                        label="Theme"
                        value={theme}
                        onChange={setTheme}
                        options={[
                            { value: 'light', label: 'Light' },
                            { value: 'dark', label: 'Dark' },
                        ]}
                    />
                    <span className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Zoom out"
                            onClick={() => setZoomIn(-25)}
                        >
                            <HugeiconsIcon icon={MinusSignIcon} />
                        </Button>
                        <Input
                            type="number"
                            aria-label="Zoom (%)"
                            className="h-8 w-16"
                            min={25}
                            max={300}
                            value={zoom}
                            onChange={(event) => setZoom(Number(event.target.value))}
                        />
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Zoom in"
                            onClick={() => setZoomIn(25)}
                        >
                            <HugeiconsIcon icon={PlusSignIcon} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setZoom(100)}>
                            Fit
                        </Button>
                    </span>
                </>
            )}
            {mode === 'draw' && chart && (
                <Button
                    size="sm"
                    variant="outline"
                    disabled={!editable}
                    onClick={() => {
                        const id = nextNodeId(chart);
                        update({
                            ...chart,
                            nodes: [...chart.nodes, { id, label: 'New node', shape: 'rect' }],
                        });
                        select(id);
                    }}
                >
                    Add node
                </Button>
            )}
            <span className="ml-auto flex items-center gap-2">
                {diagram && <CopyChip text={diagram.svg} what="SVG" />}
                <DiagramDownload formats={formats} />
            </span>
        </>
    );
    const inspector = (
        <InspectorSection
            title={
                current ? `Selected: ${current.label}` : activeLink ? 'Selected link' : 'Diagram'
            }
        >
            {mode === 'draw' && chart ? (
                <div className="grid justify-items-start gap-2.5">
                    <BarSelect
                        label="Direction"
                        value={chart.direction}
                        options={directions}
                        onChange={(value: Direction) => {
                            if (editable) update({ ...chart, direction: value });
                        }}
                    />
                    {current && (
                        <>
                            <Input
                                key={current.id + current.label}
                                aria-label="Node label"
                                className="h-8 w-36"
                                defaultValue={current.label}
                                onBlur={(event) => changeNode({ label: event.target.value })}
                            />
                            <BarSelect
                                label="Shape"
                                value={current.shape}
                                options={SHAPES.map(({ shape, label }) => ({
                                    value: shape,
                                    label,
                                }))}
                                onChange={(shape) => changeNode({ shape })}
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={!editable}
                                onClick={() => {
                                    update({
                                        ...chart,
                                        nodes: chart.nodes.filter(({ id }) => id !== selected),
                                        edges: chart.edges.filter(
                                            ({ from, to }) => from !== selected && to !== selected,
                                        ),
                                    });
                                    select('');
                                }}
                            >
                                Remove node
                            </Button>
                        </>
                    )}
                    {activeLink && (
                        <>
                            <Input
                                key={selectedEdge + ':' + activeLink.label}
                                aria-label="Link label"
                                className="h-8 w-32"
                                defaultValue={activeLink.label}
                                onBlur={(event) => changeLink({ label: event.target.value })}
                            />
                            <BarSelect
                                label="Line"
                                value={activeLink.line}
                                options={[
                                    { value: 'solid', label: 'Solid' },
                                    { value: 'dotted', label: 'Dotted' },
                                    { value: 'thick', label: 'Thick' },
                                ]}
                                onChange={(line: FlowEdge['line']) => changeLink({ line })}
                            />
                            <BarSelect
                                label="Arrow"
                                value={activeLink.head}
                                options={[
                                    { value: 'arrow', label: 'Arrow' },
                                    { value: 'none', label: 'None' },
                                    { value: 'circle', label: 'Circle' },
                                    { value: 'cross', label: 'Cross' },
                                ]}
                                onChange={(head: FlowEdge['head']) => changeLink({ head })}
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={!editable}
                                onClick={() => {
                                    update({
                                        ...chart,
                                        edges: chart.edges.filter(
                                            (_, index) => index !== selectedEdge,
                                        ),
                                    });
                                    selectEdge(undefined);
                                }}
                            >
                                Remove link
                            </Button>
                        </>
                    )}
                </div>
            ) : (
                <>
                    {chart && <KeyValue name="Nodes">{chart.nodes.length}</KeyValue>}
                    {chart && <KeyValue name="Links">{chart.edges.length}</KeyValue>}
                    <p className="m-0 text-subtle">
                        Switch to Draw flowchart and select a shape or link to edit it here.
                    </p>
                </>
            )}
        </InspectorSection>
    );
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            <ModeLayout
                sheet={mode === 'draw' ? 'Selected' : 'Diagram'}
                options={strip}
                inspector={inspector}
                status={
                    <>
                        {source.trim() && error ? (
                            <StatusNote tone="err">{error}</StatusNote>
                        ) : diagram ? (
                            <StatusNote tone="ok">Rendered</StatusNote>
                        ) : (
                            <StatusNote>Enter Mermaid source</StatusNote>
                        )}
                        {chart && (
                            <span>
                                {chart.nodes.length} nodes · {chart.edges.length} links
                            </span>
                        )}
                        <StatusSpacer />
                        <span>
                            {mode === 'draw'
                                ? 'Drag to move · drag from a node to link'
                                : `Zoom ${zoom}%`}
                        </span>
                    </>
                }
            >
                <div className={cn(EVEN_SPLIT, 'h-auto min-h-0 flex-1')}>
                    <TextPane
                        title="Mermaid"
                        text={source}
                        setText={setSource}
                        placeholder="Enter Mermaid source, e.g. a flowchart or sequence diagram"
                    />
                    <Panel fill title="Diagram">
                        {mode === 'preview' ? (
                            <Motion
                                motionKey={diagram?.svg || 'empty'}
                                className="flex min-h-0 flex-1 flex-col"
                            >
                                {source.trim() && error && (
                                    <div className="p-3">
                                        <ToolError message={error} />
                                    </div>
                                )}
                                {diagram ? (
                                    <div className="min-h-0 flex-1 overflow-auto p-4">
                                        <img
                                            className="max-w-none"
                                            src={svgDataUrl(diagram.svg)}
                                            width={Math.round(
                                                (diagram.width *
                                                    Math.min(300, Math.max(25, zoom))) /
                                                    100,
                                            )}
                                            alt="Rendered Mermaid diagram"
                                        />
                                    </div>
                                ) : source.trim() && busy ? (
                                    <WorkSkeleton kind="report" label="Rendering diagram" />
                                ) : (
                                    !error && (
                                        <Empty
                                            task="mermaid-render"
                                            title="Your diagram will appear here"
                                        >
                                            Enter Mermaid source to see a live preview.
                                        </Empty>
                                    )
                                )}
                            </Motion>
                        ) : chart ? (
                            <>
                                {!editable && 'error' in parsed && (
                                    <p className="px-4 py-2 text-xs text-slate-500">
                                        {parsed.error} Showing the last editable flowchart.
                                    </p>
                                )}
                                <DiagramCanvas
                                    nodes={chart.nodes.map((node) => ({
                                        ...node,
                                        position: layout[node.id] ?? { x: 0, y: 0 },
                                    }))}
                                    edges={chart.edges.map((edge, index) => ({
                                        id: String(index),
                                        source: edge.from,
                                        target: edge.to,
                                        label: edge.label,
                                        arrow: edge.head !== 'none',
                                        line: edge.line,
                                    }))}
                                    select={(id) => {
                                        select(id);
                                        selectEdge(undefined);
                                    }}
                                    selectEdge={(id) => {
                                        selectEdge(Number(id));
                                        select('');
                                    }}
                                    move={(id, position) =>
                                        setPositions((known) => ({ ...known, [id]: position }))
                                    }
                                    connect={(from, to) => {
                                        if (editable)
                                            update({
                                                ...chart,
                                                edges: [
                                                    ...chart.edges,
                                                    {
                                                        from,
                                                        to,
                                                        label: '',
                                                        line: 'solid',
                                                        head: 'arrow',
                                                        both: false,
                                                        length: 0,
                                                    },
                                                ],
                                            });
                                    }}
                                />
                            </>
                        ) : (
                            <Empty task="mermaid-render" title="Draw mode edits flowcharts">
                                {'error' in parsed
                                    ? parsed.error
                                    : 'Enter a flowchart in the source editor.'}
                            </Empty>
                        )}
                    </Panel>
                </div>
            </ModeLayout>
        </div>
    );
}
