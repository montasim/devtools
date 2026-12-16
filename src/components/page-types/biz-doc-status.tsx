import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { bizDoc } from '@/lib/biz-doc';

export function BizDocStatus({ fallbackName }: { fallbackName: string }) {
    const values = useToolValues();
    const doc = bizDoc(values?.fields ?? [], (key) => settingOf(values, key));
    const name = `${(doc.number || fallbackName).replace(/[^\w.-]+/g, '-')}.pdf`;
    return (
        <>
            <StatusNote tone={doc.missing.length ? 'warning' : undefined}>
                {doc.missing.length
                    ? `${doc.missing.length} needed before the PDF: ${doc.missing.join(', ')}`
                    : `Ready: ${name}`}
            </StatusNote>
            <BarSpacer />
            <StatusNote>Draft kept in this browser</StatusNote>
        </>
    );
}
