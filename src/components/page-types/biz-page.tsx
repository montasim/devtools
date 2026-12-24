import { BizDocumentPage } from '@/components/page-types/biz-document';
import { EmailTemplatesPage } from '@/components/page-types/email-templates-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SignaturePage } from '@/components/page-types/signature-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { EMAIL_TOOL } from '@/lib/email-templates';
import { SIGNATURE_TOOL } from '@/lib/signature/config';

export function BizPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id;
    if (id === SIGNATURE_TOOL) return <SignaturePage {...props} />;
    if (id === EMAIL_TOOL) return <EmailTemplatesPage {...props} />;
    return <BizDocumentPage {...props} />;
}
