import { FaceDetector } from '@mediapipe/tasks-vision';
import wasmLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

import { cachedBlobs } from './model-cache';
import { recordModelUse } from './model-stats';
import { ensureModel, MODELS } from './models';

/**
 * Face detection for image redaction: MediaPipe's BlazeFace (short range) on its WebAssembly
 * runtime. The runtime (15 MB) is served from this site; the 230 KB model comes from Google's
 * model store. Both are kept in our own cache so Settings can measure and remove them.
 */
const MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
export const FACE_FILES = [wasmLoaderUrl, wasmBinaryUrl, MODEL_URL];

let detector: Promise<FaceDetector> | null = null;
function loadDetector() {
    detector ??= (async () => {
        await ensureModel('face');
        const [loader, binary, model] = await cachedBlobs(MODELS.face.cache, FACE_FILES);
        return FaceDetector.createFromOptions(
            {
                wasmLoaderPath: URL.createObjectURL(loader),
                wasmBinaryPath: URL.createObjectURL(binary),
            },
            {
                baseOptions: {
                    modelAssetBuffer: new Uint8Array(await model.arrayBuffer()),
                    delegate: 'CPU',
                },
                runningMode: 'IMAGE',
                minDetectionConfidence: 0.5,
            },
        );
    })();
    detector.catch(() => (detector = null));
    return detector;
}

/** A face's box, as a share of the image, grown a little so hair and chin are covered too. */
export interface FaceBox {
    x: number;
    y: number;
    width: number;
    height: number;
}
const GROW = 0.2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Faces in the image; downloads the model first if needed (the person agreed). */
export async function findFaces(image: ImageBitmap): Promise<FaceBox[]> {
    const detector = await loadDetector();
    const started = performance.now();
    const found = detector.detect(image).detections;
    recordModelUse('face', { ms: Math.round(performance.now() - started) });
    return found.flatMap(({ boundingBox: b }) => {
        if (!b) return [];
        const x = clamp((b.originX - b.width * GROW) / image.width);
        const y = clamp((b.originY - b.height * GROW * 1.5) / image.height);
        const right = clamp((b.originX + b.width * (1 + GROW)) / image.width);
        const bottom = clamp((b.originY + b.height * (1 + GROW)) / image.height);
        return [{ x, y, width: right - x, height: bottom - y }];
    });
}

export function closeFaceDetector() {
    void detector?.then((d) => d.close()).catch(() => {});
    detector = null;
}
