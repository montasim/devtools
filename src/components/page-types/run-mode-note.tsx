import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { useToolValues } from '@/hooks/use-tool-values';

export function RunModeNote() {
    const auto = settingOf(useToolValues(), 'auto');
    return (
        <StatusNote>{auto === false ? 'Runs when you press Run' : 'Runs as you type'}</StatusNote>
    );
}
