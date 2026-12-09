/** Whisper hears at most 30 s at a time. */
export const PIECE_SECONDS = 28;
/** How far before a piece's end to look for a pause to cut at. */
const SEARCH_SECONDS = 4;
/** Loudness is compared over 50 ms windows. */
const WINDOW_SECONDS = 0.05;

/**
 * Splits mono audio into pieces of at most PIECE_SECONDS, each cut at the quietest moment in the
 * last SEARCH_SECONDS so a word is rarely split. Returns [start, end) sample indexes.
 */
export function speechPieces(mono: Float32Array, rate: number): [number, number][] {
    const max = Math.round(PIECE_SECONDS * rate);
    const search = Math.round(SEARCH_SECONDS * rate);
    const win = Math.max(1, Math.round(WINDOW_SECONDS * rate));
    const pieces: [number, number][] = [];
    let start = 0;
    while (start < mono.length) {
        let end = Math.min(start + max, mono.length);
        if (end < mono.length) {
            let quietest = Infinity;
            for (let w = end - win; w >= end - search; w -= win) {
                let energy = 0;
                for (let i = w; i < w + win; i++) energy += mono[i] * mono[i];
                if (energy < quietest) {
                    quietest = energy;
                    end = w + Math.floor(win / 2);
                }
            }
        }
        pieces.push([start, end]);
        start = end;
    }
    return pieces;
}
