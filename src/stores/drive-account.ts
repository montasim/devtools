import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.google-drive';

type DriveAccount = { name: string; email: string; folderUrl: string };

type DriveAccountState = { account: DriveAccount | null };

export const useDriveAccount = create<DriveAccountState>()(
    persist((): DriveAccountState => ({ account: null }), {
        name: NAME,
        storage: deviceStorage<DriveAccountState>(),
    }),
);

followOtherTabs(NAME, useDriveAccount.persist.rehydrate);
