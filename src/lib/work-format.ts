const BYTE_UNITS = new Set(['KB', 'MB', 'GB']);

export function formatCount(value: number, unit: string) {
    if (unit === 'time') {
        const seconds = Math.floor(value);
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }
    if (BYTE_UNITS.has(unit)) return value < 10 ? value.toFixed(1) : Math.round(value).toString();
    if (value >= 100_000)
        return new Intl.NumberFormat('en', {
            notation: 'compact',
            maximumSignificantDigits: 3,
        }).format(value);
    return Math.floor(value).toLocaleString('en');
}

export function formatAmount(done: number, total: number, unit: string) {
    const suffix = unit === 'time' ? '' : ` ${unit}`;
    return `${formatCount(done, unit)} of ${formatCount(total, unit)}${suffix}`;
}

export function formatSpeed(speed: number, unit: string) {
    if (speed <= 0) return 'Paused';
    if (unit === 'time') return `${speed.toFixed(1)}× speed`;
    if (BYTE_UNITS.has(unit)) return `${speed.toFixed(speed < 10 ? 1 : 0)} ${unit}/s`;
    return `${speed < 10 ? speed.toFixed(1) : formatCount(speed, unit)} ${unit}/s`;
}

export function formatDuration(seconds: number) {
    if (seconds < 10) return `${seconds.toFixed(1)} s`;
    if (seconds < 60) return `${Math.round(seconds)} s`;
    const whole = Math.round(seconds);
    return `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

export function formatLeft(seconds: number) {
    if (seconds < 1) return 'Almost done';
    if (seconds < 60) return `About ${Math.ceil(seconds)} s`;
    return `About ${Math.ceil(seconds / 60)} min`;
}

console.assert(formatAmount(1.4, 2, 'MB') === '1.4 of 2.0 MB', 'megabytes keep one decimal');
console.assert(
    formatAmount(900_920, 1_200_000, 'rows') === '901K of 1.2M rows',
    'big counts shorten',
);
console.assert(formatAmount(58, 96, 'time') === '0:58 of 1:36', 'video time reads as minutes');
console.assert(formatSpeed(0.62, 'MB') === '0.6 MB/s', 'download speed');
console.assert(
    formatLeft(3.2) === 'About 4 s' && formatLeft(75) === 'About 2 min',
    'time left rounds up',
);
console.assert(formatSpeed(1.34, 'photos') === '1.3 photos/s', 'slow counts keep a decimal');
