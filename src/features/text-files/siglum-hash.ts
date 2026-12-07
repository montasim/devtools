import { createBLAKE3 } from 'hash-wasm';

// Siglum calls this optional browser module for its eight-byte document fingerprints.
const hasher = await createBLAKE3(64);

export function hash(input: string, options: { length: number }) {
    if (options.length !== 8) throw new Error('Expected an eight-byte BLAKE3 fingerprint.');
    return hasher.init().update(input).digest('hex');
}
