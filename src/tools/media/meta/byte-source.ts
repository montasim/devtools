export interface ByteSource {
    readonly size: number;
    read(offset: number, length: number): Promise<Uint8Array>;
}

export interface Patch {
    offset: number;
    bytes: Uint8Array;
}

export const bytesSource = (bytes: Uint8Array): ByteSource => ({
    size: bytes.length,
    read: async (offset, length) => bytes.slice(offset, Math.min(offset + length, bytes.length)),
});

export const blobSource = (blob: Blob): ByteSource => ({
    size: blob.size,
    read: async (offset, length) =>
        new Uint8Array(
            await blob.slice(offset, Math.min(offset + length, blob.size)).arrayBuffer(),
        ),
});

export function sortPatches(patches: Patch[], size: number): Patch[] {
    const sorted = [...patches].sort((a, b) => a.offset - b.offset);
    let end = 0;
    for (const patch of sorted) {
        if (patch.offset < end) throw new Error(`Two changes overlap at byte ${patch.offset}.`);
        end = patch.offset + patch.bytes.length;
        if (end > size)
            throw new Error(`A change at byte ${patch.offset} goes past the end of the file.`);
    }
    return sorted;
}

export function applyPatches(bytes: Uint8Array, patches: Patch[]): Uint8Array {
    const out = bytes.slice();
    for (const patch of sortPatches(patches, bytes.length)) out.set(patch.bytes, patch.offset);
    return out;
}

export function patchedBlob(blob: Blob, patches: Patch[], type = blob.type): Blob {
    const parts: BlobPart[] = [];
    let position = 0;
    for (const patch of sortPatches(patches, blob.size)) {
        if (patch.offset > position) parts.push(blob.slice(position, patch.offset));
        parts.push(patch.bytes as BlobPart);
        position = patch.offset + patch.bytes.length;
    }
    if (position < blob.size) parts.push(blob.slice(position));
    return new Blob(parts, { type });
}
