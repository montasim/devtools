import { DownloadableModelCard } from '@/components/app-pages/downloadable-model-card';
import { KNOWN_MODELS } from '@/components/app-pages/known-models';
import type { Settings } from '@/components/app-pages/settings-data';
import { StoredModelCard } from '@/components/app-pages/stored-model-card';
import { PrefsLayout } from '@/components/ui/prefs';
import { useModelDownloads } from '@/stores/model-downloads';
import { useSearchMeaning } from '@/stores/search-meaning';

export function ModelList({ settings }: { settings: Settings }) {
    const { models, loaded, uses } = settings.modelsHere;
    const meaning = useSearchMeaning();
    const downloads = useModelDownloads((state) => state.downloads);
    const download = useModelDownloads((state) => state.download);
    const meaningProgress =
        meaning.status === 'loading' || meaning.status === 'error' ? meaning.download : null;
    const others = models.filter((model) => !KNOWN_MODELS.some((item) => item.id === model.id));
    return (
        <PrefsLayout kind="cards">
            {KNOWN_MODELS.map((item) => {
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
                            languages={item.languages}
                        />
                    );
                return (
                    <DownloadableModelCard
                        key={item.id}
                        id={item.id}
                        icon={item.icon}
                        hue={item.hue}
                        name={item.name}
                        model={item.model}
                        size={`About ${item.megabytes} MB`}
                        detail={item.detail}
                        languages={item.languages}
                        checking={!loaded}
                        progress={item.load ? (downloads[item.id] ?? null) : meaningProgress}
                        onDownload={() => void download(item)}
                    />
                );
            })}
            {others.map((model) => (
                <StoredModelCard key={model.id} model={model} lastUsed={uses[model.id]} />
            ))}
        </PrefsLayout>
    );
}
