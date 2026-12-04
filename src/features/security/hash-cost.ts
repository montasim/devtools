/** Hash cost tester: which bcrypt cost or Argon2id setting takes a sensible time on this device. */

export type CostSetting =
    | { algorithm: 'bcrypt'; cost: number }
    | { algorithm: 'argon2id'; memoryMiB: number; iterations: number };

export type CostMessage =
    | { kind: 'row'; index: number; ms?: number; skipped?: boolean }
    | { kind: 'done' }
    | { kind: 'error'; message: string };

export type CostAlgorithm = CostSetting['algorithm'];

/** bcrypt 8–14; Argon2id from OWASP's 19 MiB up to 256 MiB (the cap), 1–3 passes. Lightest first. */
export function settingsFor(algorithm: CostAlgorithm): CostSetting[] {
    if (algorithm === 'bcrypt')
        return [8, 9, 10, 11, 12, 13, 14].map((cost) => ({ algorithm, cost }));
    return [19, 46, 64, 128, 256]
        .flatMap((memoryMiB) =>
            [1, 2, 3].map((iterations) => ({ algorithm, memoryMiB, iterations }) as const),
        )
        .sort((a, b) => a.memoryMiB * a.iterations - b.memoryMiB * b.iterations);
}

export const settingLabel = (s: CostSetting) =>
    s.algorithm === 'bcrypt'
        ? `Cost ${s.cost}`
        : `${s.memoryMiB} MiB · ${s.iterations} ${s.iterations === 1 ? 'pass' : 'passes'}`;

/** What to put in code: the hash library's options for the setting. */
export const settingCode = (s: CostSetting) =>
    s.algorithm === 'bcrypt' ? `cost ${s.cost}` : `m=${s.memoryMiB * 1024}, t=${s.iterations}, p=1`;

export const TARGET = { min: 250, max: 1000 };

/** The heaviest setting that still takes at most 1 s here (null when even the lightest is slower). */
export function recommend(settings: CostSetting[], times: (number | undefined)[]): number | null {
    let best: number | null = null;
    settings.forEach((_, i) => {
        const ms = times[i];
        if (ms !== undefined && ms <= TARGET.max) best = i;
    });
    return best;
}
