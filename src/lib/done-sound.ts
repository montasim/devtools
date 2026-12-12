import { readSetting } from '@/features/settings/app-settings';

const LONG_MS = 3000;

/**
 * Settings → General → Sound when long work finishes: two short soft tones, only when the work
 * took a while and the tab is in the background.
 */
export function notifyDone(started: number) {
    if (Date.now() - started < LONG_MS || !document.hidden || !readSetting('done-sound')) return;
    try {
        const ctx = new AudioContext();
        [660, 880].forEach((hz, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const at = ctx.currentTime + i * 0.16;
            osc.frequency.value = hz;
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
            osc.connect(gain).connect(ctx.destination);
            osc.start(at);
            osc.stop(at + 0.16);
        });
        setTimeout(() => void ctx.close(), 600);
    } catch {
        /* no audio here: nothing to play */
    }
}
