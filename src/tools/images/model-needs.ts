import { MODEL_CACHE } from '@/lib/model-cache';
import { inModelCache, type ModelNeed } from '@/lib/model-consent';
import { readerFiles } from '@/lib/reader-storage';
import { READER_LANGUAGES } from '@/tools/images/reader-languages';

export const CUTOUT_MODEL = 'Xenova/modnet';
export const DEPTH_MODEL = 'onnx-community/depth-anything-v2-small';
export const UPSCALE_MODEL = 'Xenova/swin2SR-lightweight-x2-64';
export const FACE_MODEL = 'face-finder';
export const FACE_FILE =
    'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
export const OBJECT_MODEL = 'mirage';
const CACTUS = 'https://huggingface.co/Cactus-Compute';
const RUNTIME = `${CACTUS}/cactus/resolve/d5ad8824d2f5305114f9b2eceb1e7c682b4edfc1/releases/4.0.0/wasm`;
export const OBJECT_FILES = {
    script: {
        url: `${RUNTIME}/cactus.js`,
        hash: 'bb61bcf0c48712bfb9cd0ade8f0748889dfde9944ac308220f42afbc605f82bc',
    },
    engine: {
        url: `${RUNTIME}/cactus.wasm`,
        hash: '4198b30795ded7739fe6c9e80bf26d5a844767c081574d40c8dc0487cde8b4b6',
    },
    model: {
        url: `${CACTUS}/mirage/resolve/3d03cee88c0acbe4e71b94b567ab14e6e55f40c9/mirage.cact`,
        hash: '4249a0f7515272ff76b9414bec17d7e7daf84b15b66c7fb4f17fce1e66f9f237',
    },
};
export const MATCHER_MODEL = 'face_recognition_sface';
export const MATCHER_FILES = {
    detector: {
        url: '/models/face-detector.onnx',
        hash: 'ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0',
    },
    matcher: {
        url: 'https://huggingface.co/opencv/face_recognition_sface/resolve/3d7082438a6e4551e840c9b2bb60b71e8da4b524/face_recognition_sface_2021dec.onnx',
        hash: '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79',
    },
};
export const READER_MODEL = 'text-reader';

const need = (id: string, name: string, size: string): ModelNeed => ({
    id,
    name,
    size,
    present: () => inModelCache(`/${id}/`),
});

export const CUTOUT_NEED = need(CUTOUT_MODEL, 'background remover', 'about 7 MB');
export const DEPTH_NEED = need(DEPTH_MODEL, 'depth reader', 'about 27 MB');
export const UPSCALE_NEED = need(UPSCALE_MODEL, 'image upscaler', 'about 8 MB');
export const FACE_NEED: ModelNeed = {
    ...need(FACE_MODEL, 'face finder', 'about 15 MB'),
    present: async () => Boolean(await (await caches.open(MODEL_CACHE)).match(FACE_FILE)),
};

export const OBJECT_NEED: ModelNeed = {
    ...need(OBJECT_MODEL, 'image analyzer', 'about 23 MB'),
    present: async () =>
        Boolean(await (await caches.open(MODEL_CACHE)).match(OBJECT_FILES.model.url)),
};

export const MATCHER_NEED: ModelNeed = {
    ...need(MATCHER_MODEL, 'face matcher', 'about 39 MB'),
    present: async () =>
        Boolean(await (await caches.open(MODEL_CACHE)).match(MATCHER_FILES.matcher.url)),
};

const reader = (id: string, name: string, size: string, code: string): ModelNeed => ({
    ...need(id, name, size),
    present: async () => (await readerFiles()).some((file) => file.language === code),
});

export const READER_NEED = reader(READER_MODEL, 'text reader (English)', 'about 7 MB', 'eng');

export const readerNeeds = (languages: string[]) =>
    languages.map((name) =>
        name === 'English'
            ? READER_NEED
            : reader(
                  `${READER_MODEL}-${READER_LANGUAGES[name] ?? name}`,
                  `text reader (${name})`,
                  'about 6 MB',
                  READER_LANGUAGES[name] ?? 'eng',
              ),
    );
