import {
    ArrowExpandIcon,
    AudioWave01Icon,
    BlurIcon,
    FaceIdIcon,
    ImageRemoveIcon,
    Mic01Icon,
    Search01Icon,
    TextIcon,
    TranslateIcon,
} from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DownloadableModelCard } from '@/components/app-pages/downloadable-model-card';
import type { Settings } from '@/components/app-pages/settings-data';
import { StoredModelCard } from '@/components/app-pages/stored-model-card';
import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { PrefsLayout } from '@/components/ui/prefs';
import { plainReason } from '@/lib/plain-reason';
import { allowModels, forgetModels } from '@/lib/model-consent';
import { modelsChanged } from '@/lib/model-storage';
import { ART_HUES } from '@/lib/tool-art';
import { loadTranslationModel, TRANSLATION_NEED } from '@/lib/translate';
import { loadVoiceModel, VOICE_NEED } from '@/lib/voice-model';
import {
    CUTOUT_NEED,
    DEPTH_NEED,
    FACE_NEED,
    READER_NEED,
    UPSCALE_NEED,
} from '@/tools/images/model-needs';
import { SPEECH_NEED } from '@/tools/media/speech';
import { useSearchMeaning } from '@/stores/search-meaning';

type Loader = (progress: (done: number, total: number) => void) => Promise<unknown>;

const imageModel =
    (id: string): Loader =>
    async (progress) =>
        (await import('@/tools/images/models')).loadImageModel(id, progress);

const faceFinder: Loader = async (progress) =>
    (await import('@/tools/images/page-engines')).loadFaceFinder(progress);

const textReader: Loader = async (progress) => {
    const { openReader } = await import('@/tools/images/text-reader');
    const { signal } = new AbortController();
    const reader = await openReader(['English'], { signal }, (share) =>
        progress(Math.round(share * 100), 100),
    );
    reader.close();
};

const KNOWN = [
    {
        id: 'all-MiniLM-L6-v2',
        name: 'Meaning model',
        model: 'all-MiniLM-L6-v2',
        icon: Search01Icon,
        hue: ART_HUES.green,
        size: 'About 23 MB',
        detail: 'Search by meaning, Group lines by meaning, Find similar lines and Key phrase extractor.',
    },
    {
        id: 'face-finder',
        name: 'Face finder',
        model: 'BlazeFace',
        icon: FaceIdIcon,
        hue: ART_HUES.pink,
        size: 'About 15 MB',
        detail: 'Marks faces in Blur & redact and Redact PDF.',
        need: FACE_NEED.id,
        load: faceFinder,
    },
    {
        id: 'text-reader',
        name: 'Text reader',
        model: 'Tesseract',
        icon: TextIcon,
        hue: ART_HUES.sky,
        size: 'About 7 MB',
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
        size: 'About 7 MB',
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
        size: 'About 27 MB',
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
        size: 'About 8 MB',
        detail: 'Upscale image 2×.',
        need: UPSCALE_NEED.id,
        load: imageModel(UPSCALE_NEED.id),
    },
    {
        id: 'moonshine-base-ONNX',
        name: 'Voice typing model',
        model: 'Moonshine base',
        icon: Mic01Icon,
        hue: ART_HUES.red,
        size: 'About 63 MB',
        detail: 'English. The microphone in the AI chat and search.',
        need: VOICE_NEED.id,
        load: loadVoiceModel as Loader,
    },
    {
        id: 'whisper-tiny',
        name: 'Speech model',
        model: 'Whisper tiny',
        icon: AudioWave01Icon,
        hue: ART_HUES.amber,
        size: 'About 41 MB',
        detail: 'Many languages. Speech to text.',
        need: SPEECH_NEED.id,
        load: ((progress) => loadVoiceModel(progress, SPEECH_NEED.id)) as Loader,
    },
    {
        id: 'm2m100_418M',
        name: 'Translation model',
        model: 'M2M100 418M',
        icon: TranslateIcon,
        hue: ART_HUES.blue,
        size: 'About 632 MB',
        detail: 'The Translator’s Downloaded model engine.',
        languages: TRANSLATION_NEED.languages,
        need: TRANSLATION_NEED.id,
        load: loadTranslationModel as Loader,
    },
];

export function ModelList({ settings }: { settings: Settings }) {
    const { models, loaded, uses } = settings.modelsHere;
    const meaning = useSearchMeaning();
    const [downloads, setDownloads] = useState<Record<string, ModelDownload>>({});
    const show = (id: string, download?: ModelDownload) =>
        setDownloads((all) =>
            Object.fromEntries([
                ...Object.entries(all).filter(([key]) => key !== id),
                ...(download ? [[id, download] as const] : []),
            ]),
        );
    const download = async (id: string, need: string, load: Loader) => {
        allowModels([need]);
        show(id, { done: 0, total: 0 });
        try {
            await load((done, total) =>
                show(id, {
                    done,
                    total,
                    ...(total > 0 && done >= total ? { stage: 'Getting it ready' } : {}),
                }),
            );
            show(id);
            modelsChanged();
        } catch (cause) {
            forgetModels([need]);
            show(id, {
                done: 0,
                total: 0,
                failed: `The download didn’t finish${cause instanceof Error && cause.message ? ` (${plainReason(cause.message)})` : ''}.`,
            });
        }
    };
    const meaningProgress =
        meaning.status === 'loading' || meaning.status === 'error' ? meaning.download : null;
    const others = models.filter((model) => !KNOWN.some((item) => item.id === model.id));
    return (
        <PrefsLayout kind="cards">
            {KNOWN.map(({ need, load, ...item }) => {
                const here = models.find((model) => model.id === item.id);
                if (here && !downloads[item.id])
                    return (
                        <StoredModelCard
                            key={item.id}
                            model={here}
                            lastUsed={uses[here.id]}
                            icon={item.icon}
                            hue={item.hue}
                            label={item.model}
                            languages={'languages' in item ? item.languages : undefined}
                        />
                    );
                return (
                    <DownloadableModelCard
                        key={item.id}
                        {...item}
                        checking={!loaded}
                        progress={load ? (downloads[item.id] ?? null) : meaningProgress}
                        onDownload={
                            load && need ? () => void download(item.id, need, load) : meaning.start
                        }
                    />
                );
            })}
            {others.map((model) => (
                <StoredModelCard key={model.id} model={model} lastUsed={uses[model.id]} />
            ))}
        </PrefsLayout>
    );
}
