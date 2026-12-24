export const BULLET = /^[•◦▪▫‣●○■□\uf0b7\uf0a7–-]\s+/;
export const NUMBERED = /^\d{1,3}[.)]\s/;

export function bodySize(lines: { size: number; text: string }[]) {
    const weights = new Map<number, number>();
    for (const line of lines) {
        const size = Math.round(line.size);
        if (size) weights.set(size, (weights.get(size) ?? 0) + line.text.length);
    }
    return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] || 10;
}
