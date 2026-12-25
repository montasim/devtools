import { useSyncExternalStore } from 'react';

import { firstSizes } from '@/lib/first-paint';
import { currentLanguage, t } from '@/lib/language';
import { touchText } from '@/lib/touch-text';

const PHONE = '(width < 640px), ((pointer: coarse) and (height < 500px))';

const subscribe = (notify: () => void) => {
    const media = window.matchMedia(PHONE);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
};

export const usePhone = () =>
    useSyncExternalStore(
        subscribe,
        () => window.matchMedia(PHONE).matches,
        () => firstSizes().startsWith('phone'),
    );

export const useTouchText = () => (usePhone() && currentLanguage() === 'en' ? touchText : t);
