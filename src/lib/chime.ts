import { readSetting } from '@/stores/settings';

export function chimeWhenHidden() {
    if (!document.hidden || !readSetting('General: Sound when long work finishes', false)) return;
    try {
        const audio = new AudioContext();
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.frequency.value = 880;
        gain.gain.setValueAtTime(0.15, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.4);
        tone.connect(gain).connect(audio.destination);
        tone.onended = () => void audio.close();
        tone.start();
        tone.stop(audio.currentTime + 0.4);
    } catch {
        return;
    }
}
