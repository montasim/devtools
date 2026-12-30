import { create } from 'zustand';

import { fileKinds, outgoingRequest, wantsOnline } from '@/lib/online-request';
import { onlineReady, understand } from '@/server/understand.functions';
import { readsEnglish } from '@/lib/lead-tools';
import { useSearchMeaning } from '@/stores/search-meaning';
import { readSetting, useSetting } from '@/stores/settings';

export const ONLINE_KEY = 'AI workspace: Understand requests with online AI';

type OnlineState = { ready: boolean | undefined; check: () => Promise<boolean> };

let checking: Promise<boolean> | undefined;

export const useOnlineAi = create<OnlineState>()((set) => ({
    ready: undefined,
    check: () => {
        checking ??= onlineReady()
            .catch(() => false)
            .then((ready) => {
                set({ ready });
                return ready;
            });
        return checking;
    },
}));

export const useOnlineOn = () => {
    const allowed = useSetting(ONLINE_KEY, true);
    const ready = useOnlineAi((state) => state.ready);
    return allowed && ready === true;
};

export const modelReads = (status: string, text: string) =>
    (status === 'ready' || status === 'loading') && readsEnglish(text);

const answers = new Map<string, Promise<string[] | undefined>>();
const MOST_ANSWERS = 200;

export async function askOnline(text: string, names: string[] = []) {
    if (!readSetting(ONLINE_KEY, true) || !wantsOnline(text)) return undefined;
    if (modelReads(useSearchMeaning.getState().status, text)) return undefined;
    if (!(await useOnlineAi.getState().check())) return undefined;
    const request = outgoingRequest(text);
    const kinds = fileKinds(names);
    const key = `${request.toLowerCase()}\n${kinds.join()}`;
    const known = answers.get(key);
    if (known) return known;
    const asked = understand({ data: { request, kinds } })
        .then((answer) => ('tools' in answer ? answer.tools : undefined))
        .catch(() => undefined)
        .then((tools) => {
            if (!tools) answers.delete(key);
            return tools;
        });
    if (answers.size >= MOST_ANSWERS) answers.delete(answers.keys().next().value ?? '');
    answers.set(key, asked);
    return asked;
}
