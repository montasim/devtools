# JellyKit Media parity

DevTools covers the 41 entries in the [JellyKit Media catalog](https://jellykit.site/media/). Four entries reuse three existing Image tasks. The other 37 are available in Media tools. The existing Video metadata cleaner supplied the metadata parser for the new Video Metadata task, which also reports playback properties.

| JellyKit entry               | DevTools route                  | Coverage |
| ---------------------------- | ------------------------------- | -------- |
| Audio Inspector              | `/tools/media/audio-inspector`  | Added    |
| Waveform Viewer              | `/tools/media/waveform`         | Added    |
| Audio Trimmer                | `/tools/media/audio-trim`       | Added    |
| Video Metadata               | `/tools/media/video-metadata`   | Extended |
| Video Frame Extractor        | `/tools/media/video-frames`     | Added    |
| Video Thumbnails             | `/tools/media/video-thumbnails` | Added    |
| Video to GIF                 | `/tools/media/video-to-gif`     | Added    |
| GIF Frame Extractor          | `/tools/image/gif-frames`       | Existing |
| Audio Spectrogram            | `/tools/media/spectrogram`      | Added    |
| Extract Audio from Video     | `/tools/media/extract-audio`    | Added    |
| Change Audio Volume          | `/tools/media/audio-volume`     | Added    |
| Audio Fade In / Out          | `/tools/media/audio-fade`       | Added    |
| Trim Video                   | `/tools/media/video-trim`       | Added    |
| Crop Video                   | `/tools/media/video-crop`       | Added    |
| Compress Video               | `/tools/media/video-compress`   | Added    |
| Resize Video                 | `/tools/media/video-resize`     | Added    |
| Remove Audio from Video      | `/tools/media/video-mute`       | Added    |
| Images to GIF                | `/tools/image/gif-maker`        | Existing |
| Screen Recorder              | `/tools/media/screen-recorder`  | Added    |
| Webcam Recorder              | `/tools/media/webcam-recorder`  | Added    |
| Voice Recorder               | `/tools/media/voice-recorder`   | Added    |
| Webcam Photo                 | `/tools/image/webcam`           | Existing |
| Change Audio Speed           | `/tools/media/audio-speed`      | Added    |
| Change Tempo (Keep Pitch)    | `/tools/media/tempo`            | Added    |
| Pitch Shifter                | `/tools/media/pitch`            | Added    |
| Reverse Audio                | `/tools/media/audio-reverse`    | Added    |
| Normalize Audio              | `/tools/media/normalize`        | Added    |
| Remove Silence               | `/tools/media/remove-silence`   | Added    |
| Stereo ↔ Mono                | `/tools/media/channels`         | Added    |
| Audio to WAV Converter       | `/tools/media/audio-to-wav`     | Added    |
| Audio Joiner                 | `/tools/media/audio-join`       | Added    |
| Tone Generator               | `/tools/media/tone`             | Added    |
| White / Pink / Brown Noise   | `/tools/media/noise`            | Added    |
| Frequency Sweep              | `/tools/media/sweep`            | Added    |
| Binaural Beats               | `/tools/media/binaural`         | Added    |
| DTMF Tone Generator          | `/tools/media/dtmf`             | Added    |
| Metronome                    | `/tools/media/metronome`        | Added    |
| Rotate / Flip Video          | `/tools/media/video-rotate`     | Added    |
| Change Video Speed           | `/tools/media/video-speed`      | Added    |
| Video Converter (WebM / MP4) | `/tools/media/video-convert`    | Added    |
| GIF Maker                    | `/tools/image/gif-maker`        | Existing |

Local audio and video files and device recordings stay in the browser. Input codecs and WebM, MP4 and M4A export availability depend on the browser. Screen audio depends on the browser, operating system and shared source. Video edits are encoded in real time and capped at 15 minutes per export. File inputs are limited to 100 MB for audio and 250 MB for video.

The six audio generators support saving and sharing JSON presets and offer REST endpoints. Their API responses describe the resulting WAV file. Add `?raw=1` to retrieve the WAV.
