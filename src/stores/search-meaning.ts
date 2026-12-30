import { create } from 'zustand';

import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { plainReason } from '@/lib/plain-reason';
import { startMeaningSearch } from '@/lib/meaning-search';
import { allowModels, forgetModels, missingModels } from '@/lib/model-consent';
import { markModelUsed, meaningWanted, modelsChanged } from '@/lib/model-storage';
import { MEANING_NEED } from '@/lib/sentence-model';
import { askBeforeDownload } from '@/stores/settings';

type Status = 'unknown' | 'off' | 'loading' | 'ready' | 'error';

type SearchMeaningState = {
    status: Status;
    asking: boolean;
    download: ModelDownload;
    check: () => void;
    fetch: () => void;
    ask: () => void;
    hide: () => void;
    start: (quiet?: boolean) => void;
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
    fetch: () => {
        void missingModels([MEANING_NEED], []).then((missing) => {
            if (missing.length && ['unknown', 'off'].includes(get().status)) get().start(true);
        });
    },
    ask: () => {
        set({ asking: true });
        if (!askBeforeDownload()) get().start();
    },
    hide: () => set({ asking: false }),
    start: (quiet = false) => {
        if (get().status === 'loading') return;
        meaningWanted();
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
                if (quiet && !get().asking) {
                    set({ status: 'off', download: { done: 0, total: 0 } });
                    return;
                }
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
