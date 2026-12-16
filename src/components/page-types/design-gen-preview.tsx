import { settingOf } from '@/components/page-types/pdf-run';
import { DesignPreview, ShadowSample } from '@/components/ui/design';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { designLook } from '@/lib/design-look';

export function DesignGenPreview({ phone }: { phone: boolean }) {
    const identity = useToolIdentity();
    const values = useToolValues();
    const look = identity ? designLook(identity.id, (key) => settingOf(values, key)) : undefined;
    return look ? (
        <DesignPreview look={look} />
    ) : (
        <ShadowSample shadow="none" size={phone ? 'sm' : 'md'} />
    );
}
