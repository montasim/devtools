import { ImageToolPanel, type ImageInput } from './image-tool-panel';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DownloadButton } from '@/features/json/components/download-button';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Motion } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { NumberField } from '@/features/utilities/components/kit';

import { Image01Icon } from '@hugeicons/core-free-icons';
import {
    extOf,
    OUTPUT_TYPES,
    render,
    type ImageEdit,
    type OutputType,
    type Picture,
} from './image';

export default function ImageEditor({ pic, input }: { pic: Picture | null; input: ImageInput }) {
    const initial = {
        x: 0,
        y: 0,
        width: pic?.width ?? 0,
        height: pic?.height ?? 0,
        turn: 0,
        flipX: false,
        flipY: false,
    };
    const [edit, setEdit] = useState<ImageEdit>(initial);
    const [type, setType] = useState<OutputType>('image/png');
    const [preview, setPreview] = useState<{ key: string; url?: string; error?: string }>();
    const download = useDownload();
    const w = edit.turn % 2 ? edit.height : edit.width;
    const h = edit.turn % 2 ? edit.width : edit.height;
    const valid =
        !!pic &&
        [edit.x, edit.y, edit.width, edit.height].every(Number.isInteger) &&
        edit.x >= 0 &&
        edit.y >= 0 &&
        edit.width > 0 &&
        edit.height > 0 &&
        edit.x + edit.width <= pic.width &&
        edit.y + edit.height <= pic.height;
    const key = JSON.stringify(edit);
    const current = preview?.key === key ? preview : undefined;

    useEffect(() => {
        if (!valid || !pic) return;
        let cancelled = false;
        let url: string | undefined;
        const timer = window.setTimeout(() => {
            void render(pic.bitmap, w, h, 'image/png', 1, edit).then(
                (blob) => {
                    if (cancelled) return;
                    url = URL.createObjectURL(blob);
                    setPreview({ key, url });
                },
                (error: Error) => {
                    if (!cancelled) setPreview({ key, error: error.message });
                },
            );
        }, 120);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            if (url) URL.revokeObjectURL(url);
        };
    }, [pic, edit, valid, key, w, h]);

    const formats =
        pic && valid
            ? [...OUTPUT_TYPES]
                  .sort((a, b) => Number(b.value === type) - Number(a.value === type))
                  .map((format) => ({
                      id: format.value,
                      group: 'Images' as const,
                      label: format.label,
                      hint: 'Save the edited image',
                      icon: Image01Icon,
                      file: pic.name + '-edited.' + extOf(format.value),
                      build: async () => ({
                          data: await render(pic.bitmap, w, h, format.value, 0.9, edit),
                          mime: format.value,
                      }),
                  }))
            : [];
    const fields = [
        { key: 'x', label: 'Left', max: pic?.width ?? 0, min: 0 },
        { key: 'y', label: 'Top', max: pic?.height ?? 0, min: 0 },
        { key: 'width', label: 'Crop width', max: pic?.width ?? 1, min: 1 },
        { key: 'height', label: 'Crop height', max: pic?.height ?? 1, min: 1 },
    ] as const;

    return (
        <ImageToolPanel
            input={input}
            fill
            title="Edited image"
            guide="image-edit-result"
            actions={
                <DownloadButton
                    formats={formats}
                    disabled={!current?.url}
                    onPick={download.start}
                />
            }
            settings={
                pic && (
                    <>
                        <div
                            data-guide="image-crop"
                            className="flex min-w-0 flex-wrap items-center gap-2"
                        >
                            {fields.map(({ key, label, min, max }) => (
                                <NumberField
                                    key={key}
                                    label={label}
                                    value={edit[key]}
                                    min={min}
                                    max={max}
                                    width="w-20"
                                    suffix="px"
                                    onChange={(value) =>
                                        setEdit((current) => ({ ...current, [key]: value }))
                                    }
                                />
                            ))}
                        </div>
                        <div
                            data-guide="image-transform"
                            className="flex min-w-0 flex-wrap items-center gap-2"
                        >
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!pic}
                                onClick={() =>
                                    setEdit((old) => ({ ...old, turn: (old.turn + 1) % 4 }))
                                }
                            >
                                Rotate 90°
                            </Button>
                            <label className="flex items-center gap-2 text-xs">
                                <Checkbox
                                    checked={edit.flipX}
                                    disabled={!pic}
                                    onCheckedChange={(checked) =>
                                        setEdit((old) => ({ ...old, flipX: checked === true }))
                                    }
                                />
                                Flip horizontal
                            </label>
                            <label className="flex items-center gap-2 text-xs">
                                <Checkbox
                                    checked={edit.flipY}
                                    disabled={!pic}
                                    onCheckedChange={(checked) =>
                                        setEdit((old) => ({ ...old, flipY: checked === true }))
                                    }
                                />
                                Flip vertical
                            </label>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!pic}
                                onClick={() => setEdit(initial)}
                            >
                                Reset
                            </Button>
                            <BarSelect
                                label="Format"
                                options={OUTPUT_TYPES}
                                value={type}
                                onChange={setType}
                            />
                        </div>
                    </>
                )
            }
        >
            <Motion
                motionKey={current?.url ?? current?.error ?? (pic ? 'pending' : 'empty')}
                className="flex min-h-0 flex-1 flex-col"
            >
                {!pic ? (
                    input.empty
                ) : !valid || current?.error ? (
                    <div className="p-4">
                        <ToolError
                            message={
                                current?.error ||
                                'Keep the crop rectangle inside the original image.'
                            }
                        />
                    </div>
                ) : current?.url ? (
                    <figure className="grid flex-1 content-center justify-items-center gap-2 p-4">
                        <img
                            alt="Edited preview"
                            src={current.url}
                            className="max-h-[50vh] max-w-full object-contain"
                        />
                        <figcaption className="text-xs">
                            {w} × {h} px
                        </figcaption>
                    </figure>
                ) : (
                    <WorkSkeleton kind="report" label="Drawing the edited image" />
                )}
            </Motion>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </ImageToolPanel>
    );
}
