import { Meter } from '@/components/ui/figures';
import { ValueSkeleton } from '@/components/ui/skeleton';
import { FormResult } from '@/components/ui/tool-settings';
import { useLifeCountdown } from '@/hooks/use-life-countdown';
import { useToolValues } from '@/hooks/use-tool-values';

export function LifeCountdown({ phone }: { phone: boolean }) {
    const ctx = useToolValues();
    const { result, lived, waiting } = useLifeCountdown(
        Object.fromEntries(
            (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
        ),
    );
    return (
        <FormResult phone={phone} given={result} waiting={waiting}>
            {lived ? (
                <Meter
                    label="Years lived"
                    value={waiting ? <ValueSkeleton like={lived.text} /> : lived.text}
                    percent={waiting ? 0 : lived.percent}
                />
            ) : null}
        </FormResult>
    );
}
