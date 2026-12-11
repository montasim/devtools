# Speech to text for spoken requests

Which on-device model turns a spoken request (AI Workspace, search) into text. English only.
Measured with `pnpm bench:voice` (src/dev/voice-bench) on 2026-12-10, in the browser, on the CPU
(WebAssembly), the way the app runs models.

## Test set

- 30 short requests like the ones typed in the AI Workspace and search ("Rotate this image 90
  degrees and convert it to JPG", "Decode this base64 string", …), in `sentences.json`.
- Spoken by the two Windows voices (David, Zira) at three speeds (`make-clips.ps1`), 16 kHz mono.
- Each clip runs twice: clean, and with low rumble noise 10 dB under the speech.
- Word error rate (WER) after lower-casing, dropping punctuation and treating spellings of the
  same thing alike (ninety = 90, J.P.E.G. = jpg, 80% = 80 percent).
- Accuracy ran with all candidates side by side; speed was timed afterwards, one model at a
  time, on the first 10 clean clips.

Synthetic voices are clearer than a person at a laptop microphone, so real error rates are
higher for every model. The ranking is what this measures.

## Results

| Candidate                                                | Download  | WER clean | WER noisy | Exact clean | Exact noisy | ms per audio second |
| -------------------------------------------------------- | --------- | --------- | --------- | ----------- | ----------- | ------------------- |
| Whisper tiny, all 8-bit, language guessed (what shipped) | 41 MB     | 4.8%      | 10.2%     | 23/30       | 18/30       | 627                 |
| Whisper tiny, full-precision encoder, English            | 64 MB     | 4.2%      | 7.2%      | 26/30       | 22/30       | 747                 |
| Whisper base.en, all 8-bit                               | 77 MB     | 0.0%      | 4.2%      | 30/30       | 24/30       | 1379                |
| Whisper base.en, full-precision encoder                  | 136 MB    | 0.0%      | 3.6%      | 30/30       | 25/30       | 1608                |
| Moonshine tiny, full-precision encoder                   | 51 MB     | 4.2%      | 6.0%      | 25/30       | 23/30       | 81                  |
| **Moonshine base, all 8-bit**                            | **63 MB** | **1.2%**  | **3.6%**  | **29/30**   | **25/30**   | **132**             |
| Moonshine base, full-precision encoder                   | 123 MB    | 1.2%      | 4.2%      | 29/30       | 25/30       | 145                 |

## Choice: Moonshine base, 8-bit

- As accurate as Whisper base.en with noise (3.6%), one clean miss ("base64").
- About 10× faster: a 3-second request takes about 0.4 s, against about 4 s for Whisper base.
- Smaller than the Whisper base options; the full-precision encoder bought nothing.
- Whisper tiny, what shipped, misheard a third of the noisy requests ("Blur the faces" →
  "Learn the faces", "Flip the image" → "Let the image", "Word" → "work").

The media tools' transcription keeps Whisper tiny: it needs other languages and timestamps.
