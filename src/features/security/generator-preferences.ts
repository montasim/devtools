import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { PassphraseConfig } from '@legacy/passphrase/utils/passphrase-operations';
import type { PasswordConfig } from '@legacy/password/utils/password-operations';

import { deviceStorage, syncAcrossTabs } from '@/lib/storage';

interface Preferences {
    password?: PasswordConfig;
    passwordPhrase?: PassphraseConfig;
    passphrase?: PassphraseConfig;
}

export const useGeneratorPreferences = create<
    Preferences & {
        setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
    }
>()(
    persist((set) => ({ setPreference: (key, value) => set({ [key]: value }) }), {
        name: 'security-generator-preferences',
        storage: deviceStorage<Preferences>(),
        partialize: ({ password, passwordPhrase, passphrase }) => ({
            password,
            passwordPhrase,
            passphrase,
        }),
    }),
);
syncAcrossTabs('security-generator-preferences', () => useGeneratorPreferences.persist.rehydrate());
