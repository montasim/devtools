import { Certificate01Icon, Search01Icon, SourceCodeIcon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { AI_MODELS } from '@/components/app-pages/settings-data';
import { SettingsFrame } from '@/components/app-pages/settings-frame';
import { Button } from '@/components/ui/button';
import { KeepEmpty, KeepField, KeepSectionLabel } from '@/components/ui/keep';
import { PrefsCard, PrefsLayout, PrefsLinkRow } from '@/components/ui/prefs';
import { ART_HUES } from '@/lib/tool-art';
import { foundIn, t } from '@/lib/language';

const HREFS: Record<string, string> = {
    'Search by meaning': 'https://huggingface.co/Xenova/all-MiniLM-L6-v2',
    'Face finder':
        'https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range',
    'Text reader': 'https://github.com/tesseract-ocr/tessdata_fast/blob/main/LICENSE',
    'Background remover': 'https://huggingface.co/Xenova/modnet',
    'Depth reader': 'https://huggingface.co/onnx-community/depth-anything-v2-small',
    'Image upscaler': 'https://huggingface.co/Xenova/swin2SR-lightweight-x2-64',
    'Speech to text': 'https://huggingface.co/onnx-community/whisper-tiny',
    'Voice typing': 'https://huggingface.co/onnx-community/moonshine-base-ONNX',
    Translator: 'https://huggingface.co/Xenova/m2m100_418M',
};

const source = (href: string) =>
    href.replace(/^https:\/\//, '').replace(/\/blob\/main\/LICENSE$/, '');

const GROUPS = [
    {
        label: 'App',
        rows: [
            {
                icon: SourceCodeIcon,
                hue: ART_HUES.green,
                label: 'DevTools',
                href: 'https://github.com/montasim/devtools/blob/main/LICENSE',
            },
            {
                icon: SourceCodeIcon,
                hue: ART_HUES.green,
                label: 'Parts from DevToolsApp by Ahmed Shamim (MIT)',
                href: 'https://github.com/montasim/devtools/blob/main/LICENSE',
            },
        ],
    },
    {
        label: 'AI models',
        rows: AI_MODELS.map((model) => ({
            icon: model.icon,
            hue: model.hue,
            label: model.name,
            href: HREFS[model.name] ?? '',
        })),
    },
];

const TOTAL = GROUPS.reduce((sum, group) => sum + group.rows.length, 0);

export default function LicencesPage() {
    const [query, setQuery] = useState('');
    const wanted = query.trim().toLowerCase();
    const shown = GROUPS.map((group) => ({
        ...group,
        rows: group.rows.filter((row) => foundIn(wanted, [group.label, row.label, row.href])),
    })).filter((group) => group.rows.length > 0);
    const count = shown.reduce((sum, group) => sum + group.rows.length, 0);
    return (
        <SettingsFrame
            current="about"
            title="Open-source licenses"
            summary={wanted ? `${count} of ${TOTAL}` : t('{{a}} licenses', { a: TOTAL })}
            tools={() => (
                <KeepField
                    icon={Search01Icon}
                    width="library"
                    label="Search licenses"
                    value={query}
                    onValueChange={setQuery}
                >
                    {t('Search licenses')}
                </KeepField>
            )}
        >
            {() =>
                count === 0 ? (
                    <KeepEmpty
                        icon={Certificate01Icon}
                        title={t('No licenses match “{{a}}”', { a: query.trim() })}
                        action={
                            <Button onClick={() => setQuery('')}>{t('Show every license')}</Button>
                        }
                    >
                        {t('Try a model name like “Translator”, or “huggingface”.')}
                    </KeepEmpty>
                ) : (
                    shown.map((group, index) => (
                        <PrefsLayout key={group.label} kind="block" order={index}>
                            <KeepSectionLabel inset="group">{t(group.label)}</KeepSectionLabel>
                            <PrefsCard>
                                {group.rows.map((row) => (
                                    <PrefsLinkRow
                                        key={row.label}
                                        icon={row.icon}
                                        hue={row.hue}
                                        label={row.label}
                                        detail={source(row.href)}
                                        href={row.href}
                                    />
                                ))}
                            </PrefsCard>
                        </PrefsLayout>
                    ))
                )
            }
        </SettingsFrame>
    );
}
