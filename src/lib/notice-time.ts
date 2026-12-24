import { readSetting } from '@/stores/settings';

export function noticeTime(failed = false) {
    if (!failed) return 2600;
    return readSetting('General: Keep notices longer', false) ? 10000 : 6000;
}
