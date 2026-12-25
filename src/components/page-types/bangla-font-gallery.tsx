import { Search01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import { Badge } from '@/components/ui/badge';
import {
    CompareItem,
    CompareStrip,
    CompareToggle,
    CopyCssButton,
    FontCard,
    FontGallery,
    FontGrid,
    FontMissing,
    FontSample,
    SourceLinkButton,
} from '@/components/ui/bangla-fonts';
import { Button } from '@/components/ui/button';
import { NoMatch } from '@/components/ui/launcher';
import { useToolValues } from '@/hooks/use-tool-values';
import {
    BANGLA_FONTS,
    BANGLA_SAMPLE,
    filterFonts,
    fontStack,
    localFamily,
    shownWeight,
    weightNote,
} from '@/lib/bangla-fonts';
import { t } from '@/lib/language';

const DEVICE_FONTS = BANGLA_FONTS.filter((font) => !font.bundled);

export function BanglaFontGallery({
    pinned,
    onPinned,
}: {
    pinned: string[];
    onPinned: (ids: string[]) => void;
}) {
    const values = useToolValues();
    const [installed, setInstalled] = useState<Record<string, boolean>>({});
    useEffect(() => {
        let live = true;
        void import('@/styles/bangla-fonts.css').then(() =>
            Promise.all(
                DEVICE_FONTS.map(async (font) => {
                    const probe = `16px '${localFamily(font)}'`;
                    await document.fonts.load(probe, 'অ').catch(() => []);
                    return [font.id, document.fonts.check(probe, 'অ')] as const;
                }),
            ).then((found) => {
                if (live) setInstalled(Object.fromEntries(found));
            }),
        );
        return () => {
            live = false;
        };
    }, []);
    const raw = settingOf(values, 'sample');
    const sample = typeof raw === 'string' ? raw.trim() : BANGLA_SAMPLE;
    const query = String(settingOf(values, 'filter') ?? '');
    const style = String(settingOf(values, 'style') ?? 'All');
    const size = Math.min(72, Math.max(14, Number(settingOf(values, 'size')) || 32));
    const weight = Number(settingOf(values, 'weight')) || 400;
    const fonts = filterFonts(query, style);
    const compared = BANGLA_FONTS.filter((font) => pinned.includes(font.id));
    const toggle = (id: string) =>
        onPinned(pinned.includes(id) ? pinned.filter((each) => each !== id) : [...pinned, id]);
    const usable = (id: string) => installed[id] !== false;
    return (
        <FontGallery>
            {compared.length ? (
                <CompareStrip count={compared.length} onClear={() => onPinned([])}>
                    {compared.map((font) => (
                        <CompareItem
                            key={font.id}
                            name={font.name}
                            onRemove={() => toggle(font.id)}
                        >
                            <FontSample
                                family={usable(font.id) ? localFamily(font) : undefined}
                                size={size}
                                weight={shownWeight(font, weight)}
                            >
                                {sample || font.bangla}
                            </FontSample>
                        </CompareItem>
                    ))}
                </CompareStrip>
            ) : null}
            {fonts.length === 0 ? (
                <NoMatch
                    icon={Search01Icon}
                    title={t('No fonts match “{{a}}”', { a: query.trim() || style })}
                    detail="Search by a font name, a maker or a use such as “headline”, “body” or “poster”, or set Style to All."
                >
                    <Button
                        size="sm"
                        onClick={() => {
                            values?.set('filter', '');
                            values?.set('style', 'All');
                        }}
                    >
                        {t('Show all fonts')}
                    </Button>
                </NoMatch>
            ) : (
                <FontGrid>
                    {fonts.map((font) => {
                        const note = weightNote(font, weight);
                        const missing = installed[font.id] === false;
                        return (
                            <FontCard
                                key={font.id}
                                name={font.name}
                                bangla={font.bangla}
                                family={missing ? undefined : localFamily(font)}
                                maker={font.maker}
                                goodFor={font.goodFor}
                                badges={
                                    <>
                                        <Badge>{font.style}</Badge>
                                        <Badge tone={font.bundled ? 'success' : 'neutral'}>
                                            {font.licence}
                                        </Badge>
                                        {note ? <Badge tone="warning">{note}</Badge> : null}
                                    </>
                                }
                                actions={
                                    <>
                                        <CopyCssButton
                                            onCopy={() =>
                                                navigator.clipboard.writeText(
                                                    `font-family: ${fontStack(font)};`,
                                                )
                                            }
                                        />
                                        <SourceLinkButton
                                            href={font.source}
                                            label={t('{{a}} official source', { a: font.name })}
                                        />
                                        <CompareToggle
                                            pinned={pinned.includes(font.id)}
                                            full={pinned.length >= 3}
                                            onToggle={() => toggle(font.id)}
                                        />
                                    </>
                                }
                            >
                                {missing ? (
                                    <FontMissing href={font.source} publisher="OmicronLab" />
                                ) : (
                                    <FontSample
                                        family={localFamily(font)}
                                        size={size}
                                        weight={shownWeight(font, weight)}
                                    >
                                        {sample || font.bangla}
                                    </FontSample>
                                )}
                            </FontCard>
                        );
                    })}
                </FontGrid>
            )}
        </FontGallery>
    );
}
