const encoder = new TextEncoder();

export type CrcPreset = {
    width: number;
    poly: number;
    init: number;
    reflected: boolean;
    xorout: number;
};

export const CRC_PRESETS: Record<string, CrcPreset> = {
    'CRC-8/SMBUS': { width: 8, poly: 0x07, init: 0, reflected: false, xorout: 0 },
    'CRC-16/ARC': { width: 16, poly: 0x8005, init: 0, reflected: true, xorout: 0 },
    'CRC-16/MODBUS': { width: 16, poly: 0x8005, init: 0xffff, reflected: true, xorout: 0 },
    'CRC-16/CCITT-FALSE': { width: 16, poly: 0x1021, init: 0xffff, reflected: false, xorout: 0 },
    'CRC-32/ISO-HDLC': {
        width: 32,
        poly: 0x04c11db7,
        init: 0xffffffff,
        reflected: true,
        xorout: 0xffffffff,
    },
    'CRC-32C': {
        width: 32,
        poly: 0x1edc6f41,
        init: 0xffffffff,
        reflected: true,
        xorout: 0xffffffff,
    },
};

const reflect = (value: number, width: number) => {
    let out = 0;
    for (let bit = 0; bit < width; bit++) if ((value >>> bit) & 1) out |= 1 << (width - 1 - bit);
    return out >>> 0;
};

const maskOf = (width: number) => (width === 32 ? 0xffffffff : (1 << width) - 1);

const tables = new Map<CrcPreset, Uint32Array>();

function tableOf(preset: CrcPreset) {
    const known = tables.get(preset);
    if (known) return known;
    const { width, poly, reflected } = preset;
    const mask = maskOf(width);
    const top = 2 ** (width - 1);
    const reversed = reflect(poly, width);
    const table = new Uint32Array(256);
    for (let index = 0; index < 256; index++) {
        let value = reflected ? index : (index << (width - 8)) >>> 0;
        for (let bit = 0; bit < 8; bit++)
            value = reflected
                ? value & 1
                    ? ((value >>> 1) ^ reversed) >>> 0
                    : value >>> 1
                : (value & top ? ((value << 1) ^ poly) & mask : (value << 1) & mask) >>> 0;
        table[index] = value;
    }
    tables.set(preset, table);
    return table;
}

export type CrcState = { preset: CrcPreset; value: number };

export const crcStart = (preset: CrcPreset): CrcState => ({ preset, value: preset.init >>> 0 });

export function crcUpdate(state: CrcState, bytes: Uint8Array) {
    const { width, reflected } = state.preset;
    const table = tableOf(state.preset);
    const mask = maskOf(width);
    const shift = width - 8;
    let value = state.value;
    if (reflected)
        for (let index = 0; index < bytes.length; index++)
            value = ((table[(value ^ (bytes[index] ?? 0)) & 0xff] ?? 0) ^ (value >>> 8)) >>> 0;
    else
        for (let index = 0; index < bytes.length; index++)
            value =
                (((table[((value >>> shift) ^ (bytes[index] ?? 0)) & 0xff] ?? 0) ^ (value << 8)) &
                    mask) >>>
                0;
    state.value = value;
}

export const crcEnd = (state: CrcState) =>
    ((state.value ^ state.preset.xorout) & maskOf(state.preset.width)) >>> 0;

export function crc(bytes: Uint8Array, preset: CrcPreset) {
    const state = crcStart(preset);
    crcUpdate(state, bytes);
    return crcEnd(state);
}

console.assert(
    Object.entries({
        'CRC-8/SMBUS': 0xf4,
        'CRC-16/ARC': 0xbb3d,
        'CRC-16/MODBUS': 0x4b37,
        'CRC-16/CCITT-FALSE': 0x29b1,
        'CRC-32/ISO-HDLC': 0xcbf43926,
        'CRC-32C': 0xe3069283,
    }).every(([name, check]) => {
        const preset = CRC_PRESETS[name];
        return preset !== undefined && crc(encoder.encode('123456789'), preset) === check;
    }),
    'CRC check values',
);

console.assert(
    Object.values(CRC_PRESETS).every((preset) => {
        const bytes = encoder.encode('The quick brown fox jumps over the lazy dog, 0123456789');
        const state = crcStart(preset);
        for (let at = 0; at < bytes.length; at += 7) crcUpdate(state, bytes.subarray(at, at + 7));
        return crcEnd(state) === crc(bytes, preset);
    }),
    'a CRC fed in parts equals one over the whole',
);
