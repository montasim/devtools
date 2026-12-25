import { useCallback, useMemo, useState } from 'react';
import { Image01Icon, TextFontIcon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SOCIAL_DESIGN_TOOLS } from '@/components/page-types/social-design-tools';
import { ToolWorkspace, type ToolState, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { SocialCanvas, SocialStage } from '@/components/ui/social';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { BarSpacer, Canvas } from '@/components/ui/workspace';
import { useChosenFiles } from '@/stores/chosen-files';
import { useChatResult } from '@/hooks/use-chat-result';
import { useDesignPhoto } from '@/hooks/use-design-photo';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { downloadBlob } from '@/lib/download';
import { FILE_LIMITS } from '@/lib/file-limits';
import { fileNameFor } from '@/lib/shown-result';
import {
    designSize,
    drawDesign,
    exportDesign,
    IMAGE_FORMATS,
    presetNamed,
    type DesignOptions,
    type DrawnDesign,
} from '@/lib/social-design';
import { settingsFor, type SettingField } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};

const DEFAULTS: DesignOptions = {
    preset: 'Instagram post',
    guides: false,
    title: '',
    secondary: '',
    marker: '',
    markerColor: '#e11d48',
    font: 'Sans-serif',
    alignment: 'Left',
    position: 'Middle',
    scale: 9,
    foreground: '#ffffff',
    fit: 'Cover',
    backgroundMode: 'Gradient',
    background: '#172554',
    accent: '#0f766e',
    accent2: '#f59e0b',
    accent3: '#e11d48',
    panel: 'None',
    outline: '#000000',
    angle: 120,
    zoom: 100,
    x: 50,
    y: 50,
    overlay: 0,
    round: false,
    uppercase: false,
};

function designOptions(
    fields: SettingField[],
    saved: Record<string, ToolValue>,
    preset?: string,
): DesignOptions {
    const merged: Record<string, ToolValue> = { ...DEFAULTS };
    for (const field of fields)
        if (field.k !== 'file' && field.i !== undefined && field.i !== '')
            merged[field.key] = field.i as ToolValue;
    for (const [key, value] of Object.entries(saved)) merged[key] = value;
    if (preset) merged.preset = preset;
    if (!fields?.some((field) => field.key === 'overlay')) merged.overlay = 0;
    return {
        ...(merged as unknown as DesignOptions),
        scale: Number(merged.scale) || DEFAULTS.scale,
        angle: Number(merged.angle) || 0,
        zoom: Number(merged.zoom) || 100,
        x: Number.isFinite(Number(merged.x)) ? Number(merged.x) : 50,
        y: Number.isFinite(Number(merged.y)) ? Number(merged.y) : 50,
        overlay: Number(merged.overlay) || 0,
    };
}

console.assert(
    designOptions([], { preset: 'Pinterest pin' }, 'X / Twitter header').preset ===
        'X / Twitter header' && designOptions([], { zoom: 'x' }).zoom === 100,
    'fixed sizes win and bad numbers fall back',
);

export function SocialDesignPage({ title, tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'instagram-post';
    const setup = SOCIAL_DESIGN_TOOLS[id] ?? SOCIAL_DESIGN_TOOLS['instagram-post'];
    const fields = settingsFor(id, 'social-design')?.f;
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const remember = useToolValuesStore((store) => store.set);
    const { file, photo, problem, reading } = useDesignPhoto(id);
    const [drawn, setDrawn] = useState<DrawnDesign>({ width: 0, height: 0, notes: [] });
    const notes = drawn.notes;
    const [exportProblem, setExportProblem] = useState<{ title: string; detail: string }>();
    const fixedPreset = setup?.preset;
    const options = useMemo(
        () => designOptions(fields ?? [], saved, fixedPreset),
        [fields, saved, fixedPreset],
    );
    const kind = setup?.kind ?? 'poster';
    const draw = useCallback(
        (canvas: HTMLCanvasElement) => {
            const next = drawDesign(canvas, kind, options, photo, true);
            setDrawn((current) =>
                JSON.stringify(current) === JSON.stringify(next) ? current : next,
            );
        },
        [kind, options, photo],
    );
    const drawable = Boolean(drawn.width && photo && !problem && !reading);
    const name = title ?? id;
    useChatResult(
        drawable
            ? async () => {
                  const blob = await exportDesign(kind, options, photo, 'PNG');
                  return [new File([blob], fileNameFor(name, 'png'), { type: blob.type })];
              }
            : undefined,
    );
    if (!setup) return null;
    const preset = presetNamed(options.preset);
    const size = drawn.width ? drawn : designSize(kind, options, photo);
    const pixels = `${size.width.toLocaleString()} × ${size.height.toLocaleString()}`;
    const started =
        saved.started === true ||
        [options.title, options.secondary, options.marker].some((text) => text.trim());
    const waiting = !file && (setup.needsPhoto || !started);
    const kept = setup.needsPhoto && [options.title, options.secondary].some((text) => text.trim());
    const usable = !waiting && !problem && !reading;
    const shownState: ToolState =
        state && state !== 'ready'
            ? state
            : waiting
              ? 'empty'
              : reading
                ? 'work'
                : problem || exportProblem
                  ? 'error'
                  : notes.length
                    ? 'warning'
                    : 'ready';
    const states: ToolStates = {
        drop: {
            icon: Image01Icon,
            title: kept
                ? 'Add a photo for your text'
                : setup.needsPhoto
                  ? 'Add a photo to start'
                  : 'Add a photo or start with text',
            detail: kept
                ? 'Your text and settings are ready. Photos stay on your device and aren’t saved with them.'
                : setup.drop,
            action: 'Choose photo',
            limit: FILE_LIMITS.image,
            multiple: false,
            ...(setup.needsPhoto
                ? {}
                : {
                      folder: 'Start with text',
                      folderIcon: TextFontIcon,
                      onFolder: () => remember(id, 'started', true),
                  }),
        },
        work: { title: 'Opening the photo', steps: [{ label: 'Read the photo', seconds: 0.5 }] },
        error: problem ?? exportProblem ?? { title: 'Something went wrong', detail: 'Try again.' },
        warning: { title: notes[0] ?? 'Check the design', detail: notes.slice(1).join(' · ') },
    };
    const save = (format: string) => {
        if (!usable) return Promise.resolve();
        const chosen = IMAGE_FORMATS[format];
        return exportDesign(kind, options, photo, format).then(
            (blob) => {
                setExportProblem(undefined);
                downloadBlob(fileNameFor(name, chosen?.extension ?? 'png'), blob);
            },
            (error: unknown) =>
                setExportProblem({
                    title: 'The image couldn’t be made',
                    detail: error instanceof Error ? error.message : 'Try PNG instead.',
                }),
        );
    };
    return (
        <ToolWorkspace
            history={[{ label: `${preset.name} ${pixels}`, kind: 'setting', minutesAgo: 1 }]}
            guide={setup.guide}
            secrets={{ photo: file?.name ?? '' }}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={
                file
                    ? {
                          name: file.name,
                          detail: photo
                              ? `${photo.width.toLocaleString()} × ${photo.height.toLocaleString()} px`
                              : `${(file.size / 1e6).toFixed(1)} MB`,
                          icon: Image01Icon,
                          onRemove: () => setExportProblem(undefined),
                      }
                    : undefined
            }
            canUndo
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.keys(IMAGE_FORMATS).map((format) => ({
                    label: format,
                    onSelect: () => save(format),
                })),
            }}
            main={() =>
                !waiting ? (
                    <SocialStage
                        action={
                            <FileImportMenu
                                onFiles={(files) =>
                                    useChosenFiles.getState().hand(id, files.slice(0, 1))
                                }
                                accept="image/*"
                                label={file ? 'Replace photo' : 'Add photo'}
                                icon={Image01Icon}
                                variant="outline"
                            />
                        }
                    >
                        {usable ? (
                            <SocialCanvas
                                label={t('{{a}} preview, {{b}} pixels', {
                                    a:
                                        kind === 'meme' || kind === 'caption'
                                            ? 'Image'
                                            : preset.name,
                                    b: pixels,
                                })}
                                round={options.round}
                                draw={draw}
                            />
                        ) : null}
                    </SocialStage>
                ) : (
                    <Canvas>{null}</Canvas>
                )
            }
            status={
                <>
                    <StatusNote>
                        {kind === 'meme' || kind === 'caption'
                            ? `${pixels} px`
                            : `${preset.name} · ${pixels} px`}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {preset.note && options.guides ? t(preset.note) : t('Made on this device')}
                    </StatusNote>
                </>
            }
        />
    );
}
