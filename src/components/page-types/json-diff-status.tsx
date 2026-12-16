import { StatusNote } from '@/components/ui/code';
import { useJsonDiff } from '@/hooks/use-json-diff';

export function JsonDiffStatus() {
    const diff = useJsonDiff();
    const count = (kind: string) => diff.changes.filter((change) => change.kind === kind).length;
    return (
        <>
            <StatusNote tone="danger">{count('removed')} removed</StatusNote>
            <StatusNote tone="success">{count('added')} added</StatusNote>
            <StatusNote>{count('changed')} changed</StatusNote>
        </>
    );
}
