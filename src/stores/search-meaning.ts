import { create } from 'zustand';

import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { plainReason } from '@/lib/plain-reason';
import { startMeaningSearch } from '@/lib/meaning-search';
import { allowModels, forgetModels, missingModels } from '@/lib/model-consent';
import { markModelUsed, modelsChanged } from '@/lib/model-storage';
import { MEANING_NEED } from '@/lib/sentence-model';
import { askBeforeDownload } from '@/stores/settings';

type Status = 'unknown' | 'off' | 'loading' | 'ready' | 'error';

type SearchMeaningState = {
    status: Status;
    asking: boolean;
    download: ModelDownload;
    check: () => void;
    ask: () => void;
    hide: () => void;
    start: () => void;
};

const READY_STAGE = 'Getting search by meaning ready';

export const useSearchMeaning = create<SearchMeaningState>()((set, get) => ({
    status: 'unknown',
    asking: false,
    download: { done: 0, total: 0 },
    check: () => {
        if (get().status !== 'unknown') return;
        set({ status: 'off' });
        void missingModels([MEANING_NEED]).then((missing) => {
            if (!missing.length && get().status === 'off') get().start();
        });
    },
    ask: () => {
        set({ asking: true });
        if (!askBeforeDownload()) get().start();
    },
    hide: () => set({ asking: false }),
    start: () => {
        if (get().status === 'loading') return;
        allowModels([MEANING_NEED.id]);
        set({ status: 'loading', download: { done: 0, total: 0 } });
        startMeaningSearch({
            progress: (done, total) =>
                set({
                    download: {
                        done,
                        total,
                        ...(total > 0 && done >= total ? { stage: READY_STAGE } : {}),
                    },
                }),
            ready: () => {
                set({ status: 'ready', asking: false });
                markModelUsed(MEANING_NEED.id);
                modelsChanged();
            },
            failed: (message) => {
                forgetModels([MEANING_NEED.id]);
                set({
                    status: 'error',
                    download: {
                        done: 0,
                        total: 0,
                        failed: `Search by meaning couldn’t be set up (${plainReason(message)}).`,
                    },
                });
            },
        });
    },
}));
