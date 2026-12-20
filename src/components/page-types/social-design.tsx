import { useState } from 'react';
import {
    ArrowExpandIcon,
    Image01Icon,
    PaintBoardIcon,
    SquareIcon,
    StickerIcon,
    TextAlignCenterIcon,
    TextBoldIcon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { FILE_LIMITS } from '@/lib/file-limits';
import { SquareGridIcon, StackedSquaresIcon } from '@/lib/icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SocialArtboard } from '@/components/page-types/social-artboard';
import { SOCIAL_DESIGN_TOOLS } from '@/components/page-types/social-design-tools';
import { SocialFrameText } from '@/components/page-types/social-frame-text';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ColorField } from '@/components/ui/design';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    BarSpacer,
    Canvas,
    HistoryItem,
    HistoryList,
    InspectorSection,
    KeyValue,
    StripField,
    StripTitle,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { ToolValuesContext, useToolValues } from '@/hooks/use-tool-values';
import type { HistorySeed } from '@/lib/tool-history';
import { settingsFor } from '@/lib/tool-settings';

const FONTS: Record<string, string> = { serif: 'georgia', mono: 'monospace' };

const SIZES = ['1080 × 1080', '1080 × 1350', '1080 × 1920'];

const RAIL = [
    { label: 'Size', icon: SquareGridIcon },
    { label: 'Text', icon: TextFontIcon },
    { label: 'Image', icon: Image01Icon },
    { label: 'Background', icon: PaintBoardIcon },
    { label: 'Elements', icon: StickerIcon },
    { label: 'Layers', icon: StackedSquaresIcon },
];

const STATES: ToolStates = {
    drop: {
        icon: SquareGridIcon,
        title: 'Pick a size to start',
        detail: 'Instagram post, Story, X, LinkedIn, YouTube thumbnail, Open Graph, or your own size.',
        action: 'Choose a size',
        limit: `Photos ${FILE_LIMITS.image.toLowerCase()}`,
    },
    work: {
        title: 'Exporting',
        steps: [
            { label: 'Render at 2160 × 2160', seconds: 3 },
            { label: 'Compress the PNG', seconds: 1.5, total: 3.4, unit: 'MB' },
        ],
    },
    error: {
        title: 'Image too small',
        detail: 'The photo is 400 px wide; it will look blurry at 1080 px.',
        action: 'Use anyway',
    },
    warning: {
        title: 'Text near the edge',
        detail: 'Part of the heading is outside Instagram’s safe area.',
    },
};

const HISTORY: HistorySeed[] = [
    { label: 'Open team.jpg', kind: 'open', minutesAgo: 1445 },
    { label: 'Instagram post 1080 × 1350', kind: 'setting', minutesAgo: 1440 },
    { label: 'Add the headline', kind: 'edit', minutesAgo: 19 },
    { label: 'Move the logo', kind: 'edit', minutesAgo: 6 },
    { label: 'Export PNG', kind: 'export', minutesAgo: 2 },
];

export function SocialDesignPage({ title = 'Instagram post', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const example = !identity || !settingsFor(identity.id, identity.pageType);
    const own = identity ? SOCIAL_DESIGN_TOOLS[identity.id] : undefined;
    const heading = own?.heading ?? 'Big news';
    const text = own?.text ?? 'Spring sale starts Monday';
    const platform = own?.platform ?? 'Instagram post';
    const [section, setSection] = useState('Text');
    const [bold, setBold] = useState(true);
    const [centred, setCentred] = useState(false);
    const [sizeIndex, setSizeIndex] = useState(0);
    const [font, setFont] = useState<string>();
    const [fontSize, setFontSize] = useState<string>();
    const values = useToolValues();
    const typed = {
        ...(font ? { font: FONTS[font] ?? '' } : {}),
        ...(Number(fontSize) > 0 ? { scale: (Number(fontSize) * 38) / 64 / 4.2 } : {}),
    };
    const pixels = own?.pixels ?? SIZES[sizeIndex % SIZES.length];
    const width = pixels.split(' × ')[0] ?? '1080';
    const states: ToolStates = own
        ? {
              drop: {
                  icon: Image01Icon,
                  title: 'Add a photo or start with text',
                  detail: `${own.platform} at ${pixels}. JPG, PNG or WebP.`,
                  action: 'Choose photo',
                  limit: FILE_LIMITS.image,
                  ...own.drop,
              },
              work: {
                  title: 'Exporting',
                  steps: [
                      { label: `Render at ${pixels}`, seconds: 3 },
                      { label: 'Compress the PNG', seconds: 1.5 },
                  ],
              },
              error: {
                  title: 'Image too small',
                  detail: `The photo is 400 px wide; it will look blurry at ${width} px.`,
                  action: 'Use anyway',
              },
              warning: {
                  title: 'Text near the edge',
                  detail: `Part of the heading is outside the ${own.platform} safe area.`,
              },
          }
        : STATES;
    const frameText = (part: 'pixels' | 'platform' | 'note') => (
        <SocialFrameText
            part={part}
            pixels={pixels}
            platform={platform}
            note={own?.note ?? 'Safe area shown'}
        />
    );
    const rail = RAIL.map((item) => ({
        ...item,
        active: item.label === section,
        onClick: () => setSection(item.label),
    }));
    return (
        <ToolWorkspace
            history={
                own?.history ??
                (own
                    ? [
                          {
                              label: `${own.platform} ${own.pixels}`,
                              kind: 'setting',
                              minutesAgo: 30,
                          },
                          { label: 'Add the headline', kind: 'edit', minutesAgo: 24 },
                          { label: 'Export PNG', kind: 'export', minutesAgo: 20 },
                      ]
                    : HISTORY)
            }
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            rail={rail}
            railLabel="Design tools"
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'PNG' }, { label: 'JPEG' }, { label: 'WebP' }],
            }}
            sheetTitle={section}
            options={
                <>
                    <StripTitle>{section}</StripTitle>
                    <StripField label="Font">
                        <Select value={font ?? 'inter'} onValueChange={setFont}>
                            <SelectTrigger aria-label="Font">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="inter">Inter</SelectItem>
                                <SelectItem value="serif">Serif</SelectItem>
                                <SelectItem value="mono">Mono</SelectItem>
                            </SelectContent>
                        </Select>
                    </StripField>
                    <Input
                        width="fit"
                        value={fontSize ?? '64'}
                        onChange={(event) => setFontSize(event.target.value)}
                        inputMode="numeric"
                        aria-label="Font size"
                    />
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Bold"
                        aria-pressed={bold}
                        onClick={() => setBold(!bold)}
                    >
                        <HugeiconsIcon icon={TextBoldIcon} />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Align centre"
                        aria-pressed={centred}
                        onClick={() => setCentred(!centred)}
                    >
                        <HugeiconsIcon icon={TextAlignCenterIcon} />
                    </Button>
                    <ColorField label="Text colour" color="#ffffff" name="White" outlined />
                    <StatusNote>Options for the selected text</StatusNote>
                </>
            }
            main={(size) => (
                <Canvas>
                    <ToolValuesContext.Provider
                        value={{
                            fields: values?.fields ?? [],
                            set: values?.set ?? (() => undefined),
                            ...values,
                            values: { ...values?.values, ...typed },
                        }}
                    >
                        <SocialArtboard size={size} heading={heading} text={text} pixels={pixels} />
                    </ToolValuesContext.Provider>
                </Canvas>
            )}
            status={
                <>
                    <StatusNote>{frameText('note')}</StatusNote>
                    <BarSpacer />
                    <StatusNote>{example ? 'PNG' : <>{frameText('pixels')} · PNG</>}</StatusNote>
                </>
            }
            inspectorLabel="Size and layers"
            inspector={
                <>
                    <InspectorSection title="Size">
                        <KeyValue label="Platform">{frameText('platform')}</KeyValue>
                        <KeyValue label="Pixels">{frameText('pixels')}</KeyValue>
                        {own ? null : (
                            <Button size="sm" onClick={() => setSizeIndex(sizeIndex + 1)}>
                                <HugeiconsIcon icon={ArrowExpandIcon} />
                                Change size
                            </Button>
                        )}
                    </InspectorSection>
                    <InspectorSection title="Layers">
                        <HistoryList label="Layers">
                            {heading ? (
                                <HistoryItem icon={TextFontIcon} current>
                                    {heading}
                                </HistoryItem>
                            ) : null}
                            {text ? <HistoryItem icon={TextFontIcon}>{text}</HistoryItem> : null}
                            {own ? <HistoryItem icon={Image01Icon}>Photo</HistoryItem> : null}
                            <HistoryItem icon={SquareIcon}>Background</HistoryItem>
                        </HistoryList>
                    </InspectorSection>
                </>
            }
        />
    );
}
