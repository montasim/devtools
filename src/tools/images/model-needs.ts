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
