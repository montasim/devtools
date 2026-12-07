import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { downloadFile } from '@/features/security/components/local-file-page';
import { FILE_WORKSPACE } from '@/features/security/components/layout';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SplitDownload } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { canvasAt, encodeCanvas } from './browser-canvas';
import { fileFrom } from './image-media';
import { useImageUrl } from './image-viewer';
import { imageDefaults, imageFields, type ImageWorkflowTask } from './image-workflows';
import { enabled, number } from './photo-effects';

export function WebcamPage({ task }: { task: ImageWorkflowTask }) {
    const [options, setOptions] = useState(() => imageDefaults('webcam'));
    const [error, setError] = useState('');
    const [connecting, setConnecting] = useState(false);
    const [stream, setStream] = useState<MediaStream>();
    const [count, setCount] = useState<number>();
    const [picture, setPicture] = useState<File>();
    const url = useImageUrl(picture);
    const video = useRef<HTMLVideoElement>(null);
    const active = useRef<MediaStream>(null);
    const revision = useRef(0);
    const timer = useRef<number>(undefined);
    useEffect(
        () => () => {
            revision.current++;
            window.clearTimeout(timer.current);
            active.current?.getTracks().forEach((track) => track.stop());
        },
        [],
    );
    useEffect(() => {
        if (video.current) video.current.srcObject = stream ?? null;
    }, [stream]);

    function stop() {
        revision.current++;
        window.clearTimeout(timer.current);
        active.current?.getTracks().forEach((track) => track.stop());
        active.current = null;
        setStream(undefined);
        setCount(undefined);
        setConnecting(false);
    }

    async function connect() {
        const request = ++revision.current;
        setError('');
        setConnecting(true);
        try {
            if (!navigator.mediaDevices)
                throw new Error('Camera access requires HTTPS or localhost.');
            const source = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
            });
            if (request !== revision.current) {
                source.getTracks().forEach((track) => track.stop());
                return;
            }
            active.current = source;
            for (const track of source.getVideoTracks())
                track.addEventListener(
                    'ended',
                    () => {
                        if (active.current === source) stop();
                    },
                    { once: true },
                );
            setStream(source);
        } catch (cause) {
            if (request === revision.current)
                setError(
                    (cause as Error).name === 'NotAllowedError'
                        ? 'Camera access was denied. Allow it in your browser to take a photo.'
                        : (cause as Error).message,
                );
        } finally {
            if (request === revision.current) setConnecting(false);
        }
    }

    function capture() {
        if (!stream || count !== undefined) return;
        setError('');
        const request = revision.current;
        const step = async (left: number) => {
            if (request !== revision.current) return;
            if (left > 0) {
                setCount(left);
                timer.current = window.setTimeout(() => void step(left - 1), 1000);
                return;
            }
            try {
                const source = video.current;
                if (!source?.videoWidth)
                    throw new Error('Wait for the camera preview before taking a photo.');
                const frame = canvasAt(source.videoWidth, source.videoHeight);
                try {
                    if (enabled(options, 'flipX')) {
                        frame.context.translate(frame.canvas.width, 0);
                        frame.context.scale(-1, 1);
                    }
                    frame.context.drawImage(source, 0, 0);
                    const blob = await encodeCanvas(frame.canvas, 'image/png');
                    if (request === revision.current)
                        setPicture(fileFrom(blob, 'webcam-photo.png'));
                } finally {
                    frame.canvas.width = 0;
                }
            } catch (cause) {
                if (request === revision.current) setError((cause as Error).message);
            } finally {
                if (request === revision.current) setCount(undefined);
            }
        };
        setCount(0);
        void step(number(options, 'delay', 3));
    }

    return (
        <div className={FILE_WORKSPACE} data-enter>
            <Panel
                title="Photo"
                guide="image-result"
                fill
                settings={
                    <div
                        data-guide="image-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        {imageFields('webcam').map((field) => (
                            <Setting
                                key={field.key}
                                field={field}
                                value={options[field.key]}
                                set={(value) =>
                                    setOptions((previous: DesignValues) => ({
                                        ...previous,
                                        [field.key]:
                                            typeof value === 'number'
                                                ? Math.max(0, Math.min(10, Math.round(value || 0)))
                                                : value,
                                    }))
                                }
                            />
                        ))}
                    </div>
                }
                actions={
                    <>
                        {stream ? (
                            <>
                                <Button size="sm" variant="outline" onClick={stop}>
                                    Stop camera
                                </Button>
                                <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={count !== undefined}
                                    onClick={capture}
                                >
                                    Take photo
                                </Button>
                            </>
                        ) : (
                            <Button
                                size="sm"
                                variant="primary"
                                data-guide="image-source"
                                disabled={connecting}
                                onClick={() => void connect()}
                            >
                                Enable camera
                            </Button>
                        )}
                        {picture && <SplitDownload formats={[downloadFile(picture)]} />}
                    </>
                }
            >
                {error && <ToolError message={error} />}
                {stream ? (
                    <figure className="relative grid p-4">
                        <video
                            aria-label="Camera preview"
                            className="mx-auto max-w-full rounded-lg"
                            style={{
                                transform: enabled(options, 'flipX') ? 'scaleX(-1)' : undefined,
                            }}
                            ref={video}
                            muted
                            playsInline
                            autoPlay
                        />
                        {count !== undefined && count > 0 && (
                            <span
                                role="status"
                                className="pointer-events-none absolute inset-0 grid place-items-center text-6xl font-bold text-white drop-shadow-md"
                            >
                                {count}
                            </span>
                        )}
                    </figure>
                ) : connecting ? (
                    <WorkSkeleton kind="image" label="Opening camera preview" />
                ) : !url ? (
                    <Empty task={task} title="Camera preview will appear here">
                        Enable your camera to take a photo.
                    </Empty>
                ) : null}
                {url && (
                    <Motion motionKey={url} className="flex min-h-0 flex-1 flex-col">
                        <img
                            src={url}
                            alt="Captured photo"
                            className="mx-auto max-h-[67vh] max-w-full object-contain p-4"
                        />
                    </Motion>
                )}
            </Panel>
        </div>
    );
}
