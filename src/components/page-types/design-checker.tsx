import {
    ArrowDataTransferHorizontalIcon,
    Cancel01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { BanglaFontGallery } from '@/components/page-types/bangla-font-gallery';
import { BanglaFontStatus } from '@/components/page-types/bangla-font-status';
import { DesignCheckView } from '@/components/page-types/design-check-view';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ChipRow, ColorField, ContrastSample } from '@/components/ui/design';
import { Text } from '@/components/ui/typography';
import { Canvas, InspectorSection, StripField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { BANGLA_FONTS, fontsCss } from '@/lib/bangla-fonts';
import { contrastRatio } from '@/lib/contrast';
import { downloadText } from '@/lib/download';
import { settingsFor } from '@/lib/tool-settings';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    work: {
        title: 'Checking contrast',
        steps: [
            { label: 'Read the colours', seconds: 0.6 },
            { label: 'Check each pair', seconds: 2, total: 14, unit: 'pairs' },
        ],
    },
    error: {
        title: 'Colour can’t be read',
        detail: '“slate” isn’t a colour name browsers know. Use hex or rgb().',
        action: 'Reset',
    },
    warning: { title: 'Fails AA for body text', detail: '3.9 : 1. Fine for large text only.' },
};

const OWN_STATES: ToolStates = {
    work: { title: 'Rendering', steps: [{ label: 'Draw the preview', seconds: 1 }] },
    error: {
        title: 'Check the settings',
        detail: 'One of the values can’t be used. The preview keeps the last valid one.',
    },
    warning: {
        title: 'Unusual values',
        detail: 'Some values are far outside the usual range; the preview uses what you set.',
    },
};

const OWN_DOWNLOADS: Record<string, string[]> = {
    'design-font-pairing': ['CSS'],
    'design-font-preview': ['CSS'],
    'design-svg-inspector': ['Report (.txt)'],
};

const BANGLA_GUIDE = {
    steps: [
        'Type your own Bangla in Preview text, or keep the sample line',
        'Narrow the cards with Search (a name or a use) and Style',
        'Set Size and Weight; a card says when its font lacks that weight',
        'Pin up to 3 fonts with Compare to see them side by side',
        'Copy CSS from a card, or Download the CSS for the pinned or all fonts',
    ],
    tip: 'Kalpurush, SolaimanLipi and Siyam Rupali preview only when they are installed on this device.',
};

const RESULTS = [
    { label: 'AA text', needs: 4.5 },
    { label: 'AAA text', needs: 7 },
    { label: 'UI', needs: 3 },
];

const HISTORY: HistorySeed[] = [
    { label: 'Text #1F2937', kind: 'edit', minutesAgo: 14 },
    { label: 'Background #F8FAFC', kind: 'edit', minutesAgo: 13 },
    { label: 'Check AA', kind: 'run', minutesAgo: 12 },
    { label: 'Large text', kind: 'setting', minutesAgo: 2 },
];

export function DesignCheckerPage({ title = 'Contrast checker', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const example = !identity || !own;
    const [text, setText] = useState('#475569');
    const [background, setBackground] = useState('#f1f5f9');
    const [pinned, setPinned] = useState<string[]>([]);
    const bangla = identity?.id === 'design-bangla-fonts';
    const ratio = contrastRatio(text, background);
    const suggestion =
        ratio >= 7
            ? 'Passes AAA for body text.'
            : ratio >= 4.5
              ? 'Passes AA. AAA needs 7 : 1: move the two colours further apart.'
              : 'Fails AA for body text, which needs 4.5 : 1. Move the two colours further apart.';
    return (
        <ToolWorkspace
            history={
                example
                    ? HISTORY
                    : [{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]
            }
            state={state}
            states={example ? STATES : OWN_STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={bangla ? BANGLA_GUIDE : undefined}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                onClick: bangla
                    ? () =>
                          downloadText(
                              'bangla-fonts.css',
                              fontsCss(
                                  pinned.length
                                      ? BANGLA_FONTS.filter((font) => pinned.includes(font.id))
                                      : BANGLA_FONTS,
                              ),
                              'text/css',
                          )
                    : undefined,
                items: bangla
                    ? [
                          ...(pinned.length
                              ? [{ label: `CSS · ${pinned.length} pinned`, ids: pinned }]
                              : []),
                          { label: 'CSS · all fonts', ids: BANGLA_FONTS.map((font) => font.id) },
                      ].map(({ label, ids }) => ({
                          label,
                          onSelect: () =>
                              downloadText(
                                  'bangla-fonts.css',
                                  fontsCss(BANGLA_FONTS.filter((font) => ids.includes(font.id))),
                                  'text/css',
                              ),
                      }))
                    : (example
                          ? ['Report (.txt)', 'CSS variables']
                          : (own?.out ?? OWN_DOWNLOADS[identity.id] ?? ['Report (.txt)'])
                      ).map((label) => ({ label })),
            }}
            sheetTitle="Suggestions"
            options={
                <>
                    <StripField label="Text">
                        <ColorField label="Text colour" color={text} onChange={setText} />
                    </StripField>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Swap colours"
                        onClick={() => {
                            setText(background);
                            setBackground(text);
                        }}
                    >
                        <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} />
                    </Button>
                    <StripField label="Background">
                        <ColorField
                            label="Background colour"
                            color={background}
                            outlined
                            onChange={setBackground}
                        />
                    </StripField>
                </>
            }
            main={(size) =>
                example ? (
                    <Canvas align="column" gap="md">
                        <ContrastSample
                            text={text}
                            background={background}
                            size={size === 'phone' ? 'sm' : 'md'}
                        />
                        <ChipRow>
                            <Badge tone={ratio >= 4.5 ? 'success' : 'danger'} size="lg">
                                <HugeiconsIcon icon={ratio >= 4.5 ? Tick02Icon : Cancel01Icon} />
                                {ratio.toFixed(1)} : 1
                            </Badge>
                            {RESULTS.map((result) => (
                                <Badge
                                    key={result.label}
                                    tone={ratio >= result.needs ? 'success' : 'danger'}
                                    size="lg"
                                >
                                    {result.label}
                                    <HugeiconsIcon
                                        icon={ratio >= result.needs ? Tick02Icon : Cancel01Icon}
                                    />
                                </Badge>
                            ))}
                        </ChipRow>
                    </Canvas>
                ) : bangla ? (
                    <BanglaFontGallery pinned={pinned} onPinned={setPinned} />
                ) : (
                    <DesignCheckView />
                )
            }
            status={
                example ? (
                    <StatusNote>WCAG 2.2</StatusNote>
                ) : bangla ? (
                    <BanglaFontStatus />
                ) : undefined
            }
            inspectorLabel="Suggestions"
            inspector={
                example ? (
                    <InspectorSection title="Suggestions">
                        <Text size="inherit">{suggestion}</Text>
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}
