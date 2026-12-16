import { settingOf } from '@/components/page-types/pdf-run';
import { Text } from '@/components/ui/typography';
import { useToolValues } from '@/hooks/use-tool-values';

const SWITCHES: Record<string, [string, string]> = {
    flipX: ['mirrored', 'not mirrored'],
    mic: ['microphone on', 'no microphone'],
    systemAudio: ['screen audio on', 'no screen audio'],
};

export function CaptureStatus({ status }: { status: string }) {
    const values = useToolValues();
    const text = status.replace(/\{(\w+)\}/g, (_, key: string) => {
        const value = settingOf(values, key);
        const words = SWITCHES[key];
        if (words) return value === 'On' || value === true ? words[0] : words[1];
        if (key === 'format' && value === 'Auto') return 'WebM (browser default)';
        return String(value ?? '');
    });
    return (
        <Text size="inherit" tone="muted">
            {text}
        </Text>
    );
}
