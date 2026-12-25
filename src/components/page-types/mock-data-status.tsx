import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useMockData } from '@/hooks/use-mock-data';
import { t } from '@/lib/language';

export function MockDataStatus() {
    const data = useMockData();
    return (
        <>
            <StatusNote>{t(data?.summary)}</StatusNote>
            <BarSpacer />
            <StatusNote>{t('Updates as you change it')}</StatusNote>
        </>
    );
}
