let shared: AudioContext | undefined;

export function audio() {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return undefined;
    shared ??= new AudioContext();
    if (shared.state === 'suspended') void shared.resume();
    return shared;
}

export function beep(frequency: number, ms: number, volume = 0.3, wave: OscillatorType = 'sine') {
    const context = audio();
    if (!context) return;
    const start = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + ms / 1000);
    const osc = context.createOscillator();
    osc.type = wave;
    osc.frequency.value = frequency;
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + ms / 1000);
}

export function chime() {
    [660, 880, 990].forEach((frequency, i) =>
        setTimeout(() => beep(frequency, 260, 0.25), i * 220),
    );
}

export function playSamples(samples: Float32Array, rate = 48_000, right?: Float32Array) {
    const context = audio();
    if (!context) return undefined;
    const buffer = context.createBuffer(right ? 2 : 1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    if (right) buffer.getChannelData(1).set(right.subarray(0, samples.length));
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    return () => source.stop();
}
