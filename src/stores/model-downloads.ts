import { create } from 'zustand';

import { KNOWN_MODELS, type KnownModel } from '@/components/app-pages/known-models';
import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { allowModels, forgetModels } from '@/lib/model-consent';
import { modelsChanged } from '@/lib/model-storage';
import { plainReason } from '@/lib/plain-reason';
import { useSearchMeaning } from '@/stores/search-meaning';

type ModelDownloadsState = {
    downloads: Record<string, ModelDownload>;
    queue: { at: number; of: number } | null;
    download: (model: KnownModel) => Promise<void>;
    downloadAll: (ids: string[]) => Promise<void>;
};

const loadMeaning = () =>
    new Promise<void>((resolve) => {
        const stop = useSearchMeaning.subscribe(({ status }) => {
            if (status !== 'ready' && status !== 'error') return;
            stop();
            resolve();
        });
        useSearchMeaning.getState().start();
    });

export const useModelDownloads = create<ModelDownloadsState>()((set, get) => {
    const show = (id: string, download?: ModelDownload) =>
        set(({ downloads }) => ({
            downloads: Object.fromEntries([
                ...Object.entries(downloads).filter(([key]) => key !== id),
                ...(download ? [[id, download] as const] : []),
            ]),
        }));
    return {
        downloads: {},
        queue: null,
        download: async ({ id, need, load }) => {
            if (!need || !load) return loadMeaning();
            const running = get().downloads[id];
            if (running && !running.failed) return;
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
        },
        downloadAll: async (ids) => {
            if (get().queue) return;
            const wanted = KNOWN_MODELS.filter(({ id }) => ids.includes(id));
            for (const [index, model] of wanted.entries()) {
                set({ queue: { at: index + 1, of: wanted.length } });
                await get().download(model);
            }
            set({ queue: null });
        },
    };
});
