import { meaningRemoved } from '@/lib/model-storage';
import { useSearchMeaning } from '@/stores/search-meaning';
import { readSetting } from '@/stores/settings';

const SETTLED_MS = 3000;

type Device = { webdriver?: boolean; onLine?: boolean; connection?: { saveData?: boolean } };

export const mayFetch = (device: Device, wanted: boolean, removed: boolean) =>
    wanted &&
    !removed &&
    !device.webdriver &&
    device.onLine !== false &&
    !device.connection?.saveData;

console.assert(
    mayFetch({ onLine: true }, true, false) &&
        !mayFetch({ onLine: true }, true, true) &&
        !mayFetch({ connection: { saveData: true } }, true, false) &&
        !mayFetch({ webdriver: true }, true, false) &&
        !mayFetch({}, false, false),
    'the model is fetched unless it was removed, turned off or data is being saved',
);

export function fetchModelOnFirstVisit() {
    setTimeout(() => {
        const wanted = readSetting(
            'AI models: Download search by meaning on the first visit',
            true,
        );
        if (mayFetch(navigator, wanted, meaningRemoved())) useSearchMeaning.getState().fetch();
    }, SETTLED_MS);
}
