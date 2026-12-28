import {
    AiVisionRecognitionIcon,
    ArrowExpandIcon,
    AudioWave01Icon,
    BlurIcon,
    FaceIdIcon,
    ImageRemoveIcon,
    Mic01Icon,
    Search01Icon,
    TextIcon,
    TranslateIcon,
    UserSearch01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { ART_HUES } from '@/lib/tool-art';
import { loadTranslationModel, TRANSLATION_NEED } from '@/lib/translate';
import { loadVoiceModel, VOICE_NEED } from '@/lib/voice-model';
import {
    CUTOUT_NEED,
    DEPTH_NEED,
    FACE_NEED,
    MATCHER_NEED,
    OBJECT_NEED,
    READER_NEED,
    UPSCALE_NEED,
} from '@/tools/images/model-needs';
import { SPEECH_NEED } from '@/tools/media/speech';

export type ModelLoader = (progress: (done: number, total: number) => void) => Promise<unknown>;

const imageModel =
    (id: string): ModelLoader =>
    async (progress) =>
        (await import('@/tools/images/models')).loadImageModel(id, progress);

const faceFinder: ModelLoader = async (progress) =>
    (await import('@/tools/images/page-engines')).loadFaceFinder(progress);

const objectFinder: ModelLoader = async (progress) =>
    (await import('@/tools/images/object-finder')).loadObjectFinder(progress);

const faceMatcher: ModelLoader = async (progress) =>
    (await import('@/tools/images/face-engine')).matcherFiles(progress);

const textReader: ModelLoader = async (progress) => {
    const { openReader } = await import('@/tools/images/text-reader');
    const { signal } = new AbortController();
    const reader = await openReader(['English'], { signal }, (share) =>
        progress(Math.round(share * 100), 100),
    );
    reader.close();
};

export type KnownModel = {
    id: string;
    name: string;
    model: string;
    icon: IconSvgElement;
    hue: string;
    megabytes: number;
    detail: string;
    languages?: string[];
    need?: string;
    load?: ModelLoader;
};

export const KNOWN_MODELS: KnownModel[] = [
    {
        id: 'all-MiniLM-L6-v2',
        name: 'Meaning model',
        model: 'all-MiniLM-L6-v2',
        icon: Search01Icon,
        hue: ART_HUES.green,
        megabytes: 23,
        detail: 'Search by meaning, Group lines by meaning, Find similar lines and Key phrase extractor.',
    },
    {
        id: 'face-finder',
        name: 'Face finder',
        model: 'BlazeFace',
        icon: FaceIdIcon,
        hue: ART_HUES.pink,
        megabytes: 15,
        detail: 'Marks faces in Blur & redact and Redact PDF.',
        need: FACE_NEED.id,
        load: faceFinder,
    },
    {
        id: 'face_recognition_sface',
        name: 'Face matcher',
        model: 'YuNet and SFace',
        icon: UserSearch01Icon,
        hue: ART_HUES.pink,
        megabytes: 39,
        detail: 'Find photos of a person.',
        need: MATCHER_NEED.id,
        load: faceMatcher,
    },
    {
        id: 'text-reader',
        name: 'Text reader',
        model: 'Tesseract',
        icon: TextIcon,
        hue: ART_HUES.sky,
        megabytes: 7,
        detail: 'Image to text, OCR PDF and scanned PDF pages. English here; a tool gets other languages when you pick them.',
        need: READER_NEED.id,
        load: textReader,
    },
    {
        id: 'modnet',
        name: 'Background remover',
        model: 'MODNet',
        icon: ImageRemoveIcon,
        hue: ART_HUES.violet,
        megabytes: 7,
        detail: 'Remove background. Cuts people out of photos.',
        need: CUTOUT_NEED.id,
        load: imageModel(CUTOUT_NEED.id),
    },
    {
        id: 'depth-anything-v2-small',
        name: 'Depth reader',
        model: 'Depth Anything V2 small',
        icon: BlurIcon,
        hue: ART_HUES.indigo,
        megabytes: 27,
        detail: 'Portrait background blur.',
        need: DEPTH_NEED.id,
        load: imageModel(DEPTH_NEED.id),
    },
    {
        id: 'swin2SR-lightweight-x2-64',
        name: 'Image upscaler',
        model: 'Swin2SR lightweight 2×',
        icon: ArrowExpandIcon,
        hue: ART_HUES.orange,
        megabytes: 8,
        detail: 'Upscale image 2×.',
        need: UPSCALE_NEED.id,
        load: imageModel(UPSCALE_NEED.id),
    },
    {
        id: 'mirage',
        name: 'Image analyzer',
        model: 'Mirage',
        icon: AiVisionRecognitionIcon,
        hue: ART_HUES.teal,
        megabytes: 23,
        detail: 'Finds objects in the Image viewer and Photo editor.',
        need: OBJECT_NEED.id,
        load: objectFinder,
    },
    {
        id: 'moonshine-base-ONNX',
        name: 'Voice typing model',
        model: 'Moonshine base',
        icon: Mic01Icon,
        hue: ART_HUES.red,
        megabytes: 63,
        detail: 'English. The microphone in the AI chat and search.',
        need: VOICE_NEED.id,
        load: loadVoiceModel as ModelLoader,
    },
    {
        id: 'whisper-tiny',
        name: 'Speech model',
        model: 'Whisper tiny',
        icon: AudioWave01Icon,
        hue: ART_HUES.amber,
        megabytes: 41,
        detail: 'Many languages. Speech to text.',
        need: SPEECH_NEED.id,
        load: ((progress) => loadVoiceModel(progress, SPEECH_NEED.id)) as ModelLoader,
    },
    {
        id: 'm2m100_418M',
        name: 'Translation model',
        model: 'M2M100 418M',
        icon: TranslateIcon,
        hue: ART_HUES.blue,
        megabytes: 632,
        detail: 'The Translator’s Downloaded model engine.',
        languages: TRANSLATION_NEED.languages,
        need: TRANSLATION_NEED.id,
        load: loadTranslationModel as ModelLoader,
    },
];
