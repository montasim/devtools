import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { downloadFile } from '@/features/security/components/local-file-page';
import { Empty, Motion, Panel, SplitDownload } from '@/features/security/components/security-ui';
import { NumberField } from '@/features/utilities/components/kit';

export function useImageUrl(file?: File) {
    const [current, setCurrent] = useState<{ file: File; url: string }>();
    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        const frame = requestAnimationFrame(() => setCurrent({ file, url }));
        return () => {
            cancelAnimationFrame(frame);
            URL.revokeObjectURL(url);
        };
    }, [file]);
    return current && current.file === file ? current.url : '';
}

export function ImageViewer({
    files,
    importAction,
    sourceBar,
    upload,
}: {
    files: File[];
    importAction: ReactNode;
    sourceBar: ReactNode;
    upload: ReactNode;
}) {
    const [index, setIndex] = useState(0);
    const [zoom, setZoom] = useState(100);
    const [failed, setFailed] = useState<File>();
    const scroll = useRef<HTMLDivElement>(null);
    const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
    const selected = Math.max(0, Math.min(index, files.length - 1));
    const file = files[selected];
    const url = useImageUrl(file);
    function walk(step: number) {
        setIndex(Math.max(0, Math.min(selected + step, files.length - 1)));
    }
    return (
        <Panel
            title="Image viewer"
            fill
            guide="image-result"
            settings={
                file && (
                    <>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={selected === 0}
                            onClick={() => walk(-1)}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={selected >= files.length - 1}
                            onClick={() => walk(1)}
                        >
                            Next
                        </Button>
                        <NumberField
                            label="Zoom (%)"
                            value={zoom}
                            min={25}
                            max={400}
                            onChange={(value) =>
                                setZoom(
                                    Number.isFinite(value)
                                        ? Math.max(25, Math.min(400, value))
                                        : 100,
                                )
                            }
                        />
                        <Button variant="outline" size="sm" onClick={() => setZoom(100)}>
                            Fit
                        </Button>
                    </>
                )
            }
            actions={
                <>
                    {importAction}
                    {file && file !== failed && <SplitDownload formats={[downloadFile(file)]} />}
                </>
            }
        >
            {sourceBar}
            {!file ? (
                upload
            ) : (
                <Motion motionKey={url} className="flex min-h-0 flex-1 flex-col">
                    <p className="px-4 py-2 text-xs text-slate-500" aria-live="polite">
                        {selected + 1} / {files.length} · {file.name}
                    </p>
                    {file === failed ? (
                        <Empty task="image-workflow-viewer" title="Image could not be opened">
                            Choose another image from the list.
                        </Empty>
                    ) : (
                        <div
                            ref={scroll}
                            tabIndex={0}
                            aria-label="Image preview. Left and right arrows change images."
                            className="min-h-0 flex-1 cursor-grab overflow-auto bg-slate-50 focus-visible:outline-brand-500 active:cursor-grabbing dark:bg-white/5"
                            onKeyDown={(event) => {
                                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                                    event.preventDefault();
                                    walk(event.key === 'ArrowLeft' ? -1 : 1);
                                }
                            }}
                            onPointerDown={(event) => {
                                if (event.pointerType !== 'mouse' || event.button !== 0) return;
                                event.currentTarget.setPointerCapture(event.pointerId);
                                drag.current = {
                                    x: event.clientX,
                                    y: event.clientY,
                                    left: event.currentTarget.scrollLeft,
                                    top: event.currentTarget.scrollTop,
                                };
                            }}
                            onPointerMove={(event) => {
                                if (!drag.current) return;
                                scroll.current?.scrollTo(
                                    drag.current.left - event.clientX + drag.current.x,
                                    drag.current.top - event.clientY + drag.current.y,
                                );
                            }}
                            onPointerUp={() => {
                                drag.current = null;
                            }}
                            onPointerCancel={() => {
                                drag.current = null;
                            }}
                        >
                            {url && (
                                <div
                                    className="grid min-h-full place-items-center p-3"
                                    style={{ width: zoom + '%' }}
                                >
                                    <img
                                        src={url}
                                        alt={file.name}
                                        draggable={false}
                                        className={
                                            zoom === 100
                                                ? 'max-h-[67vh] max-w-full object-contain'
                                                : 'w-full object-contain'
                                        }
                                        onError={() => setFailed(file)}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </Motion>
            )}
        </Panel>
    );
}
