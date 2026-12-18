import { Mic01Icon, Search01Icon, TranslateIcon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DownloadableModelCard } from '@/components/app-pages/downloadable-model-card';
import type { Settings } from '@/components/app-pages/settings-data';
import { StoredModelCard } from '@/components/app-pages/stored-model-card';
import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { PrefsLayout } from '@/components/ui/prefs';
import { allowModels, forgetModels } from '@/lib/model-consent';
import { modelsChanged } from '@/lib/model-storage';
import { ART_HUES } from '@/lib/tool-art';
import { loadTranslationModel, TRANSLATION_NEED } from '@/lib/translate';
import { loadVoiceModel, VOICE_NEED } from '@/lib/voice-model';
import { useSearchMeaning } from '@/stores/search-meaning';

type Loader = (progress: (done: number, total: number) => void) => Promise<unknown>;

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
                failed: `The download didn’t finish${cause instanceof Error && cause.message ? ` (${cause.message})` : ''}.`,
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
                if (here)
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
