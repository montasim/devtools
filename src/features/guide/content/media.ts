import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import {
    MEDIA_TASKS,
    VIDEO_AUDIO,
    isMediaGenerator,
    isRecorder,
    isVideoWorkflow,
    mediaDescription,
    mediaFields,
    mediaSlug,
} from '@/features/media/media-workflows';
import type { Guide } from '../guides';

const help: Record<string, string> = {
    language:
        'Choose the spoken language, or Auto-detect to let the model recognize it from the first seconds.',
    start: 'Set the first position in seconds.',
    end: 'Enter the final position in seconds. Zero uses the remaining media, or up to five seconds for a GIF.',
    mode: 'Choose how to process the input. The available modes are listed in the menu.',
    interval: 'Set the time between extracted frames.',
    color: 'Choose a color for the waveform peaks.',
    background: 'Choose the background color of the waveform.',
    width: 'Set the width in pixels. In video editors, zero infers the width.',
    height: 'Set the height in pixels. In video editors, zero infers the height.',
    imageFormat: 'Choose PNG for lossless frames or JPEG for smaller downloads.',
    frames: 'Choose how many evenly spaced frames appear in the grid.',
    columns: 'Set how many thumbnails fit in each row.',
    timestamps: 'Overlay the time of each frame.',
    fps: 'Higher frame rates make the GIF smoother and larger.',
    loop: 'Repeat the exported GIF indefinitely.',
    fft: 'Larger windows make frequency estimates finer and time changes less precise.',
    scale: 'Choose a linear scale or a logarithmic scale with more space for low frequencies.',
    maxFrequency: 'Set the top of the frequency plot. It cannot exceed half the sample rate.',
    fadeIn: 'Set how long it takes for the output to reach full level.',
    fadeOut: 'Set how long it takes for the output to fade to silence.',
    gain: 'Positive gain raises the level and negative gain lowers it. Peaks above full scale are clipped in PCM.',
    curve: 'Choose the interpolation curve for the fade or sweep.',
    ratio: 'Choose the shape of the area to keep.',
    x: 'Move the crop toward the left or right edge.',
    y: 'Move the crop toward the top or bottom edge.',
    bitrate: 'Lower the bitrate for smaller files and potentially lower quality.',
    lock: 'Fit within the chosen dimensions while preserving the original proportions.',
    format: 'Choose the output container. Available codecs depend on your browser.',
    mic: 'Include your microphone in the capture.',
    systemAudio:
        'Request the audio from the shared screen or tab, where the browser and OS provide it.',
    speed: 'One is the original speed. Values below one slow the source down.',
    semitones:
        'Positive values raise pitch and negative values lower it while the duration stays the same.',
    target: 'Set the maximum sample level after normalization.',
    threshold: 'Set the level below which audio is treated as quiet.',
    minimum: 'Set the shortest quiet period to consider for removal.',
    padding: 'Keep a little quiet audio immediately before and after the cuts.',
    sampleRate: 'Set how many samples are stored per second in the WAV.',
    depth: 'Choose 16-bit PCM, 24-bit PCM or 32-bit float WAV.',
    gap: 'Insert silence between files. A positive gap takes precedence over crossfade.',
    crossfade: 'Overlap adjacent tracks with a short transition.',
    duration: 'Set the length of the WAV.',
    volume: 'Scale the amplitude of the generated samples.',
    wave: 'Choose sine, square, sawtooth or triangle.',
    frequency: 'Set the oscillator frequency in hertz.',
    noise: 'Choose white, pink or brown noise for different frequency emphasis.',
    seed: 'Use the same seed and settings to regenerate the same noise.',
    low: 'Set the frequency at the start of the sweep.',
    high: 'Set the frequency at the end of the sweep.',
    beat: 'Set the frequency difference between the left and right channels.',
    digits: 'Enter up to 20 keys using 0–9, A–D, * or #.',
    toneMs: 'Set the length of each keypad tone.',
    gapMs: 'Set the pause between consecutive keypad tones.',
    bpm: 'Set how many beats play each minute.',
    beats: 'Set the number of beats in one bar.',
    bars: 'Set the number of bars in the WAV.',
    accent: 'Use a higher click on the first beat of each bar.',
    rotation: 'Turn the image in 90-degree steps.',
    mirrorX: 'Reverse the image from left to right.',
    mirrorY: 'Reverse the image from top to bottom.',
};

export const tools: Partial<Record<ToolId, Guide>> = {
    media: {
        intro: 'Inspect, edit and capture audio or video, or generate a sound from scratch.',
        steps: [
            {
                title: 'Choose a task',
                body: 'Open an audio, video, recording or generation task from the tool navigation.',
            },
            { title: 'Review the result', body: 'Preview the result before downloading it.' },
        ],
        settings: [],
        tips: ['Media files are handled on your device.'],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    MEDIA_TASKS.map((task) => {
        const slug = mediaSlug(task);
        const generator = isMediaGenerator(slug);
        const recorder = isRecorder(slug);
        const video = isVideoWorkflow(slug) || slug === 'extract-audio';
        const fields = mediaFields(slug);
        const needsTour = recorder || fields.length > 2;
        const steps: Guide['steps'] = [];
        if (!generator)
            steps.push(
                recorder
                    ? {
                          title: 'Allow access to the device',
                          body: 'Select Start recording and choose what to share in the browser prompt. Pause or stop using the capture controls.',
                          target: 'media-source',
                      }
                    : {
                          title: 'Open the source',
                          body:
                              slug === 'audio-join'
                                  ? 'Drop or import at least two audio files. Use the arrows in the source file list to set playback order.'
                                  : video
                                    ? 'Drop a local video into the workspace or choose it with Import.'
                                    : VIDEO_AUDIO.includes(slug)
                                      ? 'Drop a local audio or video file into the workspace or choose it with Import.'
                                      : 'Drop a local audio file into the workspace or choose it with Import.',
                          target: needsTour ? 'media-source' : undefined,
                      },
            );
        const trims = ['start', 'end'].every((key) => fields.some((f) => f.key === key));
        if (trims)
            steps.push({
                title: 'Pick the range',
                body:
                    'Drag the yellow edges on the timeline, or type seconds into the strip. Select anywhere else on the timeline to move the playhead; with the editor focused, I sets the start there, O sets the end, Space plays the selection and the arrow keys step' +
                    (video ? ' a frame at a time.' : ' a tenth of a second.') +
                    ' The Trim panel on the right and the status bar show the length.' +
                    (video
                        ? ' The timeline shows frames from the video with its sound drawn under them; ◀ ▶ around Play step a frame.'
                        : ' The timeline draws the sound; Waveform · Spectrogram in the strip switches between its loudness and its pitches. Loop in the bar replays the selection, Export on the right estimates the WAV file, and the status bar shows the channels, sample rate and loudest peak.') +
                    '',
                target: needsTour ? 'media-result' : undefined,
            });
        if (fields.length)
            steps.push({
                title: recorder ? 'Set up capture' : 'Set the options',
                body: recorder
                    ? 'Choose the format and which audio sources to request before starting.'
                    : generator
                      ? 'Adjust the sound settings in the strip at the top, then select Generate.'
                      : 'Import your media, review its preview and settings, then select the highlighted action at the right of the strip at the top.',
                target: needsTour
                    ? recorder || generator
                        ? 'media-settings'
                        : 'media-result'
                    : undefined,
            });
        steps.push({
            title: 'Preview and download',
            body: generator
                ? (slug === 'metronome'
                      ? 'Play the repeating click track. '
                      : 'Listen to the result. ') +
                  'Download the WAV or JSON preset. Save and Share use the preset.'
                : recorder
                  ? 'Stop the recording to play it back and download the capture. Every take is listed under Takes on the right, with its own Save, until you close the tab.'
                  : 'Review the result and choose a download format.',
            target: needsTour ? 'media-result' : undefined,
        });
        const guide: Guide = {
            intro: mediaDescription(slug),
            steps,
            settings: fields.map(({ key, label }) => ({ name: label, about: help[key] })),
            tips: generator
                ? ['Load a saved preset to generate the same sound again.']
                : [
                      'Input and output formats depend on your browser’s codecs.',
                      ...(!recorder && (!isVideoWorkflow(slug) || slug === 'extract-audio')
                          ? ['Video inputs need an audio track for this tool.']
                          : []),
                      ...(recorder
                          ? [
                                'The browser requires permission for recording.',
                                'Nothing is uploaded; takes live in this tab.',
                            ]
                          : [
                                'The Source panel on the right shows the file’s name, length, size and, for video, its pixels; the status bar adds the frame rate when the file records one.',
                                ...(isVideoWorkflow(slug) && fields.some((f) => f.key === 'start')
                                    ? [
                                          'Export on the right says what Process writes: its format, size, 30 fps, and an estimate of the file size for the selection.',
                                      ]
                                    : []),
                            ]),
                      ...(slug === 'transcribe'
                          ? [
                                'Transcribe downloads the speech model once and keeps it on this device; Settings → AI models removes it.',
                                'Recordings up to 15 minutes. Download the transcript as .txt or the timed subtitles as .srt.',
                            ]
                          : []),
                  ],
        };
        return [task, guide];
    }),
);
