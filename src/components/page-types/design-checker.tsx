import {
    ArrowDataTransferHorizontalIcon,
    Cancel01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { BanglaFontGallery } from '@/components/page-types/bangla-font-gallery';
import { BanglaFontStatus } from '@/components/page-types/bangla-font-status';
import {
    contrastAdvice,
    contrastReport,
    fontCss,
    LEVELS,
    shownRatio,
    svgReport,
} from '@/components/page-types/design-check-tools';
import { DesignCheckView } from '@/components/page-types/design-check-view';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ChipRow, ColorField, ContrastSample } from '@/components/ui/design';
import { Text } from '@/components/ui/typography';
import { FormField, FormHeading } from '@/components/ui/form-fields';
import { Canvas, InspectorSection } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { BANGLA_FONTS, fontsCss } from '@/lib/bangla-fonts';
import { contrastRatio } from '@/lib/contrast';
import { cssFile } from '@/lib/css-file';
import { downloadBlob, downloadText } from '@/lib/download';
import { svgFacts } from '@/lib/svg-facts';
import { useHydrated } from '@/hooks/use-hydrated';
import { useOwnValues } from '@/hooks/use-own-values';
import { drawSvg } from '@/tools/images/page-engines';
import { settingsFor } from '@/lib/tool-settings';
import type { HistorySeed } from '@/lib/tool-history';
import { t } from '@/lib/language';

const STATES: ToolStates = {
    work: {
        title: 'Checking contrast',
        steps: [
            { label: 'Read the colors', seconds: 0.6 },
            { label: 'Check each pair', seconds: 2, total: 14, unit: 'pairs' },
        ],
    },
    error: {
        title: 'Color can’t be read',
        detail: '“slate” isn’t a color name browsers know. Use hex or rgb().',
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
    const bangla = identity?.id === 'bangla-fonts';
    const ratio = contrastRatio(text, background);
    const advice = contrastAdvice(text, background, ratio);
    const id = identity?.id ?? 'contrast-checker';
    const values = useOwnValues(id);
    const hydrated = useHydrated();
    const svg = String((id === 'svg-viewer' ? values.svg : values.source) ?? '');
    const facts = hydrated && svg.trim() ? svgFacts(svg) : undefined;
    const good = facts && !('problem' in facts) ? facts : undefined;
    const ownDownloads = () => {
        if (example)
            return [
                {
                    label: 'Report (.txt)',
                    onSelect: () =>
                        downloadText('contrast.txt', contrastReport(text, background, ratio)),
                },
                {
                    label: 'CSS variables (.css)',
                    onSelect: () =>
                        downloadText(
                            'colors.css',
                            cssFile('colors', [`--text: ${text};`, `--background: ${background};`]),
                            'text/css',
                        ),
                },
            ];
        if (id === 'svg-inspector')
            return [
                {
                    label: 'Report (.txt)',
                    waiting: !good,
                    onSelect: good && (() => downloadText('svg-report.txt', svgReport(good))),
                },
            ];
        if (id === 'svg-viewer')
            return [
                {
                    label: 'SVG image (.svg)',
                    waiting: !good,
                    onSelect: good && (() => downloadText('image.svg', svg, 'image/svg+xml')),
                },
                {
                    label: 'PNG image, 2× (.png)',
                    waiting: !good,
                    onSelect:
                        good &&
                        (async () => {
                            const picture = await drawSvg(
                                new File([svg], 'image.svg', { type: 'image/svg+xml' }),
                                (width, height) => {
                                    const scale = Math.max(2, 512 / width);
                                    return { width: width * scale, height: height * scale };
                                },
                            );
                            downloadBlob(picture.name, picture.blob);
                        }),
                },
            ];
        return [
            {
                label: 'CSS (.css)',
                onSelect: () => downloadText(`${id}.css`, fontCss(id, values), 'text/css'),
            },
        ];
    };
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
            exactFormats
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
                    : ownDownloads(),
            }}
            sheetTitle="Settings"
            options={
                example ? (
                    <>
                        <FormHeading title="Optional" detail="change only what you need" />
                        <FormField inline label="Text">
                            <ColorField label="Text color" color={text} onChange={setText} />
                        </FormField>
                        <Button
                            size="sm"
                            onClick={() => {
                                setText(background);
                                setBackground(text);
                            }}
                        >
                            <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} />
                            {t('Swap colors')}
                        </Button>
                        <FormField inline label="Background">
                            <ColorField
                                label="Background color"
                                color={background}
                                outlined
                                onChange={setBackground}
                            />
                        </FormField>
                    </>
                ) : undefined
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
                                {shownRatio(ratio)} : 1
                            </Badge>
                            {LEVELS.map((result) => (
                                <Badge
                                    key={result.label}
                                    tone={ratio >= result.needs ? 'success' : 'danger'}
                                    size="lg"
                                >
                                    {t(result.label)}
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
                    <DesignCheckView id={id} values={values} facts={facts} />
                )
            }
            status={
                example ? (
                    <StatusNote>{t('WCAG 2.2')}</StatusNote>
                ) : bangla ? (
                    <BanglaFontStatus />
                ) : undefined
            }
            inspectorLabel={example ? 'Settings' : undefined}
            inspector={
                example ? (
                    <InspectorSection title="Suggestions">
                        <Text size="inherit">{t(advice.note)}</Text>
                        {advice.color ? (
                            <Button size="sm" onClick={() => setText(advice.color ?? text)}>
                                {t('Use')} {advice.color}
                            </Button>
                        ) : null}
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}
