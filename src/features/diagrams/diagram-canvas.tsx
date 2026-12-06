import {
    Background,
    Controls,
    Handle,
    MarkerType,
    Position,
    ReactFlow,
    type Connection,
    type Node,
    type NodeProps,
} from '@xyflow/react';
import type { ReactNode } from 'react';
import '@xyflow/react/dist/style.css';

type BlockData = { label: ReactNode; shape?: string; customPorts?: boolean };
type Block = Node<BlockData, 'block'>;
const blockTypes = {
    block: ({ data, selected }: NodeProps<Block>) => (
        <div
            className={
                (data.shape === 'circle' || data.shape === 'stadium'
                    ? 'rounded-full'
                    : 'rounded-lg') +
                ' min-w-32 border bg-white px-4 py-2 text-sm shadow-sm dark:bg-zinc-900 ' +
                (selected ? 'border-brand-600' : 'border-slate-300 dark:border-zinc-600')
            }
        >
            {!data.customPorts && (
                <Handle type="target" position={Position.Left} aria-label="Incoming connection" />
            )}
            {data.label}
            {!data.customPorts && (
                <Handle type="source" position={Position.Right} aria-label="Outgoing connection" />
            )}
        </div>
    ),
};

export function ColumnHandles({ name }: { name: string }) {
    return (
        <>
            <Handle
                id={name}
                type="target"
                position={Position.Left}
                aria-label={'Incoming link for ' + name}
            />
            <Handle
                id={name}
                type="source"
                position={Position.Right}
                aria-label={'Outgoing link from ' + name}
            />
        </>
    );
}

export interface CanvasNode {
    id: string;
    position: { x: number; y: number };
    label: ReactNode;
    shape?: string;
    customPorts?: boolean;
}
export interface CanvasEdge {
    id: string;
    source: string;
    target: string;
    sourceHandle?: string;
    targetHandle?: string;
    label?: string;
    line?: 'solid' | 'dotted' | 'thick';
    arrow?: boolean;
}

export function DiagramCanvas({
    nodes,
    edges,
    select,
    move,
    connect,
    selectEdge,
}: {
    nodes: CanvasNode[];
    edges: CanvasEdge[];
    select(id: string): void;
    move?(id: string, position: CanvasNode['position']): void;
    connect?(
        source: string,
        target: string,
        sourcePort: string | null,
        targetPort: string | null,
    ): void;
    selectEdge?(id: string): void;
}) {
    const onConnect = ({ source, target, sourceHandle, targetHandle }: Connection) => {
        if (source && target) connect?.(source, target, sourceHandle, targetHandle);
    };
    return (
        <div className="h-[32rem] min-h-72 w-full bg-slate-50 dark:bg-zinc-950">
            <ReactFlow<Block>
                fitView
                nodesConnectable={!!connect}
                nodesDraggable={!!move}
                deleteKeyCode={null}
                minZoom={0.15}
                nodeTypes={blockTypes}
                nodes={nodes.map(({ id, position, label, shape, customPorts }) => ({
                    id,
                    position,
                    type: 'block',
                    data: { label, shape, customPorts },
                }))}
                edges={edges.map((edge) => ({
                    ...edge,
                    style:
                        edge.line === 'dotted'
                            ? { strokeDasharray: '5 4' }
                            : edge.line === 'thick'
                              ? { strokeWidth: 3 }
                              : undefined,
                    markerEnd: edge.arrow === false ? undefined : { type: MarkerType.ArrowClosed },
                }))}
                onConnect={onConnect}
                onNodeClick={(_event, node) => select(node.id)}
                onNodeDragStop={(_event, node) => move?.(node.id, node.position)}
                onEdgeClick={(_event, edge) => selectEdge?.(edge.id)}
            >
                <Background />
                <Controls showInteractive={false} />
            </ReactFlow>
        </div>
    );
}
