import { useState } from 'react';
import {
    Add01Icon,
    GridViewIcon,
    Image01Icon,
    ListViewIcon,
    Album01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { BatchFacts } from '@/components/page-types/batch-facts';
import { BatchSummary } from '@/components/page-types/batch-summary';
import { BatchThumbs } from '@/components/page-types/batch-thumbs';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { SettingControl } from '@/components/ui/tool-settings';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { BarSpacer, Canvas, InspectorSection } from '@/components/ui/workspace';
import { BatchSourceContext } from '@/hooks/use-batch-plan';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import {
    batchHistory,
    batchKind,
    batchPlan,
    batchWork,
    SAMPLE_IMAGE,
    type BatchSource,
} from '@/lib/batch-look';
import { chooseImage } from '@/lib/open-image';
import { settingsFor, type SettingField } from '@/lib/tool-settings';

const STATES: ToolStates = {
    drop: {
        icon: Album01Icon,
        title: 'Drop images or a folder',
        detail: 'Up to 100 images, 30 MB each, 160 MB in total.',
        action: 'Choose images',
    },
    work: { title: '', steps: [] },
    error: {
        title: '3 images couldn’t be read',
        detail: 'IMG_0131.psd and 2 others aren’t images this browser can open. The other 21 are ready.',
        action: 'Remove them',
    },
    warning: {
        title: 'Total is close to the limit',
        detail: '148 of 160 MB used. Adding more images may stop the export.',
    },
};

const ONE_FILE = {
    drop: {
        icon: Image01Icon,
        title: 'Drop a file',
        detail: 'Up to 30 MB. It stays on this device.',
        action: 'Choose file',
    },
    error: {
        title: 'This file can’t be opened',
        detail: 'This browser can’t read it. Save it as PNG or JPG and try again.',
        action: 'Choose another',
    },
    warning: {
        title: 'Very large file',
        detail: 'Over 24 megapixels. The result may take a few seconds.',
    },
} satisfies Omit<ToolStates, 'work'>;

const LAYOUT = {
    phone: { columns: 3 },
    tablet: { columns: 4 },
    desktop: { columns: 6 },
};

const FIELDS: SettingField[] = [
    { key: 'width', l: 'Width', k: 'number', i: 1200, min: 0, max: 8192, u: 'px' },
    { key: 'height', l: 'Height', k: 'number', i: 0, min: 0, max: 8192, u: 'px' },
    { key: 'lock', l: 'Keep aspect ratio', k: 'switch', i: 'On', c: ['Off', 'On'] },
    {
        key: 'format',
        l: 'Output format',
        k: 'choice',
        i: 'WebP',
        c: ['PNG', 'JPEG', 'WebP', 'AVIF'],
    },
    { key: 'quality', l: 'Quality', k: 'number', i: 82, min: 1, max: 100, u: '%' },
];

export function BatchPage({ title = 'Batch resize', tasks, state }: PageTypeProps) {
    const [selected, setSelected] = useState<number[]>([]);
    const [source, setSource] = useState<BatchSource>();
    const [unreadable, setUnreadable] = useState(false);
    const [view, setView] = useState('grid');
    const identity = useToolIdentity();
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const kind = batchKind(identity?.id ?? 'image-workflow-batch-resize');
    const plan = batchPlan(kind, own?.f ?? FIELDS, {}, source);
    const single = plan.action === 'Download';
    const oneFile = !/^\d/.test(plan.files);
    const open = source ?? SAMPLE_IMAGE;
    const replace = (next?: BatchSource) => {
        if (source?.url) URL.revokeObjectURL(source.url);
        setSource(next);
    };
    const choose = () =>
        chooseImage().then((picked) => {
            if (picked === 'unreadable') setUnreadable(true);
            else if (picked) {
                replace(picked);
                setUnreadable(false);
            }
            return picked !== undefined;
        });
    return (
        <BatchSourceContext.Provider value={source}>
            <ToolWorkspace
                hints={
                    oneFile ? { width: String(open.width), height: String(open.height) } : undefined
                }
                keepInspector
                history={batchHistory(title, plan, own?.f ?? FIELDS)}
                state={unreadable ? 'error' : state}
                states={{
                    ...STATES,
                    ...(oneFile
                        ? {
                              ...ONE_FILE,
                              drop: { ...ONE_FILE.drop, onChoose: choose },
                              error: { ...ONE_FILE.error, onAction: choose },
                          }
                        : {}),
                    work: batchWork(title, plan),
                }}
                fields={own ? undefined : FIELDS}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                file={{
                    name: plan.files,
                    detail: plan.filesDetail,
                    icon: Image01Icon,
                    onRemove: () => replace(undefined),
                }}
                canUndo
                mainAction={{
                    label: plan.action,
                    menuLabel: 'Export options',
                    items: single
                        ? [{ label: 'Download' }]
                        : [{ label: 'ZIP of every file' }, { label: 'Each file separately' }],
                }}
                sheetTitle="Resize and export"
                options={
                    <>
                        <Button size="sm" onClick={() => void choose()}>
                            <HugeiconsIcon icon={Add01Icon} />
                            Add images
                        </Button>
                        <Text size="inherit" tone="muted">
                            Select images to remove or reorder them
                        </Text>
                        <BarSpacer />
                        <ToggleGroup
                            type="single"
                            value={view}
                            aria-label="View"
                            onValueChange={(next) => {
                                if (next) setView(next);
                            }}
                        >
                            <ToggleGroupItem value="grid" aria-label="Grid">
                                <HugeiconsIcon icon={GridViewIcon} />
                            </ToggleGroupItem>
                            <ToggleGroupItem value="list" aria-label="List">
                                <HugeiconsIcon icon={ListViewIcon} />
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </>
                }
                main={(size) => (
                    <Canvas align="top">
                        <BatchThumbs
                            columns={view === 'list' ? 1 : LAYOUT[size].columns}
                            list={view === 'list'}
                            selected={selected}
                            onSelect={(index) =>
                                setSelected((current) =>
                                    current.includes(index)
                                        ? current.filter((id) => id !== index)
                                        : [...current, index],
                                )
                            }
                        />
                    </Canvas>
                )}
                status={
                    <>
                        {selected.length > 0 && (
                            <Checkbox
                                checked
                                aria-label="Clear selection"
                                onCheckedChange={() => setSelected([])}
                            />
                        )}
                        <BatchSummary selected={selected.length} />
                    </>
                }
                inspectorLabel={own ? 'Result' : 'Resize and export'}
                inspector={
                    own ? (
                        <BatchFacts />
                    ) : (
                        <>
                            <InspectorSection title="Resize and export">
                                {FIELDS.map((field) => (
                                    <SettingControl key={field.key} field={field} place="panel" />
                                ))}
                            </InspectorSection>
                            <BatchFacts />
                        </>
                    )
                }
            />
        </BatchSourceContext.Provider>
    );
}
