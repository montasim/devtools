import { settingOf } from '@/components/page-types/pdf-run';
import { CodeBlock } from '@/components/ui/code';
import { SettingsCode } from '@/components/ui/tool-settings';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { designLook } from '@/lib/design-look';

export function DesignGenCode() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const css = identity
        ? designLook(identity.id, (key) => settingOf(values, key))?.css
        : undefined;
    return css ? <CodeBlock lines={css} wrap numbered={false} boxed /> : <SettingsCode />;
}
