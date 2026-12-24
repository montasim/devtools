import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useMockData } from '@/hooks/use-mock-data';

export function MockDataStatus() {
    const data = useMockData();
    return (
        <>
            <StatusNote>{data?.summary}</StatusNote>
            <BarSpacer />
            <StatusNote>Updates as you change it</StatusNote>
        </>
    );
}
