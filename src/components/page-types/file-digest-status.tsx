import { Badge } from '@/components/ui/badge';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useFileDigest } from '@/hooks/use-file-digest';

export function FileDigestStatus() {
    const { algorithm, verdict } = useFileDigest();
    return (
        <>
            {verdict === 'match' ? (
                <Badge tone="success">{algorithm} matches the expected digest</Badge>
            ) : verdict === 'differs' ? (
                <Badge tone="warning">{algorithm} doesn’t match the expected digest</Badge>
            ) : (
                <StatusNote>Paste the expected digest to compare</StatusNote>
            )}
            <BarSpacer />
            <StatusNote>Hashed on this device in 0.6 s</StatusNote>
        </>
    );
}
